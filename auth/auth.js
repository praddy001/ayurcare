// Enhanced Authentication JavaScript for AyurConnect
import { firebaseAuth } from './firebase-config.js';

class AuthManager {
    constructor() {
        this.currentForm = this.detectFormType();
        this.passwordStrength = 0;
        this.firebaseAuth = firebaseAuth;
        this.rateLimiter = new RateLimiter();
        this.init();
    }

    detectFormType() {
        if (document.getElementById('loginForm')) return 'login';
        if (document.getElementById('signupForm')) return 'signup';
        if (document.getElementById('forgotForm')) return 'forgot';
        return null;
    }

    init() {
        if (!this.currentForm) return;

        this.setupFormHandlers();
        this.setupPasswordToggles();
        this.setupSocialAuth();
        this.setupThemeToggle();
        
        if (this.currentForm === 'signup') {
            this.setupPasswordStrength();
            this.setupPasswordMatch();
        }

        // Check if user is already signed in
        this.checkAuthState();
        this.setupAccessibility();
    }

    checkAuthState() {
        const user = this.firebaseAuth.getCurrentUser();
        if (user && (this.currentForm === 'login' || this.currentForm === 'signup')) {
            // User is already signed in, redirect to dashboard
            window.location.href = 'dashboard.html';
        }
    }

