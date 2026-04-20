let clinicData = [];
let isLoggedIn = false;

const locationSelect = document.getElementById('locationSelect');
const refreshBtn = document.getElementById('refreshBtn');
const clinicsGrid = document.getElementById('clinicsGrid');
const recommendationSection = document.getElementById('recommendationSection');
const clinicSelect = document.getElementById('clinicSelect');
const bookingForm = document.getElementById('bookingForm');
const bookingResult = document.getElementById('bookingResult');
const predictionList = document.getElementById('predictionList');
const authButtons = document.getElementById('authButtons');
const userMenu = document.getElementById('userMenu');
const usernameDisplay = document.getElementById('usernameDisplay');
const bookingSection = document.getElementById('bookingSection');
const bookingLoginMessage = document.getElementById('bookingLoginMessage');
const myBookingsSection = document.getElementById('myBookingsSection');
const bookingsList = document.getElementById('bookingsList');

async function checkAuth() {
    try {
        const response = await fetch('/api/check-auth');
        const data = await response.json();
        isLoggedIn = data.logged_in;
        
        if (isLoggedIn) {
            authButtons.style.display = 'none';
            userMenu.style.display = 'flex';
            usernameDisplay.textContent = data.username;
            bookingLoginMessage.style.display = 'none';
            bookingForm.style.display = 'grid';
            myBookingsSection.style.display = 'block';
            loadMyBookings();
        } else {
            authButtons.style.display = 'flex';
            userMenu.style.display = 'none';
            bookingLoginMessage.style.display = 'block';
            bookingForm.style.display = 'none';
            myBookingsSection.style.display = 'none';
        }
    } catch (error) {
        console.error('Error checking auth:', error);
    }
}

async function fetchClinicData() {
    const location = locationSelect.value;
    const url = `/api/clinics?location=${encodeURIComponent(location)}`;
    
    try {
        const response = await fetch(url);
        const data = await response.json();
        return data;
    } catch (error) {
        console.error('Error fetching clinic data:', error);
        clinicsGrid.innerHTML = '<div class="loading">Error loading data. Please try again.</div>';
        return null;
    }
}

function updateRecommendation(recommendation) {
    recommendationSection.style.display = 'block';
    
    document.getElementById('recClinicName').textContent = recommendation.name;
    document.getElementById('recAddress').textContent = recommendation.address;
    document.getElementById('recPhone').textContent = recommendation.phone || '';
    document.getElementById('recHours').textContent = recommendation.hours || '';
    
    const congestionBadge = document.getElementById('recCongestion');
    congestionBadge.textContent = recommendation.congestion;
    congestionBadge.className = 'congestion-badge ' + recommendation.congestion;
    
    document.getElementById('recBestTime').textContent = recommendation.best_time;
}

function createClinicCard(clinic, isRecommended = false) {
    const card = document.createElement('div');
    card.className = 'clinic-card' + (isRecommended ? ' recommended' : '');
    
    const recommendedBadge = isRecommended ? '<div class="rec-badge" style="margin-bottom: 12px;">Recommended</div>' : '';
    
    card.innerHTML = `
        ${recommendedBadge}
        <h3 class="clinic-name">${clinic.name}</h3>
        <p class="clinic-address">${clinic.address}</p>
        <p class="clinic-phone">${clinic.phone || ''}</p>
        <p class="clinic-hours">${clinic.hours || ''}</p>
        <div class="clinic-congestion">
            <span class="congestion-label">Congestion:</span>
            <span class="congestion-badge ${clinic.congestion}">${clinic.congestion}</span>
        </div>
        <div class="clinic-best-time">
            <strong>Best time:</strong> ${clinic.best_time}
        </div>
    `;
    
    return card;
}

function updateClinicsGrid(clinics, recommendation) {
    clinicsGrid.innerHTML = '';
    
    const recommendedId = recommendation ? recommendation.id : null;
    
    clinics.forEach(clinic => {
        const isRecommended = clinic.id === recommendedId;
        const card = createClinicCard(clinic, isRecommended);
        clinicsGrid.appendChild(card);
    });
}

function updateClinicSelect(clinics) {
    clinicSelect.innerHTML = '<option value="">-- Choose a Clinic --</option>';
    
    clinics.forEach(clinic => {
        const option = document.createElement('option');
        option.value = clinic.id;
        option.textContent = clinic.name;
        clinicSelect.appendChild(option);
    });
}

function updatePredictions(clinics) {
    predictionList.innerHTML = '';
    
    clinics.forEach(clinic => {
        const item = document.createElement('div');
        item.className = 'prediction-item';
        item.innerHTML = `
            <span class="prediction-clinic">${clinic.name}</span>
            <span class="prediction-time">${clinic.best_time}</span>
        `;
        predictionList.appendChild(item);
    });
}

