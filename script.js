// Modern AyurConnect JavaScript - Clean and Efficient

// DOM Elements
const elements = {
    themeToggle: document.getElementById('themeToggle'),
    hamburger: document.querySelector('.hamburger'),
    navMenu: document.querySelector('.nav-menu'),
    navLinks: document.querySelectorAll('.nav-link'),
    watchDemoBtn: document.getElementById('watchDemo'),
    demoModal: document.getElementById('demoModal'),
    modalClose: document.querySelector('.modal-close'),
    tabBtns: document.querySelectorAll('.tab-btn'),
    tabContents: document.querySelectorAll('.tab-content'),
    contactForm: document.getElementById('contactForm')
};

// Theme Management
class ThemeManager {
    constructor() {
        this.currentTheme = localStorage.getItem('theme') || 'light';
        this.init();
    }

    init() {
        this.applyTheme(this.currentTheme);
        if (elements.themeToggle) {
            elements.themeToggle.addEventListener('click', () => this.toggleTheme());
        }
    }

    applyTheme(theme) {
        document.body.classList.toggle('dark-mode', theme === 'dark');
        if (elements.themeToggle) {
            elements.themeToggle.innerHTML = theme === 'dark' 
                ? '<i class="fas fa-sun"></i>' 
                : '<i class="fas fa-moon"></i>';
        }
    }

    toggleTheme() {
        this.currentTheme = this.currentTheme === 'light' ? 'dark' : 'light';
        this.applyTheme(this.currentTheme);
        localStorage.setItem('theme', this.currentTheme);
    }
}

// Navigation Management
class NavigationManager {
    constructor() {
        this.init();
    }

    init() {
        this.setupMobileMenu();
        this.setupSmoothScrolling();
        this.setupActiveNavHighlight();
    }

    setupMobileMenu() {
        if (elements.hamburger && elements.navMenu) {
            elements.hamburger.addEventListener('click', () => {
                elements.hamburger.classList.toggle('active');
                elements.navMenu.classList.toggle('active');
            });

            // Close mobile menu when clicking on links
            elements.navLinks.forEach(link => {
                link.addEventListener('click', () => {
                    elements.hamburger.classList.remove('active');
                    elements.navMenu.classList.remove('active');
                });
            });
        }
    }

    setupSmoothScrolling() {
        document.querySelectorAll('a[href^="#"]').forEach(anchor => {
            anchor.addEventListener('click', (e) => {
                e.preventDefault();
                const targetId = anchor.getAttribute('href');
                
                if (targetId === '#' || targetId.length === 1) return;
                
                const targetElement = document.querySelector(targetId);
                if (targetElement) {
                    const offsetTop = targetElement.offsetTop - 80;
                    window.scrollTo({
                        top: offsetTop,
                        behavior: 'smooth'
                    });
                }
            });
        });
    }

    setupActiveNavHighlight() {
        const sections = document.querySelectorAll('section[id]');
        
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const id = entry.target.getAttribute('id');
                    this.updateActiveNavLink(id);
                }
            });
        }, {
            threshold: 0.3,
            rootMargin: '-80px 0px -60% 0px'
        });

        sections.forEach(section => observer.observe(section));
    }

    updateActiveNavLink(activeId) {
        elements.navLinks.forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('href') === `#${activeId}`) {
                link.classList.add('active');
            }
        });
    }
}

// Modal Management
class ModalManager {
    constructor() {
        this.init();
    }

    init() {
        if (elements.watchDemoBtn && elements.demoModal) {
            elements.watchDemoBtn.addEventListener('click', () => this.openModal());
        }

        if (elements.modalClose) {
            elements.modalClose.addEventListener('click', () => this.closeModal());
        }

        // Close modal when clicking outside
        if (elements.demoModal) {
            elements.demoModal.addEventListener('click', (e) => {
                if (e.target === elements.demoModal) {
                    this.closeModal();
                }
            });
        }

        // Close modal with Escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closeModal();
            }
        });
    }

    openModal() {
        if (elements.demoModal) {
            elements.demoModal.classList.add('active');
            document.body.style.overflow = 'hidden';
        }
    }

    closeModal() {
        if (elements.demoModal) {
            elements.demoModal.classList.remove('active');
            document.body.style.overflow = '';
        }
    }
}

// Tab Management
class TabManager {
    constructor() {
        this.init();
    }

    init() {
        if (elements.tabBtns.length > 0) {
            elements.tabBtns.forEach(btn => {
                btn.addEventListener('click', () => this.switchTab(btn));
            });
        }
    }

