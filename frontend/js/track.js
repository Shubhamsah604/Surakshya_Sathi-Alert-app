let map = null;
let marker = null;
let pollInterval = null;
let alertId = null;
let infoWindow = null;

document.addEventListener('DOMContentLoaded', () => {
    const path = window.location.pathname.split('/');
    alertId = path[path.length - 1];

    if (!alertId || alertId === 'track.html' || alertId === '') {
        alert('Invalid alert ID');
        return;
    }

    initMap();
    loadAlertData();
    startPolling();
});

function initMap() {
    const mapContainer = document.getElementById('map');
    if (!mapContainer) return;

    const defaultLocation = [27.7172, 85.3240];

    if (typeof L === 'undefined') {
        const loading = document.getElementById('map-loading');
        if (loading) {
            loading.innerHTML = '<p style="color: #e74c3c;"> Leaflet not loaded. Please check your internet connection.</p>';
        }
        return;
    }

    map = L.map(mapContainer).setView(defaultLocation, 15);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors',
        maxZoom: 19,
    }).addTo(map);

    marker = L.marker(defaultLocation, {
        icon: L.divIcon({
            className: 'custom-marker',
            html: '<div style="background-color: #e74c3c; border: 2px solid #ffffff; border-radius: 50%; width: 16px; height: 16px;"></div>',
            iconSize: [16, 16],
            iconAnchor: [8, 8],
        })
    }).addTo(map);

    const loading = document.getElementById('map-loading');
    if (loading) {
        loading.style.display = 'none';
    }
}

async function loadAlertData() {
    try {
        const response = await fetch(`${API_ENDPOINTS.alerts.get(alertId)}`);
        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || 'Failed to load alert');
        }

        displayAlertInfo(result.alert);
        updateLocation(result.latest_location);

        const user = result.alert.user;
        if (user) {
            const phoneLink = document.getElementById('user-phone-link');
            const bloodGroup = document.getElementById('user-blood-group');
            const allergies = document.getElementById('user-allergies');

            if (phoneLink && user.phone) {
                phoneLink.href = `tel:${user.phone}`;
                phoneLink.textContent = user.phone;
            }

            if (bloodGroup) {
                bloodGroup.textContent = user.blood_group || '-';
            }

            if (allergies) {
                allergies.textContent = user.allergies || '-';
            }

            const callButton = document.getElementById('call-button');
            if (callButton && user.phone) {
                callButton.href = `tel:${user.phone}`;
            }
        }
    } catch (error) {
        console.error('Load alert data error:', error);
        const alertInfo = document.getElementById('alert-info');
        if (alertInfo) {
            alertInfo.innerHTML = `
                <div class="info-card">
                    <h3 style="color: #e74c3c;">Error</h3>
                    <p>Failed to load alert: ${error.message}</p>
                </div>
            `;
        }
    }
}

function displayAlertInfo(alert) {
    const alertType = document.getElementById('alert-type');
    const userName = document.getElementById('alert-user-name');
    const alertTime = document.getElementById('alert-time');
    const alertStatus = document.getElementById('alert-status');

    if (alertType) {
        alertType.textContent = `${alert.alert_type} Alert`;
        alertType.style.color = alert.alert_type === 'SOS' ? '#e74c3c' : '#f39c12';
    }

    if (userName) {
        userName.textContent = `From: ${alert.user.full_name}`;
    }

    if (alertTime) {
        const date = new Date(alert.created_at);
        alertTime.textContent = `Time: ${date.toLocaleString()}`;
    }

    if (alertStatus) {
        alertStatus.textContent = alert.status;
        alertStatus.className = `status-badge ${alert.status.toLowerCase()}`;
    }
}

function updateLocation(location) {
    if (!location) return;

    const position = [location.latitude, location.longitude];

    if (map && marker) {
        marker.setLatLng(position);
        map.setView(position, map.getZoom());

        if (!infoWindow) {
            infoWindow = L.popup()
                .setLatLng(position)
                .setContent(`
                    <div style="padding: 0.5rem; font-family: Arial, sans-serif;">
                        <strong>Alert Location</strong><br>
                        Lat: ${location.latitude.toFixed(6)}<br>
                        Lng: ${location.longitude.toFixed(6)}<br>
                        ${location.accuracy ? `Accuracy: ${Math.round(location.accuracy)}m` : ''}
                    </div>
                `)
                .openOn(map);
        } else {
            infoWindow.setLatLng(position);
            infoWindow.setContent(`
                <div style="padding: 0.5rem; font-family: Arial, sans-serif;">
                    <strong>Alert Location</strong><br>
                    Lat: ${location.latitude.toFixed(6)}<br>
                    Lng: ${location.longitude.toFixed(6)}<br>
                    ${location.accuracy ? `Accuracy: ${Math.round(location.accuracy)}m` : ''}
                </div>
            `);
        }
    }

    const mapsButton = document.getElementById('maps-button');
    if (mapsButton) {
        mapsButton.href = `https://maps.google.com?q=${location.latitude},${location.longitude}`;
    }

    const lastUpdate = document.getElementById('last-update');
    if (lastUpdate && location.recorded_at) {
        const date = new Date(location.recorded_at);
        lastUpdate.textContent = date.toLocaleString();
    }
}

function startPolling() {
    loadAlertData();

    pollInterval = setInterval(() => {
        loadLocationUpdate();
    }, TRACKING_CONFIG.pollInterval);
}

async function loadLocationUpdate() {
    try {
        const response = await fetch(`${API_ENDPOINTS.alerts.locations(alertId)}?limit=1`);
        const result = await response.json();

        if (response.ok && result.locations && result.locations.length > 0) {
            const latestLocation = result.locations[0];
            updateLocation(latestLocation);
        }
    } catch (error) {
        console.error('Load location update error:', error);
    }
}

window.addEventListener('beforeunload', () => {
    if (pollInterval) {
        clearInterval(pollInterval);
    }
});

