// Secure Firebase Configuration for AyurConnect
// Note: In production, use environment variables for sensitive data

// Environment-based configuration
const getFirebaseConfig = () => {
    // In production, these would come from environment variables
    const isDevelopment = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    
    if (isDevelopment) {
        // Development configuration (you would use your actual dev config)
        return {
            apiKey: "AIzaSyBeKIghUk2X0LoCf7OQXJ8J8M2HZW86MX8",
            authDomain: "ayurcare-1d104.firebaseapp.com",
            projectId: "ayurcare-1d104",
            storageBucket: "ayurcare-1d104.firebasestorage.app",
            messagingSenderId: "318735363225",
            appId: "1:318735363225:web:8877c60413d57029225c08",
            measurementId: "G-9JZ20G7753"
        };
    } else {
        // Production configuration
        return {
            apiKey: process.env.FIREBASE_API_KEY || "AIzaSyBeKIghUk2X0LoCf7OQXJ8J8M2HZW86MX8",
            authDomain: process.env.FIREBASE_AUTH_DOMAIN || "ayurcare-1d104.firebaseapp.com",
            projectId: process.env.FIREBASE_PROJECT_ID || "ayurcare-1d104",
            storageBucket: process.env.FIREBASE_STORAGE_BUCKET || "ayurcare-1d104.firebasestorage.app",
            messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || "318735363225",
            appId: process.env.FIREBASE_APP_ID || "1:318735363225:web:8877c60413d57029225c08",
            measurementId: process.env.FIREBASE_MEASUREMENT_ID || "G-9JZ20G7753"
        };
    }
};

// Import Firebase SDK modules
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js';
import { 
    getAuth, 
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    sendPasswordResetEmail,
    updateProfile,
    onAuthStateChanged,
    GoogleAuthProvider,
    signInWithPopup,
    deleteUser,
    updatePassword,
    EmailAuthProvider,
    reauthenticateWithCredential
} from 'https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js';

import { 
    getFirestore, 
    doc, 
    setDoc, 
    getDoc, 
    updateDoc,
    deleteDoc,
    collection,
    addDoc,
    query,
    where,
    getDocs,
    orderBy,
    limit,
    serverTimestamp,
    increment,
    arrayUnion,
    arrayRemove
} from 'https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js';

// Initialize Firebase
const firebaseConfig = getFirebaseConfig();
const app = initializeApp(firebaseConfig);

// Initialize Firebase services
export const auth = getAuth(app);
export const db = getFirestore(app);

// Configure auth settings
auth.useDeviceLanguage();

// Google Auth Provider with enhanced configuration
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
    prompt: 'select_account',
    hd: 'ayurconnect.com' // Restrict to specific domain if needed
});

// Error handler utility
class FirebaseErrorHandler {
    static handleError(error, context = '') {
        console.error(`Firebase Error [${context}]:`, error);
        
        const errorMessages = {
            'auth/user-not-found': 'No account found with this email address.',
            'auth/wrong-password': 'Incorrect password. Please try again.',
            'auth/email-already-in-use': 'An account with this email already exists.',
            'auth/weak-password': 'Password should be at least 8 characters long.',
            'auth/invalid-email': 'Please enter a valid email address.',
            'auth/user-disabled': 'This account has been disabled. Contact support.',
            'auth/too-many-requests': 'Too many failed attempts. Please try again later.',
            'auth/network-request-failed': 'Network error. Please check your connection.',
            'auth/popup-closed-by-user': 'Sign-in popup was closed before completion.',
            'auth/cancelled-popup-request': 'Sign-in was cancelled.',
            'auth/requires-recent-login': 'Please sign in again to complete this action.',
            'permission-denied': 'You don\'t have permission to perform this action.',
            'unavailable': 'Service temporarily unavailable. Please try again.',
            'deadline-exceeded': 'Request timed out. Please try again.',
            'not-found': 'Requested data not found.',
            'already-exists': 'Document already exists.',
            'invalid-argument': 'Invalid request parameters.',
            'unauthenticated': 'Please sign in to continue.',
            'resource-exhausted': 'Service quota exceeded. Please try again later.'
        };

        const message = errorMessages[error.code] || error.message || 'An unexpected error occurred.';
        
        // Log error for monitoring (in production, send to error tracking service)
        this.logError(error, context);
        
        return new Error(message);
    }

