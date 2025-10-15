// -------------------- Global Constants --------------------
const API_BASE = 'http://localhost:3000/api';

document.addEventListener('DOMContentLoaded', () => {
    // -------------------- DOM Elements --------------------
    const menuBtn = document.getElementById('menuBtn');
    const menuDropdown = document.getElementById('menuDropdown');

    const concertList = document.getElementById('concertList');
    const editModal = document.getElementById('editModal');
    const editClose = document.getElementById('editClose');

    // Form fields
    const editName = document.getElementById('editName');
    const editVenue = document.getElementById('editVenue');
    const editSellStart = document.getElementById('editSellStart');
    const editSellEnd = document.getElementById('editSellEnd');
    const editRounds = document.getElementById('editRounds');

    // Ticket zones
    const editStanding = document.getElementById('editStanding');
    const editSitting = document.getElementById('editSitting');
    const editVIP = document.getElementById('editVIP');

    const saveChangesBtn = document.getElementById('saveChangesBtn');
    const deleteConcertBtn = document.getElementById('deleteConcertBtn');

    let currentConcert = null;
    let venues = [];

    menuBtn.addEventListener('click', () => {
        const isVisible = menuDropdown.style.display === 'block';
        menuDropdown.style.display = isVisible ? 'none' : 'block';
    });

// ซ่อน dropdown ถ้าคลิกข้างนอก
    document.addEventListener('click', (e) => {
        if (!menuBtn.contains(e.target) && !menuDropdown.contains(e.target)) {
            menuDropdown.style.display = 'none';
        }
    });

    // -------------------- Helpers --------------------
    function formatDateForInput(mysqlDatetime) {
        if (!mysqlDatetime) return '';
        return mysqlDatetime.split(' ')[0]; // YYYY-MM-DD
    }

    function formatTime(mysqlTime) {
        if (!mysqlTime) return 'N/A';
        return mysqlTime.split(':').slice(0, 2).join(':'); // HH:MM
    }

    function formatSellingDateForInput(dateStr) {
        if (!dateStr) return '';
        let d = new Date(dateStr);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${yyyy}-${mm}-${dd}`;
    }

    // -------------------- Load Venues --------------------
    async function loadVenues() {
        try {
            const res = await fetch(`${API_BASE}/venues`);
            const json = await res.json();
            venues = json.data || [];
            if (editVenue) {
                editVenue.innerHTML = venues.map(v => `<option value="${v.venue_id}">${v.venue_name}</option>`).join('');
            }
        } catch (err) {
            console.error(err);
        }
    }

    // -------------------- Load Concerts --------------------
    async function loadConcerts() {
        try {
            const res = await fetch(`${API_BASE}/concerts`);
            const json = await res.json();
            concertList.innerHTML = '';
            if (!json.success || !json.data.length) {
                concertList.innerHTML = '<p style="color:#666;">No concerts found.</p>';
                return;
            }
            json.data.forEach(renderConcert);
        } catch (err) {
            console.error(err);
            concertList.innerHTML = '<p style="color:red;">Error loading concerts</p>';
        }
    }

    // -------------------- Render Concert Card --------------------
    function renderConcert(concert) {
        const card = document.createElement('div');
        card.className = 'concert-card';

        const rounds = concert.rounds || [];
        let dateStr = 'N/A';
        let timeStr = 'N/A';

        if (rounds.length > 0) {
            const firstRound = rounds[0];
            const lastRound = rounds[rounds.length - 1];
            dateStr = `${firstRound.date} → ${lastRound.date}`;
            timeStr = `${formatTime(firstRound.time)} - ${formatTime(lastRound.time_end)}`;
        }

        card.innerHTML = `
            <div class="concert-info">
                <h3>${concert.name}</h3>
                <p><strong>Venue:</strong> ${concert.venue_name || `ID ${concert.venue_id}`}</p>
                <p><strong>Date:</strong> ${dateStr}</p>
                <p><strong>Time:</strong> ${timeStr}</p>
            </div>
            <div class="card-actions">
                <button class="edit-btn">Edit</button>
            </div>
        `;

        card.querySelector('.edit-btn').addEventListener('click', () => openEditModal(concert));
        concertList.appendChild(card);
    }

    // -------------------- Render Edit Rounds --------------------
    function renderEditRounds() {
        const rounds = currentConcert.rounds || [];
        const tbody = editRounds.querySelector('tbody');
        tbody.innerHTML = '';

        if (!rounds.length) {
            tbody.innerHTML = '<tr><td colspan="2">No rounds available.</td></tr>';
            return;
        }

        rounds.forEach((r, idx) => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="color:#444444;">${r.date} ${formatTime(r.time)} - ${formatTime(r.time_end)}</td>
                <td><button class="remove-round" data-index="${idx}">Remove</button></td>
            `;
            tbody.appendChild(tr);
        });
    }

    // -------------------- Open Edit Modal --------------------
    async function openEditModal(concert) {
        currentConcert = JSON.parse(JSON.stringify(concert));
        await loadVenues();

        editName.value = currentConcert.name;
        if (editVenue && currentConcert.venue_id != null) {
            editVenue.value = currentConcert.venue_id;
        }

        editSellStart.value = currentConcert.selling_start?.split(' ')[0] || '';
        editSellEnd.value   = currentConcert.selling_end?.split(' ')[0] || '';

        if (currentConcert.ticket_zones) {
            const standing = currentConcert.ticket_zones.find(z => z.zone === 'STANDING');
            const sitting = currentConcert.ticket_zones.find(z => z.zone === 'SITTING');
            const vip = currentConcert.ticket_zones.find(z => z.zone === 'VIP');

            editStanding.value = standing ? standing.price : '';
            editSitting.value = sitting ? sitting.price : '';
            editVIP.value = vip ? vip.price : '';
        }

        renderEditRounds();
        editModal.setAttribute('aria-hidden', 'false');
    }

    // -------------------- Close Edit Modal --------------------
    editClose.addEventListener('click', () => editModal.setAttribute('aria-hidden', 'true'));
    editModal.addEventListener('click', ev => {
        if (ev.target === editModal) editModal.setAttribute('aria-hidden', 'true');
    });

    // -------------------- Remove Round --------------------
    editRounds.addEventListener('click', ev => {
        if (ev.target.classList.contains('remove-round')) {
            const idx = Number(ev.target.dataset.index);
            currentConcert.rounds.splice(idx, 1);
            renderEditRounds();
        }
    });

    // -------------------- Save Changes --------------------
    saveChangesBtn.addEventListener('click', async () => {
        if (!currentConcert) return alert('No concert selected.');

        const payload = {
            concert_name: editName.value.trim(),
            venue_id: Number(editVenue.value),
            start_date: currentConcert.rounds?.[0]?.date || null,
            end_date: currentConcert.rounds?.[currentConcert.rounds.length-1]?.date || null,
            selling_start: editSellStart.value || null,
            selling_end: editSellEnd.value || null,
            rounds: currentConcert.rounds.map(r => ({
                start_time: r.start_time || `${r.date} ${r.time}`,
                end_time: r.end_time || `${r.date} ${r.time_end}`
            })),
            ticket_zones: [
                { zone: 'STANDING', price: Number(editStanding.value) },
                { zone: 'SITTING', price: Number(editSitting.value) },
                { zone: 'VIP', price: Number(editVIP.value) }
            ]
        };

        try {
            saveChangesBtn.disabled = true;
            const res = await fetch(`${API_BASE}/concerts/${currentConcert.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const json = await res.json();
            if (json.success) {
                alert('Concert updated successfully!');
                editModal.setAttribute('aria-hidden', 'true');
                await loadConcerts();
            } else {
                alert('Update failed: ' + (json.error || 'Unknown'));
            }
        } catch (err) {
            console.error(err);
            alert('Network/server error');
        } finally {
            saveChangesBtn.disabled = false;
        }
    });

    // -------------------- Delete Concert --------------------
    deleteConcertBtn.addEventListener('click', async () => {
        if (!currentConcert) return;
        if (!confirm('Are you sure you want to delete this concert?')) return;

        try {
            const res = await fetch(`${API_BASE}/concerts/${currentConcert.id}`, { method: 'DELETE' });
            const json = await res.json();
            if (json.success) {
                alert('Concert deleted');
                editModal.setAttribute('aria-hidden', 'true');
                await loadConcerts();
            } else {
                alert('Delete failed: ' + (json.error || 'Unknown'));
            }
        } catch (err) {
            console.error(err);
            alert('Network/server error');
        }
    });

    // -------------------- Initialize --------------------
    loadConcerts();
});
