// ─── DATA ───────────────────────────────────────────────────────
let CLINICS = [];
let PATIENTS = [];
let SCHEDULE = [];
let REDIRECTIONS = [];

// Load data from API
async function loadDashboardData() {
  try {
    const [clinicsRes, patientsRes, scheduleRes, redirectionsRes, statsRes] = await Promise.all([
      fetch('/api/dashboard/clinics'),
      fetch('/api/dashboard/patients'),
      fetch('/api/dashboard/schedule'),
      fetch('/api/dashboard/redirections'),
      fetch('/api/dashboard/stats')
    ]);
    
    CLINICS = await clinicsRes.json();
    PATIENTS = await patientsRes.json();
    SCHEDULE = await scheduleRes.json();
    REDIRECTIONS = await redirectionsRes.json();
    const stats = await statsRes.json();
    
    // Update dashboard stats
    document.getElementById('stat-patients').textContent = stats.total_patients.toLocaleString();
    document.getElementById('dash-appt-count').textContent = stats.total_appointments;
    document.getElementById('appt-badge').textContent = stats.pending_appointments;
    
    // Initialize dashboard with loaded data
    initDashboard();
  } catch (error) {
    console.error('Error loading dashboard data:', error);
    showToast('⚠ Error loading dashboard data');
  }
}

// ─── NAVIGATION ─────────────────────────────────────────────────
const PAGES = ['dashboard','clinics','patients','schedule','waittimes','predictions','redirections'];
const PAGE_TITLES = {
  dashboard:'Dashboard', clinics:'Clinics', patients:'Patients',
  schedule:'Schedule', waittimes:'Wait Times', predictions:'AI Predictions', redirections:'Redirections'
};

function navigate(page) {
  PAGES.forEach(p => {
    document.getElementById('page-'+p).classList.remove('active');
    document.querySelectorAll('.nav-item').forEach(n => {
      if(n.getAttribute('onclick') === `navigate('${p}')`) n.classList.remove('active');
    });
  });
  document.getElementById('page-'+page).classList.add('active');
  document.querySelectorAll('.nav-item').forEach(n => {
    if(n.getAttribute('onclick') === `navigate('${page}')`) n.classList.add('active');
  });
  document.getElementById('page-title').textContent = PAGE_TITLES[page];
  renderPage(page);
}

function renderPage(page) {
  if(page === 'clinics') renderClinics('all');
  if(page === 'patients') renderPatients();
  if(page === 'schedule') renderSchedule();
  if(page === 'waittimes') renderWaitTimes();
  if(page === 'predictions') renderPredictions();
  if(page === 'redirections') renderRedirections();
}

// ─── DASHBOARD CHARTS ───────────────────────────────────────────
let activityChart, casesDonut, visitDonut;

function initDashboard() {
  // Congestion list
  const cl = document.getElementById('congestion-list');
  cl.innerHTML = '';
  CLINICS.slice(0,6).forEach(c => {
    const col = c.level === 'high' ? '#E24B4A' : c.level === 'med' ? '#EF9F27' : '#1D9E75';
    cl.innerHTML += `
      <div class="congestion-item">
        <span class="congestion-name">${c.name}</span>
        <div class="congestion-track"><div class="congestion-fill" style="width:${c.pct}%;background:${col}"></div></div>
        <span class="congestion-pct">${c.pct}%</span>
        <span class="badge badge-${c.level}" style="min-width:50px;justify-content:center;">${c.level.charAt(0).toUpperCase()+c.level.slice(1)}</span>
      </div>`;
  });

  // Activity chart
  const actCtx = document.getElementById('activityChart').getContext('2d');
  if(activityChart) activityChart.destroy();
  activityChart = new Chart(actCtx, {
    type: 'bar',
    data: {
      labels: ['6am','7am','8am','9am','10am','11am','12pm','1pm','2pm','3pm','4pm','5pm','6pm','7pm','8pm'],
      datasets: [
        { label:'Walk-in', data:[8,14,22,38,31,27,24,29,36,28,22,18,15,12,7], backgroundColor:'#1D9E75', borderRadius:5, barPercentage:.6 },
        { label:'Booked', data:[4,8,12,18,16,14,12,15,19,14,11,9,8,6,3], backgroundColor:'#9FE1CB', borderRadius:5, barPercentage:.6 }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend:{ display:false } },
      scales: {
        x: { stacked:true, ticks:{font:{size:10},maxRotation:0}, grid:{display:false} },
        y: { stacked:true, ticks:{font:{size:10}}, grid:{color:'rgba(0,0,0,.05)'} }
      }
    }
  });

  // Cases donut
  const cdCtx = document.getElementById('casesDonut').getContext('2d');
  if(casesDonut) casesDonut.destroy();
  casesDonut = new Chart(cdCtx, {
    type: 'doughnut',
    data: { datasets:[{ data:[38,24,18,12], backgroundColor:['#1D9E75','#378ADD','#EF9F27','#E24B4A'], borderWidth:3, borderColor:'#fff' }] },
    options: { responsive:false, cutout:'68%', plugins:{legend:{display:false},tooltip:{enabled:true}} }
  });

  // Visit donut
  const vdCtx = document.getElementById('visitDonut').getContext('2d');
  if(visitDonut) visitDonut.destroy();
  visitDonut = new Chart(vdCtx, {
    type: 'doughnut',
    data: { datasets:[{ data:[54,38], backgroundColor:['#378ADD','#9FE1CB'], borderWidth:3, borderColor:'#fff' }] },
    options: { responsive:false, cutout:'68%', plugins:{legend:{display:false}} }
  });
}