    setupThemeToggle() {
        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) {
            const currentTheme = localStorage.getItem('theme') || 'light';
            document.body.classList.toggle('dark-mode', currentTheme === 'dark');
            
            themeToggle.addEventListener('click', () => {
                document.body.classList.toggle('dark-mode');
                const newTheme = document.body.classList.contains('dark-mode') ? 'dark' : 'light';
                localStorage.setItem('theme', newTheme);
                
                const icon = themeToggle.querySelector('i');
                icon.classList.toggle('fa-moon');
                icon.classList.toggle('fa-sun');
            });
        }
    }

    setupFormHandlers() {
        const form = document.getElementById(`${this.currentForm}Form`);
        if (form) {
            // Real-time validation
            form.querySelectorAll('input, select').forEach(input => {
                input.addEventListener('blur', () => this.validateField(input));
                input.addEventListener('input', () => {
                    if (input.classList.contains('error')) {
                        this.validateField(input);
                    }
                });
            });

            form.addEventListener('submit', (e) => this.handleFormSubmit(e));
        }
    }

    setupPasswordToggles() {
        const toggles = document.querySelectorAll('.password-toggle');
        toggles.forEach(toggle => {
            toggle.addEventListener('click', (e) => {
                e.preventDefault();
                const wrapper = toggle.closest('.input-wrapper');
                const input = wrapper.querySelector('input');
                const icon = toggle.querySelector('i');
                
                if (input.type === 'password') {
                    input.type = 'text';
                    icon.classList.replace('fa-eye', 'fa-eye-slash');
                    toggle.setAttribute('aria-label', 'Hide password');
                } else {
                    input.type = 'password';
                    icon.classList.replace('fa-eye-slash', 'fa-eye');
                    toggle.setAttribute('aria-label', 'Show password');
                }
            });
        });
    }

    setupPasswordStrength() {
        const passwordInput = document.getElementById('password');
        if (passwordInput) {
            passwordInput.addEventListener('input', (e) => {
                this.updatePasswordStrength(e.target.value);
            });
        }
    }

    setupPasswordMatch() {
        const passwordInput = document.getElementById('password');
        const confirmInput = document.getElementById('confirmPassword');
        
        if (passwordInput && confirmInput) {
            confirmInput.addEventListener('input', () => {
                if (confirmInput.value.length > 0) {
                    this.validatePasswordMatch(passwordInput.value, confirmInput.value);
                }
            });
        }
    }

    validatePasswordMatch(password, confirm) {
        const confirmInput = document.getElementById('confirmPassword');
        const errorElement = confirmInput.closest('.form-group').querySelector('.input-error');
        
        if (password !== confirm) {
            confirmInput.classList.add('error');
            errorElement.textContent = 'Passwords do not match';
            errorElement.style.display = 'block';
            return false;
        } else {
            confirmInput.classList.remove('error');
            errorElement.textContent = '';
            errorElement.style.display = 'none';
            return true;
        }
    }

    updatePasswordStrength(password) {
        const strengthBar = document.querySelector('.strength-fill');
        const strengthText = document.querySelector('.strength-text');
        
        if (!strengthBar || !strengthText) return;

        this.passwordStrength = this.calculatePasswordStrength(password);
        
        const strengthLevels = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong'];
        const strengthColors = ['#ef4444', '#f97316', '#f59e0b', '#10b981', '#059669'];
        
        const level = Math.min(Math.floor(this.passwordStrength / 20), 4);
        
        strengthBar.style.width = `${this.passwordStrength}%`;
        strengthBar.style.backgroundColor = strengthColors[level];
        strengthText.textContent = password.length > 0 ? strengthLevels[level] : 'Password strength';
        strengthText.style.color = password.length > 0 ? strengthColors[level] : '';
    }

    calculatePasswordStrength(password) {
        let score = 0;
        
        if (password.length === 0) return 0;
        if (password.length >= 8) score += 20;
        if (password.length >= 12) score += 10;
        if (password.length >= 16) score += 10;
        if (/[a-z]/.test(password)) score += 15;
        if (/[A-Z]/.test(password)) score += 15;
        if (/[0-9]/.test(password)) score += 15;
        if (/[^A-Za-z0-9]/.test(password)) score += 15;
        
        return Math.min(score, 100);
    }

    setupSocialAuth() {
        const socialBtns = document.querySelectorAll('.btn-social');
        socialBtns.forEach(btn => {
            btn.addEventListener('click', async (e) => {
                e.preventDefault();
                const provider = btn.getAttribute('data-provider');
                await this.handleSocialAuth(provider);
            });
        });
    }

    async handleSocialAuth(provider) {
        if (!this.rateLimiter.canAttempt('social_auth')) {
            this.showNotification('Too many attempts. Please wait before trying again.', 'warning');
            return;
        }

        try {
            this.setSocialButtonLoading(provider, true);
            
            if (provider === 'google') {
                const result = await this.firebaseAuth.signInWithGoogle();
                if (result.success) {
                    this.handleAuthSuccess('Welcome! Redirecting to dashboard...');
                }
            } else {
                this.showNotification(`${provider} authentication coming soon`, 'info');
            }
        } catch (error) {
            this.handleAuthError(error);
        } finally {
            this.setSocialButtonLoading(provider, false);
        }
    }

    setSocialButtonLoading(provider, loading) {
        const btn = document.querySelector(`[data-provider="${provider}"]`);
        if (btn) {
            btn.disabled = loading;
            if (loading) {
                btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i><span>Connecting...</span>';
            } else {
                const icons = { google: 'fab fa-google' };
                btn.innerHTML = `<i class="${icons[provider] || 'fab fa-' + provider}"></i><span>${provider.charAt(0).toUpperCase() + provider.slice(1)}</span>`;
            }
        }
    }

    async handleFormSubmit(e) {
        e.preventDefault();
        
        if (!this.rateLimiter.canAttempt(this.currentForm)) {
            this.showNotification('Too many attempts. Please wait before trying again.', 'warning');
            return;
        }
        
        const form = e.target;
        const formData = new FormData(form);
        const data = this.extractFormData(formData);
        
        // Clear previous errors
        this.clearErrors();
        
        // Validate form
        const validation = this.validateForm(data);
        if (!validation.isValid) {
            this.displayErrors(validation.errors);
            return;
        }

        // Show loading state
        this.setLoadingState(true);

        try {
            if (this.currentForm === 'login') {
                await this.handleLogin(data);
            } else if (this.currentForm === 'signup') {
                await this.handleSignup(data);
            } else if (this.currentForm === 'forgot') {
                await this.handleForgotPassword(data);
            }
        } catch (error) {
            this.handleAuthError(error);
        } finally {
            this.setLoadingState(false);
        }
    }

    async handleLogin(data) {
        const result = await this.firebaseAuth.signIn(data.email, data.password, data.remember);
        if (result.success) {
            this.rateLimiter.reset('login');
            this.handleAuthSuccess('Welcome back! Redirecting to dashboard...');
        }
    }

    async handleSignup(data) {
        const userData = {
            firstName: data.firstName,
            lastName: data.lastName,
            email: data.email,
            practiceName: data.practiceName,
            specialization: data.specialization,
            marketing: data.marketing || false
        };

        const result = await this.firebaseAuth.signUp(data.email, data.password, userData);
        if (result.success) {
            this.rateLimiter.reset('signup');
            this.handleAuthSuccess('Account created successfully! Please check your email to verify your account.');
        }
    }

    async handleForgotPassword(data) {
        const result = await this.firebaseAuth.resetPassword(data.email);
        if (result.success) {
            this.rateLimiter.reset('forgot');
            this.handleAuthSuccess('Password reset email sent! Check your inbox.');
        }
    }

    extractFormData(formData) {
        const data = {};
        for (let [key, value] of formData.entries()) {
            if (key === 'remember' || key === 'terms' || key === 'marketing') {
                data[key] = value === 'on';
            } else {
                data[key] = value;
            }
        }
        return data;
    }

    validateForm(data) {
        if (this.currentForm === 'login') {
            return this.validateLoginForm(data);
        } else if (this.currentForm === 'signup') {
            return this.validateSignupForm(data);
        } else if (this.currentForm === 'forgot') {
            return this.validateForgotForm(data);
        }
        
        return { isValid: true, errors: {} };
    }

    validateLoginForm(data) {
        const errors = {};
        
        if (!data.email || !this.isValidEmail(data.email)) {
            errors.email = 'Please enter a valid email address';
        }
        
        if (!data.password || data.password.length < 1) {
            errors.password = 'Please enter your password';
        }
        
        return { isValid: Object.keys(errors).length === 0, errors };
    }

    validateSignupForm(data) {
        const errors = {};
        
        if (!data.firstName || data.firstName.trim().length < 2) {
            errors.firstName = 'First name must be at least 2 characters';
        }
        
        if (!data.lastName || data.lastName.trim().length < 2) {
            errors.lastName = 'Last name must be at least 2 characters';
        }
        
        if (!data.email || !this.isValidEmail(data.email)) {
            errors.email = 'Please enter a valid email address';
        }
        
        if (!data.practiceName || data.practiceName.trim().length < 2) {
            errors.practiceName = 'Practice name is required';
        }
        
        if (!data.specialization) {
            errors.specialization = 'Please select your specialization';
        }
        
        if (!data.password || data.password.length < 8) {
            errors.password = 'Password must be at least 8 characters long';
        }
        
        if (this.passwordStrength < 40) {
            errors.password = 'Please choose a stronger password';
        }
        
        if (!data.confirmPassword || data.password !== data.confirmPassword) {
            errors.confirmPassword = 'Passwords do not match';
        }
        
        if (!data.terms) {
            errors.terms = 'You must agree to the Terms of Service and Privacy Policy';
        }
        
        return { isValid: Object.keys(errors).length === 0, errors };
    }

    validateForgotForm(data) {
        const errors = {};
        
        if (!data.email || !this.isValidEmail(data.email)) {
            errors.email = 'Please enter a valid email address';
        }
        
        return { isValid: Object.keys(errors).length === 0, errors };
    }

    validateField(input) {
        const value = input.value.trim();
        const name = input.name;
        const formGroup = input.closest('.form-group');
        const errorElement = formGroup.querySelector('.input-error');
        
        let errorMessage = '';
        
        if (input.required && !value) {
            errorMessage = 'This field is required';
        } else if (name === 'email' && value && !this.isValidEmail(value)) {
            errorMessage = 'Please enter a valid email address';
        } else if (name === 'password' && value && value.length < 8) {
            errorMessage = 'Password must be at least 8 characters';
        } else if (name === 'confirmPassword' && value) {
            const password = document.getElementById('password')?.value;
            if (password !== value) {
                errorMessage = 'Passwords do not match';
            }
        }
        
        if (errorMessage) {
            input.classList.add('error');
            errorElement.textContent = errorMessage;
            errorElement.style.display = 'block';
            return false;
        } else {
            input.classList.remove('error');
            errorElement.textContent = '';
            errorElement.style.display = 'none';
            return true;
        }
    }

    isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    clearErrors() {
        const errorElements = document.querySelectorAll('.input-error, .form-error');
        errorElements.forEach(el => {
            el.textContent = '';
            el.style.display = 'none';
        });
        
        const inputs = document.querySelectorAll('.form-group input, .form-group select');
        inputs.forEach(input => input.classList.remove('error'));
    }

    displayErrors(errors) {
        Object.keys(errors).forEach(field => {
            if (field === 'terms') {
                this.showFormError(errors[field]);
                return;
            }
            
            const input = document.querySelector(`[name="${field}"]`);
            if (input) {
                input.classList.add('error');
                const formGroup = input.closest('.form-group');
                if (formGroup) {
                    const errorElement = formGroup.querySelector('.input-error');
                    if (errorElement) {
                        errorElement.textContent = errors[field];
                        errorElement.style.display = 'block';
                    }
                }
            }
        });
    }

    showFormError(message) {
        const formError = document.getElementById('form-error');
        if (formError) {
            formError.textContent = message;
            formError.style.display = 'block';
            setTimeout(() => {
                formError.style.display = 'none';
            }, 5000);
        }
    }

    setLoadingState(loading) {
        const submitBtn = document.querySelector('button[type="submit"]');
        const socialBtns = document.querySelectorAll('.btn-social');
        
        if (submitBtn) {
            const textSpan = submitBtn.querySelector('.btn-text');
            const loadingSpan = submitBtn.querySelector('.btn-loading');
            
            submitBtn.disabled = loading;
            
            if (loading) {
                if (textSpan) textSpan.style.display = 'none';
                if (loadingSpan) loadingSpan.style.display = 'inline-flex';
            } else {
                if (textSpan) textSpan.style.display = 'inline';
                if (loadingSpan) loadingSpan.style.display = 'none';
            }
        }

        socialBtns.forEach(btn => {
            btn.disabled = loading;
            btn.style.opacity = loading ? '0.6' : '1';
        });
    }

    handleAuthSuccess(message) {
        this.showNotification(message, 'success');
        
        const user = this.firebaseAuth.getCurrentUser();
        if (user) {
            sessionStorage.setItem('ayurconnect_user_info', JSON.stringify({
                uid: user.uid,
                email: user.email,
                displayName: user.displayName,
                lastLogin: new Date().toISOString()
            }));
        }
        
        setTimeout(() => {
            if (this.currentForm === 'forgot') {
                window.location.href = 'login.html';
            } else {
                window.location.href = 'dashboard.html';
            }
        }, 2000);
    }

    handleAuthError(error) {
        console.error('Auth error:', error);
        const message = error.message || 'An error occurred during authentication.';
        this.showNotification(message, 'error');
    }

    showNotification(message, type = 'info') {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.setAttribute('role', 'alert');
        notification.setAttribute('aria-live', 'polite');
        
        const icons = {
            error: 'fa-exclamation-circle',
            success: 'fa-check-circle',
            info: 'fa-info-circle',
            warning: 'fa-exclamation-triangle'
        };
        
        notification.innerHTML = `
            <div class="notification-content">
                <i class="fas ${icons[type] || 'fa-info-circle'}"></i>
                <span class="notification-message">${message}</span>
                <button class="notification-close" aria-label="Close notification">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `;

        document.body.appendChild(notification);

        const closeBtn = notification.querySelector('.notification-close');
        closeBtn.addEventListener('click', () => this.removeNotification(notification));

        setTimeout(() => this.removeNotification(notification), 5000);
    }

    removeNotification(notification) {
        if (notification && notification.parentNode) {
            notification.style.opacity = '0';
            notification.style.transform = 'translateX(100%)';
            setTimeout(() => {
                if (notification.parentNode) {
                    notification.parentNode.removeChild(notification);
                }
            }, 300);
        }
    }

    setupAccessibility() {
        // Announce form errors to screen readers
        const form = document.getElementById(`${this.currentForm}Form`);
        if (form) {
            form.setAttribute('aria-label', `${this.currentForm} form`);
            
            // Add ARIA labels to inputs without labels
            form.querySelectorAll('input, select').forEach(input => {
                if (!input.getAttribute('aria-label') && !input.getAttribute('aria-labelledby')) {
                    const label = input.closest('.form-group')?.querySelector('label');
                    if (label) {
                        const labelText = label.textContent.trim();
                        input.setAttribute('aria-label', labelText);
                    }
                }
            });
        }
    }
}

