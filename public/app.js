/**
 * NIRBHAYA Mobile-First Application Client
 * Phase 10 Production Hardening & Pune Pilot
 */

let mapInstance = null;
let currentLanguage = 'en';
let activeJourneyInterval = null;
let journeySecondsRemaining = 15 * 60; // 15 mins

// Sample Pilot Data (Pune Testbed)
const pilotFacilities = [
  { name: 'Shivajinagar Police Headquarters', category: 'police', lat: 18.5314, lon: 73.8446, phone: '020-25531000' },
  { name: 'Sancheti Multi-Speciality Hospital', category: 'hospital', lat: 18.5302, lon: 73.8505, phone: '020-28999999' },
  { name: 'Kothrud Police Station Paud Road', category: 'police', lat: 18.5074, lon: 73.8077, phone: '020-25381000' },
  { name: 'Ruby Hall Clinic Hinjawadi Phase 1', category: 'hospital', lat: 18.594, lon: 73.745, phone: '020-66455100' },
  { name: 'Hadapsar Police Post (Gadital)', category: 'police', lat: 18.5015, lon: 73.9312, phone: '020-26871000' },
  { name: 'Sakhi One-Stop Crisis Center Pune', category: 'sakhi', lat: 18.528, lon: 73.855, phone: '181' },
];

const sampleHazards = [
  {
    id: 'hz_sn_01',
    title: 'Dark Stretch behind JM Road Lane',
    type: 'dark_stretch',
    location: 'Shivajinagar, Pune',
    lat: 18.5295,
    lon: 73.846,
    upvotes: 6,
    downvotes: 0,
    civicStatus: 'acknowledged',
    description: '3 consecutive streetlights non-operational. Low footfall after 21:30.',
    freshness: 'Reported 4h ago',
  },
  {
    id: 'hz_kt_02',
    title: 'Deserted Underpass near Paud Road',
    type: 'deserted_underpass',
    location: 'Kothrud, Pune',
    lat: 18.502,
    lon: 73.805,
    upvotes: 11,
    downvotes: 1,
    civicStatus: 'in_progress',
    description: 'Railway culvert underpass with zero lighting. Avoid after 22:00.',
    freshness: 'Reported 12h ago',
  },
  {
    id: 'hz_hj_03',
    title: 'Unlit Maan Road Connector',
    type: 'dark_stretch',
    location: 'Hinjawadi Phase 1, Pune',
    lat: 18.583,
    lon: 73.715,
    upvotes: 8,
    downvotes: 0,
    civicStatus: 'submitted',
    description: 'Sparse corporate shuttle visibility on interior bypass road.',
    freshness: 'Reported 1d ago',
  },
];

const sampleRoutes = [
  {
    id: 'rt_main_avenue',
    name: 'Via FC Road & Karve Road (Commercial)',
    distance: '4.2 km',
    duration: '22 mins',
    threatLevel: 'AMBER',
    score: 0.38,
    coverage: '92%',
    assistancePoints: 4,
    unmappedRatio: '5%',
    pros: 'Continuous commercial illumination, 3 open pharmacies, frequent police patrolling',
    warnings: 'Minor footpath excavation near Deccan corner',
    recommended: true,
  },
  {
    id: 'rt_interior_shortcut',
    name: 'Via Law College Interior Cutoff',
    distance: '3.6 km',
    duration: '18 mins',
    threatLevel: 'ORANGE',
    score: 0.65,
    coverage: '74%',
    assistancePoints: 1,
    unmappedRatio: '28%',
    pros: 'Shorter walking distance',
    warnings: 'Unlit residential stretch; 2 verified loitering complaints in past 48 hours',
    recommended: false,
  },
];

// Screen Navigation
function navigateTo(screenId) {
  const target = document.getElementById(screenId);
  if (!target?.classList.contains('screen')) return;

  document.querySelector('.screen.active')?.classList.remove('active');
  target.classList.add('active');
  document.getElementById('app').dataset.screen = screenId;

  document.querySelectorAll('.nav-item').forEach((button) => {
    if (button.dataset.target === screenId) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });

  const heading = target.querySelector('h1, h2');
  if (heading) {
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }

  window.scrollTo({ top: 0, behavior: 'instant' });
  if (screenId === 'screen-map') initMap();
}

