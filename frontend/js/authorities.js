let apiKey = null;
let refreshInterval = null;

document.addEventListener('DOMContentLoaded', () => {
    const loginBtn = document.getElementById('login-authority-btn');
    const apiKeyInput = document.getElementById('api-key-input');
    const refreshBtn = document.getElementById('refresh-alerts-btn');

    if (loginBtn) {
        loginBtn.addEventListener('click', handleAuthorityLogin);
    }

    if (apiKeyInput) {
        apiKeyInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                handleAuthorityLogin();
            }
        });
    }

    if (refreshBtn) {
        refreshBtn.addEventListener('click', () => {
            if (apiKey) {
                loadAlerts();
            }
        });
    }
});

function handleAuthorityLogin() {
    const apiKeyInput = document.getElementById('api-key-input');
    if (!apiKeyInput) return;

    apiKey = apiKeyInput.value.trim();
    if (!apiKey) {
        alert('Please enter an API key');
        return;
    }

    const loginPrompt = document.getElementById('login-prompt');
    const dashboardContent = document.getElementById('dashboard-content');

    if (loginPrompt) loginPrompt.classList.add('hidden');
    if (dashboardContent) dashboardContent.classList.remove('hidden');

    loadAlerts();
    
    if (refreshInterval) {
        clearInterval(refreshInterval);
    }
    refreshInterval = setInterval(() => {
        loadAlerts();
    }, 10000);
}

async function authorityApiRequest(url, options = {}) {
    const headers = {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey,
        ...options.headers,
    };

    try {
        const response = await fetch(url, {
            ...options,
            headers,
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Request failed');
        }

        return data;
    } catch (error) {
        console.error('API request error:', error);
        throw error;
    }
}

async function loadAlerts() {
    const container = document.getElementById('alerts-list');
    if (container) {
        container.innerHTML = '<div class="loading-placeholder">Loading alerts...</div>';
    }

    try {
        const result = await authorityApiRequest(API_ENDPOINTS.authorities.alerts);
        displayAlerts(result.alerts || []);
    } catch (error) {
        console.error('Load alerts error:', error);
        if (container) {
            container.innerHTML = `<p style="text-align: center; color: #e74c3c; padding: 2rem;">Error: ${error.message}</p>`;
        }
        
        if (error.message.includes('401') || error.message.includes('Invalid')) {
            alert('Invalid API key. Please check your credentials.');
            const loginPrompt = document.getElementById('login-prompt');
            const dashboardContent = document.getElementById('dashboard-content');
            if (loginPrompt) loginPrompt.classList.remove('hidden');
            if (dashboardContent) dashboardContent.classList.add('hidden');
            if (refreshInterval) {
                clearInterval(refreshInterval);
            }
        }
    }
}

function displayAlerts(alerts) {
    const container = document.getElementById('alerts-list');
    if (!container) return;

    if (alerts.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #666; padding: 2rem;">No active alerts at this time.</p>';
        return;
    }

    container.innerHTML = alerts.map(alert => {
        const date = new Date(alert.created_at);
        const statusClass = alert.status.toLowerCase();
        
        return `
            <div class="alert-card">
                <div class="alert-card-header">
                    <h3>${alert.alert_type} Alert</h3>
                    <span class="status-badge ${statusClass}">${alert.status}</span>
                </div>
                <div class="alert-card-body">
                    <p><strong>👤 From:</strong> ${alert.full_name || 'Unknown'}</p>
                    <p><strong>📱 Phone:</strong> ${alert.phone || 'N/A'}</p>
                    <p><strong>🕐 Time:</strong> ${date.toLocaleString()}</p>
                    ${alert.message ? `<p><strong> Message:</strong> ${alert.message}</p>` : ''}
                    ${alert.severity ? `<p><strong>⚠️ Severity:</strong> ${alert.severity}</p>` : ''}
                    ${alert.people_count ? `<p><strong> Injured:</strong> ${alert.people_count}</p>` : ''}
                    ${alert.blood_group ? `<p><strong>🩸 Blood Group:</strong> ${alert.blood_group}</p>` : ''}
                    ${alert.allergies ? `<p><strong>⚠️ Allergies:</strong> ${alert.allergies}</p>` : ''}
                    ${alert.city ? `<p><strong>📍 City:</strong> ${alert.city}</p>` : ''}
                    ${alert.latitude && alert.longitude ? `
                        <p><strong>📍 Location:</strong> ${alert.latitude.toFixed(6)}, ${alert.longitude.toFixed(6)}</p>
                        <a href="https://maps.google.com?q=${alert.latitude},${alert.longitude}" 
                           target="_blank" class="btn btn-secondary btn-sm" style="margin-top: 0.5rem;">View on Map</a>
                    ` : ''}
                    <a href="/track/${alert.id}" target="_blank" class="btn btn-primary btn-sm" style="margin-top: 0.5rem;">Live Tracking</a>
                </div>
                <div class="alert-card-actions">
                    ${alert.status === 'ACTIVE' ? `
                        <button class="btn btn-secondary btn-sm" onclick="acknowledgeAlert('${alert.id}')">
                            ✓ Acknowledge
                        </button>
                    ` : ''}
                    ${alert.status !== 'RESOLVED' ? `
                        <button class="btn btn-primary btn-sm" onclick="resolveAlert('${alert.id}')">
                            Resolve
                        </button>
                    ` : ''}
                </div>
            </div>
        `;
    }).join('');
}

async function acknowledgeAlert(alertId) {
    if (!confirm('Acknowledge this alert?')) return;

    try {
        const authorityId = 1; 

        await authorityApiRequest(API_ENDPOINTS.authorities.acknowledge(alertId), {
            method: 'POST',
            body: JSON.stringify({ authority_id: authorityId }),
        });

        alert('Alert acknowledged');
        loadAlerts();
    } catch (error) {
        alert('Failed to acknowledge alert: ' + error.message);
    }
}

async function resolveAlert(alertId) {
    if (!confirm('Mark this alert as resolved?')) return;

    try {
        const authorityId = 1; 

        await authorityApiRequest(API_ENDPOINTS.authorities.resolve(alertId), {
            method: 'POST',
            body: JSON.stringify({ authority_id: authorityId }),
        });

        alert('Alert resolved');
        loadAlerts();
    } catch (error) {
        alert('Failed to resolve alert: ' + error.message);
    }
}

window.acknowledgeAlert = acknowledgeAlert;
window.resolveAlert = resolveAlert;