    static logError(error, context) {
        // In production, send to error tracking service like Sentry, LogRocket, etc.
        const errorData = {
            timestamp: new Date().toISOString(),
            context,
            code: error.code,
            message: error.message,
            stack: error.stack,
            user: auth.currentUser?.uid || 'anonymous',
            url: window.location.href,
            userAgent: navigator.userAgent
        };
        
        // In development, log to console
        if (window.location.hostname === 'localhost') {
            console.error('Error logged:', errorData);
        }
        
        // In production, send to monitoring service
        // Example: Sentry.captureException(error, { extra: errorData });
    }
}

// Firebase Authentication Service with enhanced security
export class FirebaseAuthService {
    constructor() {
        this.currentUser = null;
        this.authStateListeners = [];
        this.setupAuthStateListener();
    }

    setupAuthStateListener() {
        onAuthStateChanged(auth, (user) => {
            this.currentUser = user;
            this.handleAuthStateChange(user);
            
            // Notify all listeners
            this.authStateListeners.forEach(listener => {
                try {
                    listener(user);
                } catch (error) {
                    console.error('Auth state listener error:', error);
                }
            });
        });
    }

    // Add auth state listener
    addAuthStateListener(callback) {
        this.authStateListeners.push(callback);
        // Call immediately with current state
        callback(this.currentUser);
        
        // Return unsubscribe function
        return () => {
            const index = this.authStateListeners.indexOf(callback);
            if (index > -1) {
                this.authStateListeners.splice(index, 1);
            }
        };
    }

    handleAuthStateChange(user) {
        try {
            // Update UI based on auth state
            const authElements = document.querySelectorAll('[data-auth-required]');
            const noAuthElements = document.querySelectorAll('[data-no-auth-required]');

            if (user) {
                // User is signed in
                authElements.forEach(el => el.style.display = 'block');
                noAuthElements.forEach(el => el.style.display = 'none');
                
                // Update user info in UI
                this.updateUserInfo(user);
                
                // Store user session info
                this.storeUserSession(user);
            } else {
                // User is signed out
                authElements.forEach(el => el.style.display = 'none');
                noAuthElements.forEach(el => el.style.display = 'block');
                
                // Clear user session
                this.clearUserSession();
            }
        } catch (error) {
            console.error('Auth state change handler error:', error);
        }
    }

    updateUserInfo(user) {
        try {
            const userNameElements = document.querySelectorAll('[data-user-name]');
            const userEmailElements = document.querySelectorAll('[data-user-email]');
            const userPhotoElements = document.querySelectorAll('[data-user-photo]');

            const displayName = user.displayName || user.email?.split('@')[0] || 'User';

            userNameElements.forEach(el => {
                el.textContent = displayName;
            });

            userEmailElements.forEach(el => {
                el.textContent = user.email || '';
            });

            userPhotoElements.forEach(el => {
                if (user.photoURL) {
                    el.src = user.photoURL;
                } else {
                    // Use a default avatar or initials
                    el.src = this.generateAvatarUrl(displayName);
                }
            });
        } catch (error) {
            console.error('Update user info error:', error);
        }
    }

    generateAvatarUrl(name) {
        // Generate a simple avatar URL (you could use services like Gravatar, UI Avatars, etc.)
        const initials = name.split(' ').map(n => n[0]).join('').toUpperCase();
        return `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=10b981&color=fff&size=128`;
    }