// Map Initialization
function initMap() {
  if (mapInstance) {
    mapInstance.invalidateSize();
    return;
  }

  const mapContainer = document.getElementById('mapView');
  if (!mapContainer) return;
  if (!window.L) {
    mapContainer.textContent = 'The map is unavailable. Reconnect and reload to try again.';
    return;
  }
  mapContainer.textContent = '';

  // Center on Pune (Shivajinagar / Deccan Gymkhana)
  mapInstance = L.map('mapView').setView([18.5246, 73.8415], 13);

  // Free OpenStreetMap Tiles (ODbL)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© OpenStreetMap contributors (ODbL 1.0)',
  }).addTo(mapInstance);

  // Plot Assistance Facilities (Police & Hospitals)
  pilotFacilities.forEach((fac) => {
    const iconSymbol = fac.category === 'police' ? '👮' : fac.category === 'sakhi' ? '🧕' : '🏥';
    const markerHtml = `<div style="font-size: 20px;">${iconSymbol}</div>`;
    const customIcon = L.divIcon({ html: markerHtml, className: 'map-facility-marker' });

    L.marker([fac.lat, fac.lon], { icon: customIcon })
      .addTo(mapInstance)
      .bindPopup(`<strong>${fac.name}</strong><br>Category: ${fac.category.toUpperCase()}<br><a href="tel:${fac.phone}">Call ${fac.phone}</a>`);
  });

  // Plot Hazards
  sampleHazards.forEach((hz) => {
    const markerHtml = `<div style="font-size: 22px;">⚠️</div>`;
    const customIcon = L.divIcon({ html: markerHtml, className: 'map-hazard-marker' });

    L.marker([hz.lat, hz.lon], { icon: customIcon })
      .addTo(mapInstance)
      .bindPopup(`<strong>${escapeReportText(hz.title)}</strong><br>${escapeReportText(hz.description)}<br><small>👍 ${hz.upvotes} Confirmations</small>`);
  });

  // Plot Recommended Route Corridor Polyline (FC Road to Kothrud)
  const routeCoords = [
    [18.5314, 73.8446],
    [18.5246, 73.8415],
    [18.515, 73.83],
    [18.5074, 73.8077],
  ];

  L.polyline(routeCoords, { color: getComputedStyle(mapContainer).getPropertyValue('--secondary').trim(), weight: 5, opacity: 0.85, dashArray: '8, 8' })
    .addTo(mapInstance)
    .bindPopup('<strong>Recommended Pilot Corridor</strong><br>High lighting & 4 verified assistance facilities.');
}

function searchMapLocation() {
  const query = document.getElementById('mapSearchInput').value;
  alert(`Searching Pune pilot boundaries for "${query}". Map centered on Shivajinagar / FC Road corridor.`);
}

// Legacy hazard cards and Leaflet popups interpolate user-entered report text.
function escapeReportText(text) {
  const span = document.createElement('span');
  span.textContent = text;
  return span.innerHTML;
}

function renderHazardsList() {
  const homeMini = document.getElementById('homeRecentHazardsList');
  const fullList = document.getElementById('fullHazardsList');

  if (homeMini) {
    homeMini.innerHTML = sampleHazards
      .slice(0, 2)
      .map(
        (h) => `
      <div class="hazard-card">
        <div class="hazard-header">
          <span class="hazard-title">⚠️ ${escapeReportText(h.title)}</span>
          <span class="badge ${h.upvotes >= 5 ? 'verified' : 'info'}">${h.upvotes} Confirmations</span>
        </div>
        <p class="hazard-desc">${escapeReportText(h.description)}</p>
        <div class="hazard-footer">
          <span>${h.location}</span>
          <span class="freshness-label">${h.freshness}</span>
        </div>
      </div>
    `
      )
      .join('');
  }

  if (fullList) {
    fullList.innerHTML = sampleHazards
      .map(
        (h) => `
      <div class="hazard-card">
        <div class="hazard-header">
          <span class="hazard-title">⚠️ ${escapeReportText(h.title)}</span>
          <span class="badge ${h.upvotes >= 5 ? 'verified' : 'info'}">👍 ${h.upvotes} Verified</span>
        </div>
        <p class="hazard-desc">${escapeReportText(h.description)}</p>
        <div class="hazard-footer">
          <span>Status: <strong>${h.civicStatus.toUpperCase()}</strong></span>
          <button class="text-link-btn" onclick="upvoteHazard('${h.id}')">+ Confirm This Issue</button>
        </div>
      </div>
    `
      )
      .join('');
  }
}

