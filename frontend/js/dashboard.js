let currentAlert = null;
let locationWatchId = null;
let locationUpdateInterval = null;

document.addEventListener('DOMContentLoaded', () => {
    if (!isAuthenticated()) {
        window.location.href = 'index.html';
        return;
    }

    initEmergencyButtons();
    initContacts();
    loadContacts();
    initAuthorities();
    loadAuthorities();
});

function initEmergencyButtons() {
    const sosBtn = document.getElementById('sos-btn');
    const accidentBtn = document.getElementById('accident-btn');
    const cancelBtn = document.getElementById('cancel-alert-btn');

    if (sosBtn) {
        sosBtn.addEventListener('click', () => {
            if (confirm('Are you sure you want to send a DANGER alert?')) {
                createAlert('SOS');
            }
        });
    }

    if (accidentBtn) {
        accidentBtn.addEventListener('click', () => {
            if (confirm('Are you sure you want to send an ACCIDENT alert?')) {
                createAlert('ACCIDENT');
            }
        });
    }

    if (cancelBtn) {
        cancelBtn.addEventListener('click', () => cancelCurrentAlert());
    }
}

function getCurrentLocation() {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            reject(new Error('Geolocation is not supported by your browser'));
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                resolve({
                    lat: position.coords.latitude,
                    lng: position.coords.longitude,
                    accuracy: position.coords.accuracy,
                });
            },
            (error) => {
                reject(new Error('Unable to get your location: ' + error.message));
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0,
            }
        );
    });
}

async function createAlert(alertType) {
    try {
        showAlertStatus('Getting your location...', 'info');

        const location = await getCurrentLocation();

        showAlertStatus('Creating alert...', 'info');

        const alertData = {
            alert_type: alertType,
            lat: location.lat,
            lng: location.lng,
            message: alertType === 'Alert' 
                ? 'I am in danger. Please help.' 
                : 'Accident occurred. Please help.',
        };

        if (alertType === 'ACCIDENT') {
            const severity = confirm('Is this a serious accident? (OK for Serious, Cancel for Minor)');
            alertData.severity = severity ? 'SERIOUS' : 'MINOR';
            
            const peopleCount = prompt('How many people are injured? (Enter number)');
            if (peopleCount) {
                alertData.people_count = parseInt(peopleCount);
            }
        }

        const result = await apiRequest(API_ENDPOINTS.alerts.create, {
            method: 'POST',
            body: JSON.stringify(alertData),
        });

        currentAlert = result.alert_id;
        showAlertStatus(
            `Alert sent! Notifying contacts and authorities.\n Track: ${result.track_url}`,
            'success'
        );

        const activeControls = document.getElementById('active-alert-controls');
        if (activeControls) {
            activeControls.classList.remove('hidden');
        }

        startLocationSharing(result.alert_id);

        setupSMSFallback(alertType, location);

    } catch (error) {
        console.error('Create alert error:', error);
        showAlertStatus('Failed to create alert: ' + error.message, 'error');
        
        try {
            const location = await getCurrentLocation();
            setupSMSFallback(alertType, location);
        } catch (locError) {
            showAlertStatus('Unable to get location. Please try again.', 'error');
        }
    }
}

function startLocationSharing(alertId) {
    let updateCount = 0;
    const fastUpdateLimit = ALERT_CONFIG.fastUpdateDuration / ALERT_CONFIG.locationUpdateInterval;

    if (navigator.geolocation) {
        locationWatchId = navigator.geolocation.watchPosition(
            async (position) => {
                try {
                    await apiRequest(API_ENDPOINTS.alerts.location(alertId), {
                        method: 'POST',
                        body: JSON.stringify({
                            lat: position.coords.latitude,
                            lng: position.coords.longitude,
                            accuracy: position.coords.accuracy,
                        }),
                    });
                    updateCount++;
                } catch (error) {
                    console.error('Location update error:', error);
                }
            },
            (error) => {
                console.error('Location watch error:', error);
            },
            {
                enableHighAccuracy: true,
                maximumAge: 5000,
            }
        );
    }

    locationUpdateInterval = setInterval(async () => {
        try {
            const location = await getCurrentLocation();
            await apiRequest(API_ENDPOINTS.alerts.location(alertId), {
                method: 'POST',
                body: JSON.stringify({
                    lat: location.lat,
                    lng: location.lng,
                    accuracy: location.accuracy,
                }),
            });
            updateCount++;
        } catch (error) {
            console.error('Location update error:', error);
        }
    }, updateCount < fastUpdateLimit 
        ? ALERT_CONFIG.locationUpdateInterval 
        : ALERT_CONFIG.locationUpdateIntervalSlow);
}