async function loadData() {
    clinicsGrid.innerHTML = '<div class="loading">Loading clinic data...</div>';
    
    const data = await fetchClinicData();
    
    if (!data) {
        return;
    }
    
    clinicData = data.clinics;
    
    if (data.recommendation) {
        updateRecommendation(data.recommendation);
    }
    
    updateClinicsGrid(data.clinics, data.recommendation);
    updateClinicSelect(data.clinics);
    updatePredictions(data.clinics);
    
    if (typeof updateMapMarkers === 'function') {
        updateMapMarkers(data.clinics);
    }
}

async function handleBooking(event) {
    event.preventDefault();
    
    const clinicId = document.getElementById('clinicSelect').value;
    const visitTime = document.getElementById('visitTime').value;
    
    if (!clinicId || !visitTime) {
        showBookingResult('Please select a clinic and visit time.', false);
        return;
    }
    
    try {
        const response = await fetch('/api/book', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                clinicId: parseInt(clinicId),
                visitTime: visitTime
            })
        });
        
        const result = await response.json();
        
        if (result.success) {
            showBookingResult(result.message, true);
            bookingForm.reset();
            loadMyBookings();
        } else {
            showBookingResult(result.message, false);
        }
    } catch (error) {
        console.error('Error booking appointment:', error);
        showBookingResult('Error booking appointment. Please try again.', false);
    }
}

function showBookingResult(message, isSuccess) {
    bookingResult.textContent = message;
    bookingResult.style.display = 'block';
    bookingResult.className = 'booking-result ' + (isSuccess ? 'success' : 'error');
}

async function loadMyBookings() {
    try {
        const response = await fetch('/api/my-bookings');
        const data = await response.json();
        
        if (data.success && data.bookings.length > 0) {
            bookingsList.innerHTML = '';
            data.bookings.forEach(booking => {
                const item = document.createElement('div');
                item.className = 'booking-item';
                item.innerHTML = `
                    <div class="booking-info">
                        <strong>${booking.clinic_name}</strong>
                        <p>Visit: ${booking.visit_time}</p>
                        <p>Status: <span class="booking-status">${booking.status}</span></p>
                    </div>
                `;
                bookingsList.appendChild(item);
            });
        } else if (data.success) {
            bookingsList.innerHTML = '<p>No appointments yet. Book one above!</p>';
        }
    } catch (error) {
        console.error('Error loading bookings:', error);
    }
}

function showAuthModal(type) {
    const modal = document.getElementById('authModal');
    const title = document.getElementById('authModalTitle');
    const usernameGroup = document.getElementById('usernameGroup');
    const emailGroup = document.getElementById('emailGroup');
    const submitBtn = document.getElementById('authSubmitBtn');
    const message = document.getElementById('authMessage');
    
    message.textContent = '';
    
    if (type === 'register') {
        title.textContent = 'Sign Up';
        usernameGroup.style.display = 'flex';
        emailGroup.style.display = 'flex';
        submitBtn.textContent = 'Sign Up';
        submitBtn.dataset.type = 'register';
    } else {
        title.textContent = 'Log In';
        usernameGroup.style.display = 'flex';
        emailGroup.style.display = 'none';
        submitBtn.textContent = 'Log In';
        submitBtn.dataset.type = 'login';
    }
    
    modal.style.display = 'block';
}

function closeAuthModal() {
    document.getElementById('authModal').style.display = 'none';
}

async function handleAuth(event) {
    event.preventDefault();
    
    const username = document.getElementById('authUsername').value;
    const password = document.getElementById('authPassword').value;
    const email = document.getElementById('authEmail').value;
    const type = document.getElementById('authSubmitBtn').dataset.type;
    const message = document.getElementById('authMessage');
    
    let endpoint = type === 'register' ? '/api/register' : '/api/login';
    let body = { username, password };
    if (type === 'register') {
        body.email = email;
    }
    
    try {
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        
        const result = await response.json();
        
        if (result.success) {
            if (type === 'register') {
                message.textContent = result.message;
                message.className = 'auth-message success';
                setTimeout(() => showAuthModal('login'), 1500);
            } else {
                message.textContent = result.message;
                message.className = 'auth-message success';
                setTimeout(() => {
                    closeAuthModal();
                    checkAuth();
                }, 1000);
            }
        } else {
            message.textContent = result.message;
            message.className = 'auth-message error';
        }
    } catch (error) {
        message.textContent = 'Error. Please try again.';
        message.className = 'auth-message error';
    }
}

async function logout() {
    try {
        await fetch('/api/logout', { method: 'POST' });
        checkAuth();
    } catch (error) {
        console.error('Error logging out:', error);
    }
}

refreshBtn.addEventListener('click', loadData);
locationSelect.addEventListener('change', loadData);
bookingForm.addEventListener('submit', handleBooking);
document.getElementById('authForm').addEventListener('submit', handleAuth);

checkAuth();
loadData();

console.log('Smart Clinic Load Balancer initialized');