function renderRoutes() {
  const list = document.getElementById('routeComparisonList');
  if (!list) return;

  list.innerHTML = sampleRoutes
    .map(
      (r) => `
    <div class="hazard-card ${r.recommended ? 'route-recommended' : 'route-caution'}">
      <div class="hazard-header">
        <span class="hazard-title">${r.name}</span>
        <span class="status-badge ${r.threatLevel.toLowerCase()}">${r.threatLevel}</span>
      </div>
      <p class="route-detail"><strong>Distance:</strong> ${r.distance} | <strong>Duration:</strong> ${r.duration}</p>
      <p class="route-detail route-pros">✅ ${r.pros}</p>
      <p class="route-detail route-warnings">⚠️ ${r.warnings}</p>
      <div class="hazard-footer">
        <span>Assistance Density: <strong>${r.assistancePoints} facilities</strong></span>
        <button class="primary-btn" onclick="startJourney()">Start Safe Journey</button>
      </div>
    </div>
  `
    )
    .join('');
}

function renderFacilities() {
  const list = document.getElementById('assistanceFacilitiesList');
  if (!list) return;

  list.innerHTML = pilotFacilities
    .map(
      (f) => `
    <div class="contact-card">
      <div class="contact-info">
        <span class="contact-avatar">${f.category === 'police' ? '👮' : f.category === 'sakhi' ? '🧕' : '🏥'}</span>
        <div>
          <strong>${f.name}</strong>
          <span class="role-badge">${f.category.toUpperCase()} • 24/7 Service</span>
          <p>Emergency: ${f.phone}</p>
        </div>
      </div>
      <a href="tel:${f.phone}" class="badge verified" style="text-decoration: none; padding: 6px 12px;">Call Now</a>
    </div>
  `
    )
    .join('');
}

function renderExplanation() {
  const factorsList = document.getElementById('explainFactorsList');
  if (!factorsList) return;

  const factors = [
    { name: 'Active Community Hazard Reports', impact: '45%', desc: '1 verified dark stretch reported on Paud road within 150m.' },
    { name: 'Ambient Lighting & Late Hour', impact: '25%', desc: 'Late evening hours (23:35 IST) with reduced natural visibility.' },
    { name: 'Emergency Assistance Density', impact: '20%', desc: 'Nearest 24/7 police station is 450m away on Paud Road.' },
    { name: 'Historical District Crime Baseline', impact: '10%', desc: 'Pune City NCRB baseline context (capped contribution).' },
  ];

  factorsList.innerHTML = factors
    .map(
      (f) => `
    <li>
      <strong>${f.name} — Impact: ${f.impact}</strong>
      <span>${f.desc}</span>
    </li>
  `
    )
    .join('');
}

function renderNotifications() {
  const list = document.getElementById('notificationHistoryList');
  if (!list) return;

  const sampleNotifications = [
    { title: 'Approaching Dark Stretch Ahead', message: 'Verified lighting complaint 180m ahead on Law College Road.', time: '12m ago', priority: 'medium' },
    { title: 'Scheduled Check-in Countdown Started', message: 'Journey active. Next check-in due in 15 minutes.', time: '25m ago', priority: 'low' },
    { title: 'Municipal Repair Acknowledged', message: 'PMC electrical dept acknowledged your streetlight report on FC Road.', time: '2h ago', priority: 'low' },
  ];

  list.innerHTML = sampleNotifications
    .map(
      (n) => `
    <div class="hazard-card">
      <strong>⚠️ ${n.title}</strong>
      <p class="hazard-desc">${n.message}</p>
      <span class="timestamp-tag">${n.time}</span>
    </div>
  `
    )
    .join('');
}

// User Actions
function saveUserProfile() {
  const name = document.getElementById('userNameInput').value;
  alert(`Simulated profile set for ${name}.`);
  navigateTo('screen-home');
}

function upvoteHazard(hazardId) {
  const h = sampleHazards.find((x) => x.id === hazardId);
  if (h) {
    h.upvotes++;
    renderHazardsList();
    alert(`Thank you for confirming "${h.title}". Community verification updated.`);
  }
}