function stopLocationSharing() {
    if (locationWatchId !== null) {
        navigator.geolocation.clearWatch(locationWatchId);
        locationWatchId = null;
    }

    if (locationUpdateInterval) {
        clearInterval(locationUpdateInterval);
        locationUpdateInterval = null;
    }
}

async function cancelCurrentAlert() {
    if (!currentAlert) return;

    if (!confirm('Are you sure you want to cancel this alert?')) {
        return;
    }

    try {
        await apiRequest(API_ENDPOINTS.alerts.cancel(currentAlert), {
            method: 'POST',
        });

        stopLocationSharing();
        currentAlert = null;

        showAlertStatus('Alert cancelled', 'success');
        
        const activeControls = document.getElementById('active-alert-controls');
        if (activeControls) {
            activeControls.classList.add('hidden');
        }
    } catch (error) {
        console.error('Cancel alert error:', error);
        showAlertStatus('Failed to cancel alert: ' + error.message, 'error');
    }
}

function setupSMSFallback(alertType, location) {
    console.log('📱 SMS Fallback:', {
        type: alertType,
        location: `${location.lat},${location.lng}`,
        mapsLink: `https://maps.google.com?q=${location.lat},${location.lng}`,
    });

    const user = getCurrentUser();
    const message = `URGENT: ${user.full_name} pressed ${alertType}. Location: https://maps.google.com?q=${location.lat},${location.lng}`;
}



function showAlertStatus(message, type = 'info') {
    const statusEl = document.getElementById('alert-status');
    if (statusEl) {
        statusEl.textContent = message;
        statusEl.className = `alert-status ${type}`;
        statusEl.classList.remove('hidden');
    }
}

function initContacts() {
    const addBtn = document.getElementById('add-contact-btn');
    const modal = document.getElementById('contact-modal');
    const closeBtn = document.getElementById('close-modal');
    const cancelBtn = document.getElementById('cancel-contact');
    const backdrop = document.getElementById('modal-backdrop');
    const form = document.getElementById('contact-form');

    if (addBtn) {
        addBtn.addEventListener('click', () => openContactModal());
    }

    if (closeBtn) {
        closeBtn.addEventListener('click', () => closeContactModal());
    }

    if (cancelBtn) {
        cancelBtn.addEventListener('click', () => closeContactModal());
    }

    if (backdrop) {
        backdrop.addEventListener('click', () => closeContactModal());
    }

    if (form) {
        form.addEventListener('submit', handleContactSubmit);
    }
}

async function loadContacts() {
    const container = document.getElementById('contacts-list');
    if (container) {
        container.innerHTML = '<div class="loading-placeholder">Loading contacts...</div>';
    }

    try {
        const contacts = await apiRequest(API_ENDPOINTS.contacts.list);
        displayContacts(contacts);
    } catch (error) {
        console.error('Load contacts error:', error);
        if (container) {
            container.innerHTML = '<p style="text-align: center; color: #e74c3c;">Failed to load contacts. Please refresh.</p>';
        }
    }
}

function displayContacts(contacts) {
    const container = document.getElementById('contacts-list');
    if (!container) return;

    if (contacts.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #666; padding: 2rem;">No contacts added yet. Click "Add Contact" to get started.</p>';
        return;
    }

    const displayContacts = contacts.slice(0, 4);
    container.innerHTML = displayContacts.map(contact => `
        <div class="contact-item">
            <div class="contact-info">
                <h4>${contact.name}</h4>
                <p>${contact.phone}${contact.email ? ` • ${contact.email}` : ''}${contact.relation ? ` • ${contact.relation}` : ''}</p>
            </div>
            <div class="contact-actions">
                <button class="btn-icon edit" onclick="editContact(${contact.id})" aria-label="Edit contact" title="Edit">
                    ✏️
                </button>
                <button class="btn-icon delete" onclick="deleteContact(${contact.id})" aria-label="Delete contact" title="Delete">
                    🗑️
                </button>
            </div>
        </div>
    `).join('');
}

function openContactModal(contact = null) {
    const modal = document.getElementById('contact-modal');
    const form = document.getElementById('contact-form');
    const title = document.getElementById('modal-title');

    if (modal && form) {
        form.reset();
        
        if (contact) {
            title.textContent = 'Edit Contact';
            document.getElementById('contact-id').value = contact.id;
            document.getElementById('contact-name').value = contact.name || '';
            document.getElementById('contact-phone').value = contact.phone || '';
            document.getElementById('contact-email').value = contact.email || '';
            document.getElementById('contact-relation').value = contact.relation || '';
        } else {
            title.textContent = 'Add Contact';
            document.getElementById('contact-id').value = '';
        }
        modal.classList.remove('hidden');
    }
}