function switchActivityTab(btn, type) {
  document.querySelectorAll('#page-dashboard .tab-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  const data = type === 'walkin'
    ? { walkin:[8,14,22,38,31,27,24,29,36,28,22,18,15,12,7], booked:[4,8,12,18,16,14,12,15,19,14,11,9,8,6,3] }
    : { walkin:[120,145,162,198,171,167,154,149,186,178,162,148,135,122,97], booked:[44,68,82,118,96,84,72,85,99,84,71,59,48,36,23] };
  activityChart.data.datasets[0].data = data.walkin;
  activityChart.data.datasets[1].data = data.booked;
  activityChart.update();
}

// ─── CLINICS PAGE ───────────────────────────────────────────────
function renderClinics(filter) {
  const grid = document.getElementById('clinics-grid');
  const filtered = filter === 'all' ? CLINICS : CLINICS.filter(c => c.level === filter);
  const lowestPct = Math.min(...filtered.map(c => c.pct));
  grid.innerHTML = filtered.map(c => {
    const col = c.level === 'high' ? '#E24B4A' : c.level === 'med' ? '#EF9F27' : '#1D9E75';
    const isRec = c.pct === lowestPct;
    return `
    <div class="clinic-card ${isRec ? 'recommended' : ''}" onclick="showClinicDetail(${c.id})">
      <div class="clinic-header">
        <div class="clinic-avatar">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="7" width="14" height="11" rx="1.5"/><path d="M7 7V5a3 3 0 0 1 6 0v2"/><path d="M10 12v2"/></svg>
        </div>
        <div>
          <div class="clinic-name">${c.name}</div>
          <div class="clinic-addr">${c.addr}</div>
        </div>
      </div>
      <div style="margin-bottom:4px;">
        <div class="flex justify-between mb-4">
          <span class="text-xs text-muted">Occupancy</span>
          <span class="text-xs font-500">${c.pct}% <span class="badge badge-${c.level}" style="margin-left:4px;">${c.level.charAt(0).toUpperCase()+c.level.slice(1)}</span></span>
        </div>
        <div class="wait-bar"><div class="wait-fill" style="width:${c.pct}%;background:${col}"></div></div>
      </div>
      <div class="clinic-meta">
        <div class="clinic-meta-item">
          <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="6"/><path d="M8 4v4.5l3 1.5"/></svg>
          ${c.wait} min wait
        </div>
        <div class="clinic-meta-item">
          <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="5" r="3"/><path d="M2 14c0-3 2.7-5 6-5s6 2.7 6 5"/></svg>
          ${c.doctors} doctors
        </div>
        <div class="clinic-meta-item" style="margin-left:auto;">
          <button class="btn btn-primary btn-sm" onclick="event.stopPropagation();openBookingModalFor(${c.id})">Book</button>
        </div>
      </div>
    </div>`;
  }).join('');
}

function filterClinics(val) { renderClinics(val); }

function showClinicDetail(id) {
  const c = CLINICS.find(x => x.id === id);
  showToast(`📍 ${c.name} — ${c.pct}% occupied, ~${c.wait} min wait`);
}

// ─── PATIENTS PAGE ──────────────────────────────────────────────
function renderPatients() {
  const tb = document.getElementById('patients-tbody');
  tb.innerHTML = PATIENTS.map(p => {
    const s = p.status === 'Completed' ? 'badge-low' : p.status === 'In Progress' ? 'badge-blue' : 'badge-med';
    return `<tr>
      <td><strong>${p.name}</strong></td>
      <td>${p.age}</td>
      <td>${p.clinic}</td>
      <td>${p.type}</td>
      <td>${p.wait} min</td>
      <td><span class="badge ${s}">${p.status}</span></td>
      <td><button class="btn btn-outline btn-sm" onclick="redirectPatient(${p.id})">Redirect</button></td>
    </tr>`;
  }).join('');
}

function redirectPatient(id) {
  const p = PATIENTS.find(x => x.id === id);
  const best = CLINICS.filter(c => c.name !== p.clinic).sort((a,b) => a.pct - b.pct)[0];
  showToast(`↗ AI suggests redirecting ${p.name} to ${best.name} (${best.pct}% load, ${best.wait} min wait)`);
}

// ─── SCHEDULE PAGE ──────────────────────────────────────────────
function renderSchedule() {
  const tb = document.getElementById('schedule-tbody');
  document.getElementById('sched-today').textContent = SCHEDULE.length;
  document.getElementById('appt-badge').textContent = SCHEDULE.filter(s => s.status === 'Pending').length;
  tb.innerHTML = SCHEDULE.map((s,i) => {
    const sc = s.status === 'Confirmed' ? 'badge-low' : 'badge-med';
    return `<tr>
      <td><strong>${s.time}</strong></td>
      <td>${s.patient}</td>
      <td>${s.clinic}</td>
      <td>${s.doctor}</td>
      <td>${s.type}</td>
      <td><span class="badge ${sc}">${s.status}</span></td>
      <td>
        ${s.status === 'Pending' ? `<button class="btn btn-primary btn-sm" onclick="confirmAppt(${i})">Confirm</button>` : ''}
        <button class="btn btn-danger btn-sm" onclick="cancelAppt(${i})" style="margin-left:4px;">Cancel</button>
      </td>
    </tr>`;
  }).join('');
}

function confirmAppt(index) {
  fetch(`/api/dashboard/update-appointment/${index + 1}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'Confirmed' })
  })
  .then(response => response.json())
  .then(data => {
    if (data.success) {
      SCHEDULE[index].status = 'Confirmed';
      renderSchedule();
      showToast('✓ Appointment confirmed');
    } else {
      showToast('⚠ Error confirming appointment');
    }
  })
  .catch(error => {
    console.error('Error:', error);
    showToast('⚠ Error confirming appointment');
  });
}

function cancelAppt(index) {
  SCHEDULE.splice(index, 1);
  renderSchedule();
  showToast('✗ Appointment cancelled');
}

// ─── WAIT TIMES PAGE ────────────────────────────────────────────
let waitTrendChart;
function renderWaitTimes() {
  // Stat cards
  const sc = document.getElementById('wait-stat-cards');
  sc.innerHTML = `
    <div class="stat-card"><div class="stat-label">Fastest Clinic</div><div class="stat-value" style="font-size:18px;">Nyamirambo</div><div class="stat-delta delta-up">9 min avg</div></div>
    <div class="stat-card accent"><div class="stat-label">City Average</div><div class="stat-value">18<span style="font-size:16px;font-weight:400;color:var(--muted)">min</span></div><div class="stat-delta delta-up">↓ 12% this week</div></div>
    <div class="stat-card"><div class="stat-label">Slowest Clinic</div><div class="stat-value" style="font-size:18px;">Kigali Central</div><div class="stat-delta delta-down">42 min avg</div></div>
    <div class="stat-card"><div class="stat-label">Patients Waiting</div><div class="stat-value">284</div><div class="stat-delta text-muted">across all clinics</div></div>`;

  // Trend chart
  const ctx = document.getElementById('waitTrendChart').getContext('2d');
  if(waitTrendChart) waitTrendChart.destroy();
  waitTrendChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
      datasets: CLINICS.slice(0,4).map((c,i) => ({
        label: c.name.split(' ')[0],
        data: Array.from({length:7}, () => Math.round(c.wait * (.7 + Math.random()*.6))),
        borderColor: ['#1D9E75','#378ADD','#EF9F27','#E24B4A'][i],
        backgroundColor: 'transparent',
        borderWidth: 2, tension: .4, pointRadius: 3
      }))
    },
    options: {
      responsive:true, maintainAspectRatio:false,
      plugins: { legend:{ position:'top', labels:{ font:{size:11}, boxWidth:12 } } },
      scales: { x:{ticks:{font:{size:11}},grid:{display:false}}, y:{ticks:{font:{size:11}},grid:{color:'rgba(0,0,0,.05)'}} }
    }
  });

  // Queue list
  const ql = document.getElementById('queue-list');
  ql.innerHTML = CLINICS.map(c => {
    const col = c.level==='high'?'#E24B4A':c.level==='med'?'#EF9F27':'#1D9E75';
    const q = Math.round(c.pct * c.capacity / 100);
    return `<div class="congestion-item">
      <span class="congestion-name" style="font-weight:500;">${c.name}</span>
      <span class="text-xs text-muted" style="min-width:80px;">${q} in queue</span>
      <div class="congestion-track" style="flex:1;margin:0 12px;"><div class="congestion-fill" style="width:${c.pct}%;background:${col}"></div></div>
      <span style="font-size:13px;font-weight:600;color:${col};min-width:48px;text-align:right;">${c.wait} min</span>
    </div>`;
  }).join('');
}

// ─── PREDICTIONS PAGE ───────────────────────────────────────────
let predChart, forecastChart;
function renderPredictions() {
  const pc = document.getElementById('predChart').getContext('2d');
  if(predChart) predChart.destroy();
  predChart = new Chart(pc, {
    type: 'bar',
    data: {
      labels: ['6am','8am','10am','12pm','2pm','4pm','6pm','8pm'],
      datasets: [{
        label: 'Predicted Load',
        data: [45,82,134,98,118,86,62,38],
        backgroundColor: (ctx) => {
          const v = ctx.parsed.y;
          return v > 120 ? '#E24B4A' : v > 90 ? '#EF9F27' : '#1D9E75';
        },
        borderRadius: 5
      }]
    },
    options: {
      responsive:true, maintainAspectRatio:false,
      plugins:{ legend:{display:false} },
      scales:{ x:{ticks:{font:{size:11}},grid:{display:false}}, y:{ticks:{font:{size:11}},grid:{color:'rgba(0,0,0,.05)'}} }
    }
  });

  const fc = document.getElementById('forecastChart').getContext('2d');
  if(forecastChart) forecastChart.destroy();
  forecastChart = new Chart(fc, {
    type: 'line',
    data: {
      labels: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
      datasets: [
        { label:'Predicted', data:[320,285,342,298,378,412,285], borderColor:'#1D9E75', backgroundColor:'rgba(29,158,117,.08)', borderWidth:2, tension:.4, fill:true },
        { label:'Historical Avg', data:[310,300,310,305,350,390,270], borderColor:'#B5D4F4', borderDash:[5,4], borderWidth:2, tension:.4 }
      ]
    },
    options: {
      responsive:true, maintainAspectRatio:false,
      plugins:{ legend:{position:'top',labels:{font:{size:11},boxWidth:12}} },
      scales:{ x:{ticks:{font:{size:11}},grid:{display:false}}, y:{ticks:{font:{size:11}},grid:{color:'rgba(0,0,0,.05)'}} }
    }
  });

  // AI Recommendations
  document.getElementById('ai-recommendations').innerHTML = [
    { icon:'🏥', title:'Redistribute to Kimironko HC', desc:'Current load is only 23%. Redirect patients from Kigali Central (87% full) to save avg 30min per patient.', type:'action', badge:'High Impact' },
    { icon:'⏰', title:'Best visit window: 2–4 PM today', desc:'AI predicts a 42% drop in wait times after 2 PM across all clinics. Recommend notifying patients.', type:'timing', badge:'Today' },
    { icon:'📅', title:'Pre-book Thursday slots', desc:'Thursday is forecasted to be 18% above weekly average. Pre-booking can reduce walk-in surge by 35%.', type:'schedule', badge:'This Week' },
    { icon:'⚠️', title:'Kigali Central approaching capacity', desc:'At current intake rate, Kigali Central will reach 95% capacity by 11:30 AM. Activate overflow protocol.', type:'alert', badge:'Urgent' },
  ].map(r => {
    const bc = r.type==='alert' ? 'badge-high' : r.type==='action' ? 'badge-low' : 'badge-blue';
    return `<div style="display:flex;align-items:flex-start;gap:14px;padding:14px 0;border-bottom:1px solid var(--border);">
      <div style="width:38px;height:38px;background:var(--bg);border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0;">${r.icon}</div>
      <div style="flex:1;">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
          <strong style="font-size:13px;">${r.title}</strong>
          <span class="badge ${bc}">${r.badge}</span>
        </div>
        <div class="text-sm text-muted">${r.desc}</div>
      </div>
      <button class="btn btn-outline btn-sm">Apply</button>
    </div>`;
  }).join('');
}

// ─── REDIRECTIONS PAGE ──────────────────────────────────────────
let redirectChart;
function renderRedirections() {
  const tb = document.getElementById('redirect-tbody');
  tb.innerHTML = REDIRECTIONS.map(r => {
    const sc = r.status === 'Accepted' ? 'badge-low' : 'badge-high';
    return `<tr>
      <td>${r.time}</td><td>${r.patient}</td><td>${r.from}</td><td>${r.to}</td>
      <td><span class="badge badge-blue">${r.reason}</span></td>
      <td><span class="badge ${sc}">${r.status}</span></td>
    </tr>`;
  }).join('');

  const rc = document.getElementById('redirectChart').getContext('2d');
  if(redirectChart) redirectChart.destroy();
  redirectChart = new Chart(rc, {
    type: 'line',
    data: {
      labels: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
      datasets: [
        { label:'Accepted', data:[28,32,24,36,30,41,38], borderColor:'#1D9E75', backgroundColor:'rgba(29,158,117,.1)', fill:true, tension:.4, borderWidth:2 },
        { label:'Declined', data:[8,10,7,12,9,15,11], borderColor:'#E24B4A', backgroundColor:'rgba(226,75,74,.05)', fill:true, tension:.4, borderWidth:2 }
      ]
    },
    options: {
      responsive:true, maintainAspectRatio:false,
      plugins:{ legend:{position:'top',labels:{font:{size:11},boxWidth:12}} },
      scales:{ x:{ticks:{font:{size:11}},grid:{display:false}}, y:{ticks:{font:{size:11}},grid:{color:'rgba(0,0,0,.05)'}} }
    }
  });
}

function simulateRedirection() {
  const from = CLINICS.filter(c => c.level !== 'low')[Math.floor(Math.random()*CLINICS.filter(c=>c.level!=='low').length)];
  const to = CLINICS.filter(c => c.level === 'low')[0];
  const names = ['Alex M.','Sophie K.','Pierre N.','Diane U.','Roger B.','Claire H.'];
  const n = names[Math.floor(Math.random()*names.length)];
  const now = new Date();
  const t = now.getHours().toString().padStart(2,'0')+':'+now.getMinutes().toString().padStart(2,'0');
  
  fetch('/api/dashboard/add-redirection', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      time: t + (now.getHours() < 12 ? 'AM' : 'PM'),
      patient: n,
      from: from.name,
      to: to.name,
      reason: 'AI Recommendation',
      status: 'Accepted'
    })
  })
  .then(response => response.json())
  .then(data => {
    if (data.success) {
      REDIRECTIONS.unshift({
        time: t + (now.getHours() < 12 ? 'AM' : 'PM'),
        patient: n,
        from: from.name,
        to: to.name,
        reason: 'AI Recommendation',
        status: 'Accepted'
      });
      renderRedirections();
      showToast(`↗ ${n} redirected from ${from.name} to ${to.name}`);
    } else {
      showToast('⚠ Error adding redirection');
    }
  })
  .catch(error => {
    console.error('Error:', error);
    showToast('⚠ Error adding redirection');
  });
}

// ─── BOOKING MODAL ──────────────────────────────────────────────
function openBookingModal() {
  populateClinicSelect('book-clinic');
  populateClinicSelect('pat-clinic', true);
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('book-date').value = today;
  document.getElementById('ai-suggestion').style.display = 'block';
  const best = CLINICS.sort((a,b) => a.pct - b.pct)[0];
  document.getElementById('suggest-clinic').textContent = best.name + ' (' + best.wait + ' min)';
  document.getElementById('booking-modal').classList.add('open');
}
function openBookingModalFor(id) {
  openBookingModal();
  document.getElementById('book-clinic').value = id;
}
function populateClinicSelect(id, includeAuto) {
  const sel = document.getElementById(id);
  sel.innerHTML = includeAuto ? '<option value="auto">🤖 AI Recommend (Best option)</option>' : '<option value="">Choose a clinic…</option>';
  CLINICS.forEach(c => {
    const o = document.createElement('option');
    o.value = c.id; o.textContent = `${c.name} (${c.wait} min wait)`;
    sel.appendChild(o);
  });
}
function confirmBooking() {
  const patient = document.getElementById('book-patient').value.trim();
  const clinicId = document.getElementById('book-clinic').value;
  const time = document.getElementById('book-time').value;
  const type = document.getElementById('book-type').value;
  if(!patient || !clinicId) { showToast('⚠ Please fill in all required fields'); return; }
  const clinic = CLINICS.find(c => c.id == clinicId);
  
  fetch('/api/dashboard/add-appointment', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      time: time,
      patient: patient,
      clinic: clinic.name,
      doctor: 'Dr. TBD',
      type: type.split(' ')[0],
      status: 'Pending'
    })
  })
  .then(response => response.json())
  .then(data => {
    if (data.success) {
      SCHEDULE.push({
        time: time,
        patient: patient,
        clinic: clinic.name,
        doctor: 'Dr. TBD',
        type: type.split(' ')[0],
        status: 'Pending'
      });
      document.getElementById('appt-badge').textContent = SCHEDULE.filter(s => s.status === 'Pending').length;
      document.getElementById('dash-appt-count').textContent = SCHEDULE.length;
      closeModal('booking-modal');
      showToast(`✓ Appointment booked for ${patient} at ${clinic.name}`);
    } else {
      showToast('⚠ Error booking appointment');
    }
  })
  .catch(error => {
    console.error('Error:', error);
    showToast('⚠ Error booking appointment');
  });
}
function openPatientModal() {
  populateClinicSelect('pat-clinic', true);
  document.getElementById('patient-modal').classList.add('open');
}
function registerPatient() {
  const name = document.getElementById('pat-name').value.trim();
  const age = document.getElementById('pat-age').value;
  const reason = document.getElementById('pat-reason').value;
  let clinicId = document.getElementById('pat-clinic').value;
  if(!name || !age) { showToast('⚠ Please fill in patient name and age'); return; }
  let clinic;
  if(clinicId === 'auto') { clinic = CLINICS.sort((a,b) => a.pct - b.pct)[0]; }
  else { clinic = CLINICS.find(c => c.id == clinicId); }
  
  fetch('/api/dashboard/add-patient', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: name,
      age: parseInt(age),
      clinic: clinic.name,
      type: reason,
      wait: clinic.wait,
      status: 'In Queue'
    })
  })
  .then(response => response.json())
  .then(data => {
    if (data.success) {
      PATIENTS.push({
        id: PATIENTS.length + 1,
        name: name,
        age: parseInt(age),
        clinic: clinic.name,
        type: reason,
        wait: clinic.wait,
        status: 'In Queue'
      });
      document.getElementById('stat-patients').textContent = (parseInt(document.getElementById('stat-patients').textContent.replace(',',''))+1).toLocaleString();
      closeModal('patient-modal');
      showToast(`✓ ${name} registered and assigned to ${clinic.name}`);
    } else {
      showToast('⚠ Error registering patient');
    }
  })
  .catch(error => {
    console.error('Error:', error);
    showToast('⚠ Error registering patient');
  });
}
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

// ─── SEARCH ─────────────────────────────────────────────────────
function handleSearch(val) {
  if(!val) return;
  const v = val.toLowerCase();
  const match = CLINICS.find(c => c.name.toLowerCase().includes(v));
  if(match) { navigate('clinics'); }
}

// ─── TOAST ──────────────────────────────────────────────────────
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3000);
}

// ─── LIVE SIMULATION ────────────────────────────────────────────
function simulateLiveUpdates() {
  setInterval(() => {
    CLINICS.forEach(c => {
      const delta = (Math.random() - .48) * 3;
      c.pct = Math.max(5, Math.min(98, Math.round(c.pct + delta)));
      c.level = c.pct > 75 ? 'high' : c.pct > 45 ? 'med' : 'low';
      c.wait = Math.max(5, Math.round(c.pct * .5));
    });
  }, 8000);
}

// ─── RESPONSIVE ─────────────────────────────────────────────────
function checkResponsive() {
  const btn = document.getElementById('menu-btn');
  if(window.innerWidth <= 768) btn.style.display = 'flex';
  else { btn.style.display = 'none'; document.getElementById('sidebar').classList.remove('open'); }
}

// ─── INIT ────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  loadDashboardData();
  simulateLiveUpdates();
  checkResponsive();
  window.addEventListener('resize', checkResponsive);
  // Close modals on overlay click
  document.querySelectorAll('.modal-overlay').forEach(o => {
    o.addEventListener('click', e => { if(e.target === o) o.classList.remove('open'); });
  });
});