    switchTab(activeBtn) {
        const targetTab = activeBtn.getAttribute('data-tab');

        // Remove active class from all buttons and contents
        elements.tabBtns.forEach(btn => btn.classList.remove('active'));
        elements.tabContents.forEach(content => content.classList.remove('active'));

        // Add active class to clicked button and corresponding content
        activeBtn.classList.add('active');
        const targetContent = document.getElementById(targetTab);
        if (targetContent) {
            targetContent.classList.add('active');
        }
    }
}

// Form Management
class FormManager {
    constructor() {
        this.init();
    }

    init() {
        if (elements.contactForm) {
            elements.contactForm.addEventListener('submit', (e) => this.handleContactForm(e));
        }
    }

    handleContactForm(e) {
        e.preventDefault();
        
        const formData = new FormData(elements.contactForm);
        const data = {
            name: formData.get('name'),
            email: formData.get('email'),
            practice: formData.get('practice'),
            message: formData.get('message')
        };

        // Basic validation
        if (!this.validateContactForm(data)) return;

        // Show loading state
        const submitBtn = elements.contactForm.querySelector('button[type="submit"]');
        const originalText = submitBtn.textContent;
        submitBtn.textContent = 'Sending...';
        submitBtn.disabled = true;

        // Simulate API call
        setTimeout(() => {
            this.showNotification('Message sent successfully! We\'ll get back to you soon.', 'success');
            elements.contactForm.reset();
            submitBtn.textContent = originalText;
            submitBtn.disabled = false;
        }, 2000);
    }

    validateContactForm(data) {
        const errors = [];

        if (!data.name || data.name.trim().length < 2) {
            errors.push('Please enter your full name');
        }

        if (!data.email || !this.isValidEmail(data.email)) {
            errors.push('Please enter a valid email address');
        }

        if (!data.message || data.message.trim().length < 10) {
            errors.push('Please enter a message (at least 10 characters)');
        }

        if (errors.length > 0) {
            this.showNotification(errors.join('\n'), 'error');
            return false;
        }

        return true;
    }

    isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    showNotification(message, type = 'info') {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `
            <div class="notification-content">
                <span class="notification-message">${message}</span>
                <button class="notification-close">&times;</button>
            </div>
        `;

        // Add styles
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${type === 'error' ? '#ef4444' : type === 'success' ? '#10b981' : '#3b82f6'};
            color: white;
            padding: 16px 20px;
            border-radius: 8px;
            box-shadow: 0 10px 25px rgba(0,0,0,0.2);
            z-index: 1001;
            max-width: 400px;
            animation: slideIn 0.3s ease;
        `;

        // Add to DOM
        document.body.appendChild(notification);

        // Auto remove after 5 seconds
        setTimeout(() => this.removeNotification(notification), 5000);

        // Close button functionality
        const closeBtn = notification.querySelector('.notification-close');
        closeBtn.addEventListener('click', () => this.removeNotification(notification));
    }

    removeNotification(notification) {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 300);
    }
}

// Animation Management
class AnimationManager {
    constructor() {
        this.init();
    }

    init() {
        this.setupScrollAnimations();
        this.setupCounterAnimations();
        this.addAnimationStyles();
    }

    setupScrollAnimations() {
        const observerOptions = {
            threshold: 0.1,
            rootMargin: '0px 0px -50px 0px'
        };

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('animate-in');
                }
            });
        }, observerOptions);

        // Observe elements that should animate on scroll
        document.querySelectorAll('.feature-card, .pricing-card, .demo-stat-card').forEach(el => {
            observer.observe(el);
        });
    }

    setupCounterAnimations() {
        const counters = document.querySelectorAll('.stat .number, .stat-value');
        
        const counterObserver = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    this.animateCounter(entry.target);
                    counterObserver.unobserve(entry.target);
                }
            });
        }, { threshold: 0.5 });

        counters.forEach(counter => counterObserver.observe(counter));
    }

    animateCounter(element) {
        const text = element.textContent;
        const number = parseInt(text.replace(/[^\d]/g, ''));
        
        if (isNaN(number)) return;

        const duration = 2000;
        const steps = 60;
        const increment = number / steps;
        let current = 0;
        let step = 0;

        const timer = setInterval(() => {
            current += increment;
            step++;
            
            element.textContent = text.replace(number, Math.floor(current).toLocaleString());
            
            if (step >= steps) {
                element.textContent = text.replace(number, number.toLocaleString());
                clearInterval(timer);
            }
        }, duration / steps);
    }

    addAnimationStyles() {
        const animationCSS = `
            <style>
                .animate-in {
                    animation: fadeInUp 0.6s ease forwards;
                }
                
                @keyframes fadeInUp {
                    from {
                        opacity: 0;
                        transform: translateY(30px);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0);
                    }
                }
                