function closeContactModal() {
    const modal = document.getElementById('contact-modal');
    if (modal) {
        modal.classList.add('hidden');
    }
}

async function handleContactSubmit(event) {
    event.preventDefault();
    const form = event.target;
    const submitBtn = form.querySelector('button[type="submit"]');
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());
    const contactId = data.id;

    setButtonLoading(submitBtn, true);

    try {
        if (contactId) {
            await apiRequest(API_ENDPOINTS.contacts.update(contactId), {
                method: 'PUT',
                body: JSON.stringify({
                    name: data.name,
                    phone: data.phone,
                    email: data.email,
                    relation: data.relation,
                }),
            });
        } else {
            await apiRequest(API_ENDPOINTS.contacts.create, {
                method: 'POST',
                body: JSON.stringify({
                    name: data.name,
                    phone: data.phone,
                    email: data.email,
                    relation: data.relation,
                }),
            });
        }

        closeContactModal();
        form.reset();
        document.getElementById('contact-id').value = '';
        loadContacts();
    } catch (error) {
        console.error('Save contact error:', error);
        const errorMessage = error.message || 'Failed to save contact. Please try again.';
        alert('Failed to save contact: ' + errorMessage);
        setButtonLoading(submitBtn, false);
    }
}

async function editContact(contactId) {
    try {
        const contacts = await apiRequest(API_ENDPOINTS.contacts.list);
        const contact = contacts.find(c => c.id === contactId);
        if (contact) {
            openContactModal(contact);
        }
    } catch (error) {
        console.error('Edit contact error:', error);
        alert('Failed to load contact: ' + error.message);
    }
}

async function deleteContact(contactId) {
    if (!confirm('Are you sure you want to delete this contact?')) {
        return;
    }

    try {
        await apiRequest(API_ENDPOINTS.contacts.delete(contactId), {
            method: 'DELETE',
        });
        loadContacts();
    } catch (error) {
        alert('Failed to delete contact: ' + error.message);
    }
}

function initAuthorities() {
    const refreshBtn = document.getElementById('refresh-authorities-btn');
    if (refreshBtn) {
        refreshBtn.addEventListener('click', () => loadAuthorities());
    }
}

async function loadAuthorities() {
    const container = document.getElementById('authorities-list');
    if (container) {
        container.innerHTML = '<div class="loading-placeholder">Loading nearby authorities...</div>';
    }

    try {
        const location = await getCurrentLocation();

        const police = await apiRequest(`${API_ENDPOINTS.authorities.nearby}?lat=${location.lat}&lng=${location.lng}&type=POLICE&limit=3`);

        const hospitals = await apiRequest(`${API_ENDPOINTS.authorities.nearby}?lat=${location.lat}&lng=${location.lng}&type=HOSPITAL&limit=3`);

        displayAuthorities([...police.authorities, ...hospitals.authorities]);
    } catch (error) {
        console.error('Load authorities error:', error);
        if (container) {
            container.innerHTML = '<p style="text-align: center; color: #e74c3c;">Failed to load authorities. Please check location permissions and try again.</p>';
        }
    }
}

function displayAuthorities(authorities) {
    const container = document.getElementById('authorities-list');
    if (!container) return;

    if (authorities.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #666; padding: 2rem;">No authorities found nearby.</p>';
        return;
    }

    authorities.sort((a, b) => a.distance_m - b.distance_m);

    container.innerHTML = authorities.map(authority => {
        const typeIcon = authority.type === 'POLICE' ? '👮' : '🏥';
        const typeLabel = authority.type === 'POLICE' ? 'Police Station' : 'Hospital';
        const distance = (authority.distance_m / 1000).toFixed(1); // Convert to km

        return `
            <div class="contact-item">
                <div class="contact-info">
                    <h4>${typeIcon} ${authority.name}</h4>
                    <p>${typeLabel} • ${authority.phone} • ${distance} km away</p>
                    ${authority.address ? `<small style="color: #666;">${authority.address}</small>` : ''}
                </div>
                <div class="contact-actions">
                    <button class="btn-icon" onclick="callAuthority('${authority.phone}')" aria-label="Call ${authority.name}" title="Call">
                        📞
                    </button>
                    <a href="https://maps.google.com?q=${authority.latitude},${authority.longitude}"
                       target="_blank" class="btn-icon" aria-label="View on map" title="Map">
                        🗺️
                    </a>
                </div>
            </div>
        `;
    }).join('');
}

function callAuthority(phone) {
    if (confirm(`Call ${phone}?`)) {
        window.location.href = `tel:${phone}`;
    }
}

window.editContact = editContact;
window.deleteContact = deleteContact;
window.callAuthority = callAuthority;

