// -------------------- Global Constants --------------------
const API_BASE = 'http://localhost:3000/api';

document.addEventListener('DOMContentLoaded', () => {
    // -------------------- DOM Elements --------------------

    const menuBtn = document.getElementById('menuBtn');
    const menuDropdown = document.getElementById('menuDropdown');
    const plusBtn = document.getElementById('plusBtn');
    const modal = document.getElementById('modal');
    const modalClose = document.getElementById('modalClose');

    const step1 = document.getElementById('step1');
    const step2 = document.getElementById('step2');
    const step3 = document.getElementById('step3');
    const step4 = document.getElementById('step4');
    const step5 = document.getElementById('step5');
    const successStep = document.getElementById('success');

    const s1Next = document.getElementById('s1Next');
    const s2Back = document.getElementById('s2Back');
    const s2Next = document.getElementById('s2Next');
    const s3Back = document.getElementById('s3Back');
    const s3Next = document.getElementById('s3Next');
    const s4Back = document.getElementById('s4Back');
    const s4Next = document.getElementById('s4Next');
    const s5Back = document.getElementById('s5Back');
    const submitBtn = document.getElementById('submitBtn');
    const doneBtn = document.getElementById('doneBtn');

    const concertNameInput = document.getElementById('concertName');
    const startDateInput = document.getElementById('startDate');
    const endDateInput = document.getElementById('endDate');
    const startTimeInput = document.getElementById('startTime');
    const endTimeInput = document.getElementById('endTime');
    const generateRoundsBtn = document.getElementById('generateRoundsBtn');
    const roundList = document.getElementById('roundList');

    const venueSelect = document.getElementById('venueSelect');
    const seatCountInput = document.getElementById('seatCount');

    const standingPrice = document.getElementById('standingPrice');
    const sittingPrice = document.getElementById('sittingPrice');
    const vipPrice = document.getElementById('vipPrice');
    const step4VenueInfo = document.getElementById('step4VenueInfo');

    const sellStart = document.getElementById('sellStart');
    const sellEnd = document.getElementById('sellEnd');

    const totalTicketsEl = document.getElementById('totalTickets');
    const totalRevenueEl = document.getElementById('totalRevenue');
    const concertListEl = document.getElementById('concertList');

    let rounds = [];
    let venues = [];
    let currentZoneSeats = {};

    // -------------------- Helpers --------------------
    function showStep(n) {
        [step1, step2, step3, step4, step5, successStep].forEach(s => s.classList.add('hidden'));
        if (n === 1) step1.classList.remove('hidden');
        if (n === 2) step2.classList.remove('hidden');
        if (n === 3) step3.classList.remove('hidden');
        if (n === 4) step4.classList.remove('hidden');
        if (n === 5) step5.classList.remove('hidden');
        if (n === 6) successStep.classList.remove('hidden');
    }

    function openModal() {
        modal.setAttribute('aria-hidden', 'false');
        const today = new Date().toISOString().split('T')[0];
        startDateInput.value = today;
        endDateInput.value = today;
        startTimeInput.value = '';
        endTimeInput.value = '';
        rounds = [];
        renderRounds();
        showStep(1);
    }

    function closeModal() {
        modal.setAttribute('aria-hidden', 'true');
    }

    function parseLocalDate(dateStr) {
        const [year, month, day] = dateStr.split('-').map(Number);
        return new Date(year, month - 1, day);
    }

    function getDateRange(start, end) {
        const arr = [];
        const s = parseLocalDate(start);
        const e = parseLocalDate(end);
        const cur = new Date(s);
        while (cur <= e) {
            arr.push(new Date(cur));
            cur.setDate(cur.getDate() + 1);
        }
        return arr;
    }

    function renderRounds() {
        roundList.innerHTML = '';
        if (!rounds.length) {
            roundList.innerHTML = '<p style="color:#777;">No rounds generated yet.</p>';
            return;
        }
        rounds.forEach((r, idx) => {
            const div = document.createElement('div');
            div.className = 'round-item';
            const text = document.createElement('span');
            text.textContent = `${r.date} — ${r.timeStart} to ${r.timeEnd}`;
            const removeBtn = document.createElement('button');
            removeBtn.className = 'small';
            removeBtn.textContent = 'Remove';
            removeBtn.addEventListener('click', () => {
                rounds.splice(idx, 1);
                renderRounds();
            });
            div.appendChild(text);
            div.appendChild(removeBtn);
            roundList.appendChild(div);
        });
    }

    menuBtn.addEventListener('click', () => {
        const isVisible = menuDropdown.style.display === 'block';
        menuDropdown.style.display = isVisible ? 'none' : 'block';
    });

    document.addEventListener('click', (e) => {
        if (!menuBtn.contains(e.target) && !menuDropdown.contains(e.target)) {
            menuDropdown.style.display = 'none';
        }
    });

    // -------------------- Generate Rounds --------------------
    generateRoundsBtn.addEventListener('click', () => {
        rounds = []; // clear previous rounds

        if (!startDateInput.value || !endDateInput.value || !startTimeInput.value || !endTimeInput.value) {
            alert('Please fill start/end dates and times.');
            return;
        }

        // Validate HH:MM format
        const timeRegex = /^\d{2}:\d{2}$/;
        if (!timeRegex.test(startTimeInput.value) || !timeRegex.test(endTimeInput.value)) {
            alert('Time must be in HH:MM format.');
            return;
        }

        const dates = getDateRange(startDateInput.value, endDateInput.value);

        rounds = dates.map(d => {
            const yyyy = d.getFullYear();
            const mm = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');

            // full datetime strings for MySQL
            const start_time = `${yyyy}-${mm}-${dd} ${startTimeInput.value}:00`;
            const end_time = `${yyyy}-${mm}-${dd} ${endTimeInput.value}:00`;

            return {
                date: `${yyyy}-${mm}-${dd}`,
                timeStart: startTimeInput.value,
                timeEnd: endTimeInput.value,
                start_time,
                end_time
            };
        });

        renderRounds();
    });

    // -------------------- Load Venues --------------------
    async function loadVenues() {
        try {
            venueSelect.innerHTML = '<option>Loading venues...</option>';
            const res = await fetch(`${API_BASE}/venues`);
            const json = await res.json();
            venues = json.data || [];
            venueSelect.innerHTML = '<option value="">-- Select venue --</option>';
            venues.forEach(v => {
                const opt = document.createElement('option');
                opt.value = v.venue_id;
                opt.textContent = `${v.venue_name} — ${v.city} (${v.seat_count} seats)`;
                venueSelect.appendChild(opt);
            });
        } catch (err) {
            console.error('loadVenues error', err);
            venueSelect.innerHTML = '<option value="">Error loading venues</option>';
        }
    }

    venueSelect.addEventListener('change', () => {
        const vid = Number(venueSelect.value);
        const venue = venues.find(v => v.venue_id === vid);
        seatCountInput.value = venue ? venue.seat_count : '';
    });

    // -------------------- Modal Event Wiring --------------------
    plusBtn.addEventListener('click', async () => {
        await loadVenues();
        openModal();
    });
    modalClose.addEventListener('click', closeModal);
    window.addEventListener('click', (ev) => { if (ev.target === modal) closeModal(); });

    s1Next.addEventListener('click', () => {
        if (!concertNameInput.value.trim()) return alert('Please enter concert name.');
        showStep(2);
    });
    s2Back.addEventListener('click', () => showStep(1));
    s2Next.addEventListener('click', () => {
        if (!rounds.length) return alert('Please generate at least one round.');
        showStep(3);
    });
    s3Back.addEventListener('click', () => showStep(2));
    s3Next.addEventListener('click', () => {
        const vid = Number(venueSelect.value);
        if (!vid) return alert('Please select a venue.');
        const venue = venues.find(v => v.venue_id === vid);
        if (!venue) return;

        step4VenueInfo.innerHTML = `
        Venue: <span class="venue-name">${venue.venue_name}</span> — 
        Total Seats: <span class="seat-count">${venue.seat_count}</span>
`;

        const standingSeats = Math.floor(venue.seat_count * 0.5);
        const sittingSeats = Math.floor(venue.seat_count * 0.3);
        const vipSeats = venue.seat_count - standingSeats - sittingSeats;
        currentZoneSeats = { standing: standingSeats, sitting: sittingSeats, vip: vipSeats };

        showStep(4);
    });
    s4Back.addEventListener('click', () => showStep(3));
    s4Next.addEventListener('click', () => {
        if (standingPrice.value === '' || sittingPrice.value === '' || vipPrice.value === '') {
            return alert('Fill all zone prices.');
        }
        showStep(5);
    });
    s5Back.addEventListener('click', () => showStep(4));

    submitBtn.addEventListener('click', async () => {
        if (!sellStart.value || !sellEnd.value) return alert('Select selling period.');
        if (!rounds.length) return alert('Generate rounds first.');
        if (sellEnd.value >= rounds[0].date) return alert('Selling must end before first concert.');

        const ticket_zones = [
            { zone: 'STANDING', price: Number(standingPrice.value), seats: currentZoneSeats.standing },
            { zone: 'SITTING',  price: Number(sittingPrice.value), seats: currentZoneSeats.sitting },
            { zone: 'VIP',      price: Number(vipPrice.value),     seats: currentZoneSeats.vip }
        ];

        const payload = {
            concert_name: concertNameInput.value.trim(),
            venue_id: Number(venueSelect.value),
            start_date: rounds[0].date,
            end_date: rounds[rounds.length-1].date,
            selling_start: sellStart.value,
            selling_end: sellEnd.value,
            rounds: rounds.map(r => ({
                start_time: r.start_time,
                end_time: r.end_time
            })),
            ticket_zones
        };


        try {
            const res = await fetch(`${API_BASE}/concerts`, {
                method: 'POST',
                headers: {'Content-Type':'application/json'},
                body: JSON.stringify(payload)
            });
            const json = await res.json();
            if (json.success) {
                alert(`Concert "${concertNameInput.value.trim()}" created successfully!`);
                window.location.href = '/all_concerts.html';
            } else {
                alert('Create failed: ' + (json.error || 'Unknown'));
            }
        } catch (err) {
            console.error('submit error', err);
            alert('Network/server error');
        }
    });

    doneBtn.addEventListener('click', () => location.reload());

    // -------------------- Dashboard --------------------
    async function loadDashboard() {
        try {
            const res = await fetch(`${API_BASE}/dashboard`);
            const json = await res.json();
            if (!json.success) throw new Error(json.error);

            // รวมค่าเองจากทุก concert
            let totalSold = 0;
            let totalRevenue = 0;

            concertListEl.innerHTML = '';

            json.concerts.forEach(c => {
                const sold = Number(c.sold) || 0;
                const pending = Number(c.pending) || 0;
                const available = Number(c.available) || 0;
                const crevenue = Number(c.revenue) || 0;

                totalSold += sold;
                totalRevenue += crevenue;

                const div = document.createElement('div');
                div.className = 'concert-item';
                div.innerHTML = `
                <h4 id="concert-name">${c.concert_name}</h4>
                <div class="concert-stats">
                    <div class="stat-box"><span>Sold</span><p>${sold.toLocaleString()}</p></div>
                    <div class="stat-box"><span>Pending</span><p>${pending.toLocaleString()}</p></div>
                    <div class="stat-box"><span>Available</span><p>${available.toLocaleString()}</p></div>
                </div>
                <div class="concert-stats">
                    <div class="stat-box"><span>Revenue</span><p>${crevenue.toLocaleString()} ฿</p></div>
                </div>
            `;
                concertListEl.appendChild(div);
            });

            totalTicketsEl.textContent = totalSold.toLocaleString();
            totalRevenueEl.textContent = totalRevenue.toLocaleString() + ' ฿';

        } catch (err) {
            console.error('loadDashboard error', err);
        }
    }


    // -------------------- Initial Load --------------------
    loadDashboard();
});

// ดึง element ของปุ่ม +, modal, และปุ่มปิด
const plusBtn = document.getElementById('plusBtn');
const modal = document.getElementById('modal');
const modalClose = document.getElementById('modalClose');

// กดปุ่ม + ให้ modal แสดง
plusBtn.addEventListener('click', () => {
    modal.setAttribute('aria-hidden', 'false');
});

// กดปุ่มปิดให้ modal หาย
modalClose.addEventListener('click', () => {
    modal.setAttribute('aria-hidden', 'true');
});

// กดพื้นที่ด้านนอก modal-card ให้ modal หาย (optional)
modal.addEventListener('click', (e) => {
    if (e.target === modal) {
        modal.setAttribute('aria-hidden', 'true');
    }
});