    storeUserSession(user) {
        try {
            const sessionData = {
                uid: user.uid,
                email: user.email,
                displayName: user.displayName,
                photoURL: user.photoURL,
                emailVerified: user.emailVerified,
                lastLoginAt: user.metadata?.lastSignInTime || new Date().toISOString(),
                createdAt: user.metadata?.creationTime || new Date().toISOString()
            };
            
            // Store in sessionStorage (cleared when browser closes)
            sessionStorage.setItem('ayurconnect_session', JSON.stringify(sessionData));
        } catch (error) {
            console.error('Store user session error:', error);
        }
    }

    clearUserSession() {
        try {
            sessionStorage.removeItem('ayurconnect_session');
            localStorage.removeItem('ayurconnect_user_prefs');
        } catch (error) {
            console.error('Clear user session error:', error);
        }
    }

    // Sign up with email and password
    async signUp(email, password, userData) {
        try {
            // Validate input
            this.validateSignUpData(email, password, userData);

            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;

            // Update user profile
            await updateProfile(user, {
                displayName: `${userData.firstName} ${userData.lastName}`.trim()
            });

            // Create user document in Firestore
            await this.createUserDocument(user, userData);

            // Send email verification
            await this.sendEmailVerification(user);

            return { success: true, user, needsEmailVerification: true };
        } catch (error) {
            throw FirebaseErrorHandler.handleError(error, 'signUp');
        }
    }

    validateSignUpData(email, password, userData) {
        if (!email || !email.includes('@')) {
            throw new Error('Valid email address is required');
        }
        
        if (!password || password.length < 8) {
            throw new Error('Password must be at least 8 characters long');
        }
        
        if (!userData.firstName || userData.firstName.trim().length < 2) {
            throw new Error('First name is required');
        }
        
        if (!userData.lastName || userData.lastName.trim().length < 2) {
            throw new Error('Last name is required');
        }
    }

    // Sign in with email and password
    async signIn(email, password, rememberMe = false) {
        try {
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;

            // Update last login in Firestore
            await this.updateLastLogin(user.uid);

            // Store remember me preference
            if (rememberMe) {
                localStorage.setItem('ayurconnect_remember', 'true');
            }

            return { success: true, user };
        } catch (error) {
            throw FirebaseErrorHandler.handleError(error, 'signIn');
        }
    }

    // Sign in with Google
    async signInWithGoogle() {
        try {
            const result = await signInWithPopup(auth, googleProvider);
            const user = result.user;

            // Check if user document exists, create if not
            const userDoc = await getDoc(doc(db, 'users', user.uid));
            if (!userDoc.exists()) {
                await this.createUserDocument(user, {
                    firstName: user.displayName?.split(' ')[0] || '',
                    lastName: user.displayName?.split(' ').slice(1).join(' ') || '',
                    email: user.email,
                    photoURL: user.photoURL,
                    provider: 'google'
                });
            } else {
                // Update last login
                await this.updateLastLogin(user.uid);
            }

            return { success: true, user };
        } catch (error) {
            throw FirebaseErrorHandler.handleError(error, 'signInWithGoogle');
        }
    }

    // Sign out
    async signOut() {
        try {
            await signOut(auth);
            this.clearUserSession();
            localStorage.removeItem('ayurconnect_remember');
            return { success: true };
        } catch (error) {
            throw FirebaseErrorHandler.handleError(error, 'signOut');
        }
    }

    // Reset password
    async resetPassword(email) {
        try {
            await sendPasswordResetEmail(auth, email, {
                url: `${window.location.origin}/login.html`,
                handleCodeInApp: false
            });
            return { success: true };
        } catch (error) {
            throw FirebaseErrorHandler.handleError(error, 'resetPassword');
        }
    }

    // Send email verification
    async sendEmailVerification(user = null) {
        try {
            const targetUser = user || auth.currentUser;
            if (!targetUser) throw new Error('No user to verify');

            await targetUser.sendEmailVerification({
                url: `${window.location.origin}/dashboard.html`
            });
            
            return { success: true };
        } catch (error) {
            throw FirebaseErrorHandler.handleError(error, 'sendEmailVerification');
        }
    }

