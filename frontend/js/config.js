const API_BASE_URL = window.location.origin + '/api';
const TRACKING_BASE_URL = window.location.origin;

const API_ENDPOINTS = {
    auth: {
        register: `${API_BASE_URL}/auth/register`,
        login: `${API_BASE_URL}/auth/login`,
        profile: `${API_BASE_URL}/auth/profile`,
    },
    contacts: {
        list: `${API_BASE_URL}/contacts`,
        create: `${API_BASE_URL}/contacts`,
        update: (id) => `${API_BASE_URL}/contacts/${id}`,
        delete: (id) => `${API_BASE_URL}/contacts/${id}`,
    },
    alerts: {
        create: `${API_BASE_URL}/alerts`,
        my: `${API_BASE_URL}/alerts/my`,
        get: (id) => `${API_BASE_URL}/alerts/${id}`,
        location: (id) => `${API_BASE_URL}/alerts/${id}/location`,
        cancel: (id) => `${API_BASE_URL}/alerts/${id}/cancel`,
        locations: (id) => `${API_BASE_URL}/alerts/${id}/locations`,
    },
    authorities: {
        nearby: `${API_BASE_URL}/authorities/nearby`,
        alerts: `${API_BASE_URL}/authorities/alerts`,
        acknowledge: (alertId) => `${API_BASE_URL}/authorities/alerts/${alertId}/acknowledge`,
        resolve: (alertId) => `${API_BASE_URL}/authorities/alerts/${alertId}/resolve`,
    },
};

const STORAGE_KEYS = {
    token: 'surakshyasathi_token',
    user: 'surakshyasathi_user',
};

const ALERT_CONFIG = {
    holdDuration: 2000,
    cancelWindow: 3000, 
    locationUpdateInterval: 5000, 
    locationUpdateIntervalSlow: 15000, 
    fastUpdateDuration: 30000, 
};

const TRACKING_CONFIG = {
    pollInterval: parseInt(localStorage.getItem('tracking_poll_interval')) || 3000, 
};

