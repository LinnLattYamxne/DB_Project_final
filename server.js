
// -------------------- Global Constants --------------------
const express = require('express');
const mysql = require('mysql2/promise');
const path = require('path');

const app = express();
const PORT = 3000;

// Middleware
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// MySQL pool
const pool = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: 'LinnLatt_Apple2025',
    database: 'db_for_project',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// ----------------- API Routes -----------------

// Test API
app.get('/api/test', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT 1 + 1 AS result');
        res.json({ result: rows[0].result });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Get all venues
app.get('/api/venues', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM Venue');
        res.json({ success: true, data: rows });
    } catch (err) {
        res.json({ success: false, error: err.message });
    }
});

// Create a new concert
// -------------------- Create a new concert --------------------
app.post('/api/concerts', async (req, res) => {
    const { concert_name, venue_id, rounds, ticket_zones, start_date, end_date } = req.body;
    const conn = await pool.getConnection();

    try {
        await conn.beginTransaction();

        // 1️⃣ Insert concert
        const [concertResult] = await conn.query(
            'INSERT INTO Concert (concert_name, venue_id, start_date, end_date, selling_start, selling_end) VALUES (?, ?, ?, ?, ?, ?)',
            [concert_name, venue_id, start_date, end_date, req.body.selling_start, req.body.selling_end]
        );
        const concertId = concertResult.insertId;

        // 2️⃣ Insert rounds
        let roundIds = [];
        if (rounds && rounds.length > 0) {
            for (const r of rounds) {
                // Validate datetime
                if (!r.start_time || !r.end_time) {
                    throw new Error('Invalid round datetime: ' + JSON.stringify(r));
                }

                const [roundResult] = await conn.query(
                    'INSERT INTO Round (concert_id, start_time, end_time) VALUES (?, ?, ?)',
                    [concertId, r.start_time, r.end_time]
                );
                roundIds.push(roundResult.insertId);
            }
        }

        // 3️⃣ Insert ticket zones
        let zoneMap = {};
        if (ticket_zones && ticket_zones.length > 0) {
            for (const z of ticket_zones) {
                const [zoneResult] = await conn.query(
                    'INSERT INTO Ticket_zones (concert_id, zone, price, seat_count) VALUES (?, ?, ?, ?)',
                    [concertId, z.zone.toUpperCase(), z.price || 0, z.seats || 0]
                );
                zoneMap[z.zone.toUpperCase()] = zoneResult.insertId;
            }
        }

        // 4️⃣ Create seats for each round
        const [venueRows] = await conn.query('SELECT seat_count FROM Venue WHERE venue_id = ?', [venue_id]);
        if (!venueRows.length) throw new Error('Venue not found');
        const totalSeats = venueRows[0].seat_count;

        // Split seats into zones
        const standingSeats = Math.floor(totalSeats * 0.5);
        const sittingSeats  = Math.floor(totalSeats * 0.3);
        const vipSeats      = totalSeats - standingSeats - sittingSeats;

        for (const roundId of roundIds) {
            let counter = 1; // shared counter for unique seat positions

            // Standing
            for (let i = 1; i <= standingSeats; i++, counter++) {
                await conn.query(
                    'INSERT INTO Seat (seat_row, seat_column, seat_type, seat_zone, venue_id, round_id, seat_status, ticket_zone_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                    [Math.ceil(counter / 10), counter, 'STANDING', 'STANDING', venue_id, roundId, 'available', zoneMap['STANDING']]
                );
            }

            // Sitting
            for (let i = 1; i <= sittingSeats; i++, counter++) {
                await conn.query(
                    'INSERT INTO Seat (seat_row, seat_column, seat_type, seat_zone, venue_id, round_id, seat_status, ticket_zone_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                    [Math.ceil(counter / 10), counter, 'SITTING', 'SITTING', venue_id, roundId, 'available', zoneMap['SITTING']]
                );
            }

            // VIP
            for (let i = 1; i <= vipSeats; i++, counter++) {
                await conn.query(
                    'INSERT INTO Seat (seat_row, seat_column, seat_type, seat_zone, venue_id, round_id, seat_status, ticket_zone_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                    [Math.ceil(counter / 10), counter, 'VIP', 'VIP', venue_id, roundId, 'available', zoneMap['VIP']]
                );
            }
        }

        await conn.commit();
        res.json({ success: true, concert_id: concertId });
    } catch (err) {
        await conn.rollback();
        console.error('Create concert error:', err);
        res.json({ success: false, error: err.message });
    } finally {
        conn.release();
    }
});