function submitCommunityReport() {
  const title = document.getElementById('reportTitle').value;
  const desc = document.getElementById('reportDescription').value;
  const type = document.getElementById('reportIssueType').value;

  if (!title || !desc) {
    alert('Please enter both a title and description.');
    return;
  }

  sampleHazards.unshift({
    id: 'hz_user_' + Date.now(),
    title,
    type,
    location: 'Shivajinagar, Pune',
    lat: 18.525,
    lon: 73.842,
    upvotes: 1,
    downvotes: 0,
    civicStatus: 'submitted',
    description: desc,
    freshness: 'Just now',
  });

  renderHazardsList();
  alert('Report added to this local simulation as an unverified observation.');
  navigateTo('screen-hazards');
}

function saveAlertPreferences() {
  alert('Personalized alert preferences updated. Cooldown debouncing enabled.');
}

// Safety Journey
function startJourney() {
  navigateTo('screen-journey');
  startJourneyTimer();
}

function startJourneyTimer() {
  if (activeJourneyInterval) clearInterval(activeJourneyInterval);
  journeySecondsRemaining = 15 * 60;
  document.getElementById('journeyCountdown').textContent = '15:00';

  activeJourneyInterval = setInterval(() => {
    if (journeySecondsRemaining > 0) {
      journeySecondsRemaining--;
      const mins = Math.floor(journeySecondsRemaining / 60);
      const secs = journeySecondsRemaining % 60;
      const display = document.getElementById('journeyCountdown');
      if (display) {
        display.innerText = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
      }
    } else {
      clearInterval(activeJourneyInterval);
      alert('⚠️ Scheduled Check-in Deadline Reached! If not extended, contacts will receive safety notification.');
    }
  }, 1000);
}

function performCheckin() {
  journeySecondsRemaining = 15 * 60;
  alert("Simulated check-in recorded. Timer reset to 15 minutes.");
}

function extendJourney() {
  journeySecondsRemaining += 15 * 60;
  alert('Journey extended by 15 minutes.');
}

function endJourney() {
  if (activeJourneyInterval) clearInterval(activeJourneyInterval);
  alert('Simulated journey ended.');
  navigateTo('screen-home');
}

// SOS Engine
function triggerSOS() {
  if (confirm('Simulate a Red SOS? No contacts or emergency services will be notified.')) {
    alert('Simulated SOS recorded in this demo.');
  }
}

function cancelSOS() {
  const reason = prompt('Please enter reason for cancellation (e.g. "False alarm - safe"):', 'Testing personal safety SOS button');
  if (reason) {
    alert('Simulated SOS cancelled.');
    navigateTo('screen-home');
  }
}

// Multilingual Translation Toggle
document.getElementById('languageSelect')?.addEventListener('change', (e) => {
  currentLanguage = e.target.value;
  const translations = {
    en: {
      title: 'nirbhaya.',
      onboardSubtitle: 'Explore your city, plan your journeys, and stay connected with a community that looks out for you.',
    },
    hi: {
      title: 'निर्भया',
      onboardTitle: 'सशक्त, सुरक्षित आवागमन',
      onboardSubtitle: 'महिलाओं और विविध जेंडर यात्रियों के लिए समुदाय-संचालित, गोपनीयता-प्रथम सुरक्षा साथी।',
    },
    mr: {
      title: 'निर्भया',
      onboardTitle: 'सशक्त, सुरक्षित प्रवास',
      onboardSubtitle: 'महिला व लिंग-वैविध्यपूर्ण प्रवाशांसाठी सुरक्षित, समाज-सक्षम व गोपनीय वैयक्तिक सुरक्षा प्रणाली.',
    },
  };

  const t = translations[currentLanguage] || translations.en;
  document.getElementById('appTitle').innerText = t.title;
  const headline = document.getElementById('onboardTitle');
  if (currentLanguage === 'en') {
    const period = document.createElement('span');
    period.textContent = '.';
    headline.replaceChildren('Freedom in', document.createElement('br'), 'every step', period);
  } else {
    headline.textContent = t.onboardTitle;
  }
  document.getElementById('onboardSubtitle').innerText = t.onboardSubtitle;
});

// App Entry Point
window.addEventListener('DOMContentLoaded', () => {
  renderHazardsList();
  renderRoutes();
  renderFacilities();
  renderExplanation();
  renderNotifications();

  const shortcut = new URLSearchParams(window.location.search).get('screen');
  if (shortcut === 'sos') navigateTo('screen-sos');
  else if (shortcut === 'journey') navigateTo('screen-journey');
});