// =========================
// Theme Toggle
// =========================
const themeToggle = document.getElementById("themeToggle");
const body = document.body;

// Load saved theme from localStorage
if (localStorage.getItem("theme") === "dark") {
  body.classList.add("dark");
  themeToggle.innerHTML = '<i class="fas fa-sun"></i>';
}

themeToggle.addEventListener("click", () => {
  body.classList.toggle("dark");

  if (body.classList.contains("dark")) {
    themeToggle.innerHTML = '<i class="fas fa-sun"></i>';
    localStorage.setItem("theme", "dark");
  } else {
    themeToggle.innerHTML = '<i class="fas fa-moon"></i>';
    localStorage.setItem("theme", "light");
  }
});

// =========================
// Password Visibility Toggle
// =========================
const passwordField = document.getElementById("password");
const togglePassword = document.querySelector(".password-toggle i");

document.querySelector(".password-toggle").addEventListener("click", () => {
  if (passwordField.type === "password") {
    passwordField.type = "text";
    togglePassword.classList.remove("fa-eye");
    togglePassword.classList.add("fa-eye-slash");
  } else {
    passwordField.type = "password";
    togglePassword.classList.remove("fa-eye-slash");
    togglePassword.classList.add("fa-eye");
  }
});


// Simple rate limiter to prevent abuse
class RateLimiter {
    constructor() {
        this.attempts = {};
        this.limits = {
            login: { max: 5, window: 15 * 60 * 1000 }, // 5 attempts per 15 minutes
            signup: { max: 3, window: 60 * 60 * 1000 }, // 3 attempts per hour
            forgot: { max: 3, window: 60 * 60 * 1000 }, // 3 attempts per hour
            social_auth: { max: 5, window: 15 * 60 * 1000 }
        };
    }

    canAttempt(action) {
        const now = Date.now();
        const limit = this.limits[action];
        
        if (!limit) return true;
        
        if (!this.attempts[action]) {
            this.attempts[action] = [];
        }
        
        // Remove old attempts outside the time window
        this.attempts[action] = this.attempts[action].filter(
            timestamp => now - timestamp < limit.window
        );
        
        if (this.attempts[action].length >= limit.max) {
            return false;
        }
        
        this.attempts[action].push(now);
        return true;
    }

    reset(action) {
        this.attempts[action] = [];
    }
}

// Initialize auth manager when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => new AuthManager());
} else {
    new AuthManager();
}