function isAuthenticated() {
    return localStorage.getItem(STORAGE_KEYS.token) !== null;
}

function getAuthToken() {
    return localStorage.getItem(STORAGE_KEYS.token);
}

function saveAuthData(token, user) {
    localStorage.setItem(STORAGE_KEYS.token, token);
    localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(user));
}

function clearAuthData() {
    localStorage.removeItem(STORAGE_KEYS.token);
    localStorage.removeItem(STORAGE_KEYS.user);
}

function getCurrentUser() {
    const userStr = localStorage.getItem(STORAGE_KEYS.user);
    return userStr ? JSON.parse(userStr) : null;
}

async function apiRequest(url, options = {}) {
    const token = getAuthToken();
    const headers = {
        'Content-Type': 'application/json',
        ...options.headers,
    };

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    try {
        const response = await fetch(url, {
            ...options,
            headers,
        });

        let data;
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
            data = await response.json();
        } else {
            const text = await response.text();
            throw new Error(`Server error: ${response.status} ${response.statusText}`);
        }

        if (!response.ok) {
            const errorMessage = data.error || data.message || `Request failed with status ${response.status}`;
            throw new Error(errorMessage);
        }

        return data;
    } catch (error) {
        console.error('API request error:', error);
        
        if (error.name === 'TypeError' && error.message.includes('fetch')) {
            throw new Error('Cannot connect to server. Please check if the backend is running on port 4000.');
        }
        
        if (error.message.includes('CORS') || error.message.includes('Failed to fetch')) {
            throw new Error('Connection failed. Please check if the server is running and CORS is configured correctly.');
        }
        
        throw error;
    }
}

function showError(elementId, message) {
    const errorEl = document.getElementById(elementId);
    if (errorEl) {
        errorEl.textContent = message;
        errorEl.classList.add('show');
        setTimeout(() => {
            errorEl.classList.remove('show');
        }, 5000);
    }
}

function setButtonLoading(button, loading) {
    if (button) {
        if (loading) {
            button.classList.add('loading');
            button.disabled = true;
        } else {
            button.classList.remove('loading');
            button.disabled = false;
        }
    }
}

async function handleRegister(event) {
    event.preventDefault();
    const form = event.target;
    const submitBtn = form.querySelector('button[type="submit"]');

    showError('register-error', '');

    setButtonLoading(submitBtn, true);

    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());

    data.location_consent = formData.has('location_consent');

    try {
        console.log('Registering user...', { endpoint: API_ENDPOINTS.auth.register });

        const result = await apiRequest(API_ENDPOINTS.auth.register, {
            method: 'POST',
            body: JSON.stringify(data),
        });

        console.log('Registration successful:', result);
        window.location.href = 'index.html';
    } catch (error) {
        console.error('Registration error:', error);
        const errorMessage = error.message || 'Registration failed. Please check your connection and try again.';
        showError('register-error', errorMessage);
        setButtonLoading(submitBtn, false);
    }
}

async function handleLogin(event) {
    event.preventDefault();
    const form = event.target;
    const submitBtn = form.querySelector('button[type="submit"]');
    
    showError('login-error', '');
    
    setButtonLoading(submitBtn, true);
    
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());

    try {
        console.log('Logging in...', { endpoint: API_ENDPOINTS.auth.login });
        
        const result = await apiRequest(API_ENDPOINTS.auth.login, {
            method: 'POST',
            body: JSON.stringify(data),
        });

        console.log('Login successful:', result);
        saveAuthData(result.token, result.user);
        window.location.href = 'dashboard.html';
    } catch (error) {
        console.error('Login error:', error);
        const errorMessage = error.message || 'Login failed. Please check your credentials and connection.';
        showError('login-error', errorMessage);
        setButtonLoading(submitBtn, false);
    }
}

function handleLogout() {
    if (confirm('Are you sure you want to logout?')) {
        clearAuthData();
        window.location.href = 'index.html';
    }
}

function initAuthPage() {
    const showLogin = document.getElementById('show-login');
    const showRegister = document.getElementById('show-register');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');

    if (showLogin) {
        showLogin.addEventListener('click', (e) => {
            e.preventDefault();
            loginForm.classList.add('active');
            registerForm.classList.remove('active');
        });
    }

    if (showRegister) {
        showRegister.addEventListener('click', (e) => {
            e.preventDefault();
            registerForm.classList.add('active');
            loginForm.classList.remove('active');
        });
    }

    const loginFormEl = document.getElementById('loginForm');
    const registerFormEl = document.getElementById('registerForm');

    if (loginFormEl) {
        loginFormEl.addEventListener('submit', handleLogin);
    }

    if (registerFormEl) {
        registerFormEl.addEventListener('submit', handleRegister);
    }
}

function initDashboardPage() {
    if (!isAuthenticated()) {
        window.location.href = 'index.html';
        return;
    }

    const user = getCurrentUser();
    const userNameEl = document.getElementById('user-name');
    if (userNameEl && user) {
        userNameEl.textContent = user.full_name || 'User';
    }

    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const currentPage = window.location.pathname.split('/').pop();

    if (currentPage === 'index.html' || currentPage === '') {
        initAuthPage();
    } else if (currentPage === 'login.html') {
        initLoginPage();
    } else if (currentPage === 'dashboard.html') {
        initDashboardPage();
    }
});

function initLoginPage() {
    if (isAuthenticated()) {
        window.location.href = 'dashboard.html';
        return;
    }

    const loginFormEl = document.getElementById('loginForm');
    if (loginFormEl) {
        loginFormEl.addEventListener('submit', handleLogin);
    }
}