// Get all concerts with rounds and ticket zones
app.get('/api/concerts', async (req, res) => {
    const conn = await pool.getConnection();
    try {
        const [concerts] = await conn.query(
            `SELECT
                 c.concert_id AS id,
                 c.concert_name AS name,
                 c.venue_id,
                 v.venue_name AS venue_name,
                 CONCAT(v.street, ', ', v.city, ', ', v.state, ', ', v.postal_code) AS venue_address,
                 c.start_date,
                 c.end_date,
                 c.selling_start,
                 c.selling_end
             FROM Concert c
                      JOIN Venue v ON c.venue_id = v.venue_id
             ORDER BY c.concert_id DESC`
        );

        const concertIds = concerts.map(c => c.id);
        let rounds = [];
        if (concertIds.length > 0) {
            const [roundRows] = await conn.query(
                'SELECT round_id, concert_id, start_time, end_time FROM Round WHERE concert_id IN (?) ORDER BY start_time',
                [concertIds]
            );
            rounds = roundRows.map(r => ({
                round_id: r.round_id,
                date: r.start_time.toISOString().split('T')[0],
                time: r.start_time.toTimeString().split(' ')[0],
                time_end: r.end_time.toTimeString().split(' ')[0],
                concert_id: r.concert_id
            }));
        }

        let ticketZones = [];
        if (concertIds.length > 0) {
            const [zoneRows] = await conn.query(
                'SELECT concert_id, zone, price, seat_count FROM Ticket_zones WHERE concert_id IN (?)',
                [concertIds]
            );
            ticketZones = zoneRows;
        }

        const data = concerts.map(c => ({
            ...c,
            selling_start: c.selling_start ? new Date(c.selling_start).toLocaleDateString('en-CA') : null,
            selling_end: c.selling_end ? new Date(c.selling_end).toLocaleDateString('en-CA') : null,
            rounds: rounds.filter(r => r.concert_id === c.id),
            ticket_zones: ticketZones.filter(z => z.concert_id === c.id)
        }));

        res.json({ success: true, data });
    } catch (err) {
        console.error('Get concerts error:', err);
        res.json({ success: false, error: err.message });
    } finally {
        conn.release();
    }
});


// Update a concert
app.put('/api/concerts/:id', async (req, res) => {
    const { id } = req.params;
    const { concert_name, venue_id, start_date, end_date, selling_start, selling_end, ticket_zones } = req.body;
    const conn = await pool.getConnection();

    try {
        await conn.beginTransaction();

        // Update main concert info
        await conn.query(
            'UPDATE Concert SET concert_name=?, venue_id=?, start_date=?, end_date=?, selling_start=?, selling_end=? WHERE concert_id=?',
            [concert_name, venue_id, start_date, end_date, selling_start || null, selling_end || null, id]
        );

        // Update ticket zones
        if (ticket_zones && ticket_zones.length > 0) {
            for (const z of ticket_zones) {
                await conn.query(
                    'UPDATE Ticket_zones SET price=? WHERE concert_id=? AND zone=?',
                    [z.price, id, z.zone.toUpperCase()]
                );
            }
        }

        await conn.commit();
        res.json({ success: true });
    } catch (err) {
        await conn.rollback();
        console.error('Update concert error:', err);
        res.json({ success: false, error: err.message });
    } finally {
        conn.release();
    }
});

// Delete a concert
app.delete('/api/concerts/:id', async (req, res) => {
    const { id } = req.params;
    const conn = await pool.getConnection();

    try {
        await conn.beginTransaction();

        await conn.query('DELETE FROM Round WHERE concert_id = ?', [id]);
        await conn.query('DELETE FROM Ticket_zones WHERE concert_id = ?', [id]);
        await conn.query('DELETE FROM Seat WHERE round_id IN (SELECT round_id FROM Round WHERE concert_id = ?)', [id]);
        await conn.query('DELETE FROM Concert WHERE concert_id = ?', [id]);

        await conn.commit();
        res.json({ success: true });
    } catch (err) {
        await conn.rollback();
        console.error('Delete concert error:', err);
        res.json({ success: false, error: err.message });
    } finally {
        conn.release();
    }
});

// Dashboard
app.get('/api/dashboard', async (req, res) => {
    const conn = await pool.getConnection();
    try {
        const [concerts] = await conn.query(`
            SELECT
                c.concert_id,
                c.concert_name,
                SUM(CASE WHEN s.seat_status = 'sold' THEN 1 ELSE 0 END) AS sold,
                SUM(CASE WHEN s.seat_status = 'pending' THEN 1 ELSE 0 END) AS pending,
                SUM(CASE WHEN s.seat_status = 'available' THEN 1 ELSE 0 END) AS available,
                SUM(CASE WHEN s.seat_status = 'sold' THEN tz.price ELSE 0 END) AS revenue
            FROM Concert c
                     LEFT JOIN Round r ON c.concert_id = r.concert_id
                     LEFT JOIN Seat s ON r.round_id = s.round_id
                     LEFT JOIN Ticket_zones tz ON tz.concert_id = c.concert_id AND tz.zone = s.seat_zone
            GROUP BY c.concert_id, c.concert_name
            ORDER BY c.concert_id DESC;
        `);

        const totals = {
            tickets_sold: concerts.reduce((sum, c) => sum + (c.sold || 0), 0),
            revenue: concerts.reduce((sum, c) => sum + (c.revenue || 0), 0)
        };

        res.json({ success: true, totals, concerts });
    } catch (err) {
        console.error('Dashboard error:', err);
        res.status(500).json({ success: false, error: 'Database error' });
    } finally {
        conn.release();
    }
});

// ----------------- Start Server -----------------
app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
});