    // Update password
    async updatePassword(newPassword) {
        try {
            const user = auth.currentUser;
            if (!user) throw new Error('No authenticated user');

            await updatePassword(user, newPassword);
            return { success: true };
        } catch (error) {
            throw FirebaseErrorHandler.handleError(error, 'updatePassword');
        }
    }

    // Delete account
    async deleteAccount(currentPassword = null) {
        try {
            const user = auth.currentUser;
            if (!user) throw new Error('No authenticated user');

            // Re-authenticate if password provided
            if (currentPassword && user.email) {
                const credential = EmailAuthProvider.credential(user.email, currentPassword);
                await reauthenticateWithCredential(user, credential);
            }

            // Delete user data from Firestore first
            await this.deleteUserData(user.uid);

            // Delete user account
            await deleteUser(user);

            return { success: true };
        } catch (error) {
            throw FirebaseErrorHandler.handleError(error, 'deleteAccount');
        }
    }

    // Create user document in Firestore
    async createUserDocument(user, userData) {
        try {
            const userRef = doc(db, 'users', user.uid);
            const userDoc = {
                uid: user.uid,
                email: user.email,
                firstName: userData.firstName || '',
                lastName: userData.lastName || '',
                displayName: user.displayName || `${userData.firstName} ${userData.lastName}`.trim(),
                practiceName: userData.practiceName || '',
                specialization: userData.specialization || '',
                photoURL: user.photoURL || null,
                provider: userData.provider || 'email',
                emailVerified: user.emailVerified || false,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
                lastLoginAt: serverTimestamp(),
                // Practice-specific fields
                subscription: {
                    plan: 'trial',
                    status: 'active',
                    trialEndsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
                    features: ['patient_management', 'basic_analytics', 'treatment_templates']
                },
                settings: {
                    theme: 'light',
                    notifications: {
                        email: true,
                        push: false,
                        marketing: userData.marketing || false
                    },
                    privacy: {
                        profileVisible: false,
                        analyticsOptOut: false
                    }
                },
                stats: {
                    patientsCount: 0,
                    treatmentsCount: 0,
                    appointmentsCount: 0
                }
            };

            await setDoc(userRef, userDoc);
            return userDoc;
        } catch (error) {
            throw FirebaseErrorHandler.handleError(error, 'createUserDocument');
        }
    }

    // Update last login
    async updateLastLogin(uid) {
        try {
            const userRef = doc(db, 'users', uid);
            await updateDoc(userRef, {
                lastLoginAt: serverTimestamp(),
                'stats.loginCount': increment(1)
            });
        } catch (error) {
            console.error('Update last login error:', error);
            // Don't throw error as this is not critical
        }
    }

    // Delete user data
    async deleteUserData(uid) {
        try {
            // Delete user document
            await deleteDoc(doc(db, 'users', uid));
            
            // Delete related data (patients, treatments, etc.)
            const collections = ['patients', 'treatments', 'appointments', 'notes'];
            
            for (const collectionName of collections) {
                const q = query(
                    collection(db, collectionName),
                    where('practitionerId', '==', uid)
                );
                
                const snapshot = await getDocs(q);
                const deletePromises = snapshot.docs.map(doc => deleteDoc(doc.ref));
                await Promise.all(deletePromises);
            }
        } catch (error) {
            throw FirebaseErrorHandler.handleError(error, 'deleteUserData');
        }
    }

    // Get current user
    getCurrentUser() {
        return this.currentUser;
    }

    // Check if user is signed in
    isSignedIn() {
        return !!this.currentUser;
    }

    // Check if user email is verified
    isEmailVerified() {
        return this.currentUser?.emailVerified || false;
    }

    // Get user session data
    getUserSession() {
        try {
            const sessionData = sessionStorage.getItem('ayurconnect_session');
            return sessionData ? JSON.parse(sessionData) : null;
        } catch (error) {
            console.error('Get user session error:', error);
            return null;
        }
    }
}

// Initialize the auth service
export const firebaseAuth = new FirebaseAuthService();

// Export for global access
window.FirebaseAuth = firebaseAuth;