                @keyframes slideIn {
                    from {
                        opacity: 0;
                        transform: translateX(100%);
                    }
                    to {
                        opacity: 1;
                        transform: translateX(0);
                    }
                }
                
                @keyframes slideOut {
                    from {
                        opacity: 1;
                        transform: translateX(0);
                    }
                    to {
                        opacity: 0;
                        transform: translateX(100%);
                    }
                }
                
                .feature-card,
                .pricing-card,
                .demo-stat-card {
                    opacity: 0;
                    transform: translateY(30px);
                    transition: all 0.6s ease;
                }
                
                .notification-content {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                }
                
                .notification-close {
                    background: none;
                    border: none;
                    color: white;
                    font-size: 18px;
                    cursor: pointer;
                    padding: 0;
                    width: 20px;
                    height: 20px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                
                .notification-message {
                    white-space: pre-line;
                }
            </style>
        `;
        
        document.head.insertAdjacentHTML('beforeend', animationCSS);
    }
}

// Utility Functions
class Utils {
    static debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    static throttle(func, limit) {
        let inThrottle;
        return function() {
            const args = arguments;
            const context = this;
            if (!inThrottle) {
                func.apply(context, args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, limit);
            }
        }
    }

    static isMobile() {
        return window.innerWidth <= 768;
    }

    static isTablet() {
        return window.innerWidth > 768 && window.innerWidth <= 1024;
    }

    static isDesktop() {
        return window.innerWidth > 1024;
    }
}

// Main Application Class
class AyurConnectApp {
    constructor() {
        this.components = {};
        this.init();
    }

    init() {
        // Wait for DOM to be fully loaded
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.initializeComponents());
        } else {
            this.initializeComponents();
        }
    }

    initializeComponents() {
        try {
            // Initialize all components
            this.components.theme = new ThemeManager();
            this.components.navigation = new NavigationManager();
            this.components.modal = new ModalManager();
            this.components.tabs = new TabManager();
            this.components.forms = new FormManager();
            this.components.animations = new AnimationManager();

            // Setup global event listeners
            this.setupGlobalEvents();

            // Add loading animation
            this.removeLoader();

            console.log('🌿 AyurConnect initialized successfully');
        } catch (error) {
            console.error('Error initializing AyurConnect:', error);
        }
    }

    setupGlobalEvents() {
        // Handle window resize
        window.addEventListener('resize', Utils.debounce(() => {
            this.handleResize();
        }, 250));

        // Handle scroll events
        window.addEventListener('scroll', Utils.throttle(() => {
            this.handleScroll();
        }, 16));

        // Handle page visibility changes
        document.addEventListener('visibilitychange', () => {
            this.handleVisibilityChange();
        });
    }

    handleResize() {
        // Close mobile menu on resize to desktop
        if (Utils.isDesktop() && elements.navMenu) {
            elements.navMenu.classList.remove('active');
            if (elements.hamburger) {
                elements.hamburger.classList.remove('active');
            }
        }
    }

    handleScroll() {
        // Add scroll-based effects here if needed
        const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
        
        // Update navbar background opacity based on scroll
        const navbar = document.querySelector('.navbar');
        if (navbar) {
            const opacity = Math.min(scrollTop / 100, 0.95);
            navbar.style.backgroundColor = `rgba(${
                document.body.classList.contains('dark-mode') ? '17, 24, 39' : '255, 255, 255'
            }, ${opacity})`;
        }
    }

    handleVisibilityChange() {
        if (document.hidden) {
            // Page is hidden - pause animations, etc.
            document.title = '👋 Come back to AyurConnect';
        } else {
            // Page is visible - resume animations
            document.title = 'AyurConnect - Ayurvedic Practice Management';
        }
    }

    removeLoader() {
        const loader = document.querySelector('.page-loader');
        if (loader) {
            loader.style.opacity = '0';
            setTimeout(() => loader.remove(), 300);
        }
    }
}

// Initialize the application
new AyurConnectApp();

// Export for potential external use
window.AyurConnect = {
    Utils,
    ThemeManager,
    NavigationManager,
    ModalManager,
    TabManager,
    FormManager,
    AnimationManager
};