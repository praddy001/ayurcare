// Firebase Data Service for AyurConnect
import { 
    db, 
    auth,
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
    startAfter,
    serverTimestamp,
    increment,
    arrayUnion,
    arrayRemove
} from './firebase-config.js';

// Data validation utilities
class DataValidator {
    static validatePatientData(data) {
        const errors = [];
        
        if (!data.firstName || data.firstName.trim().length < 2) {
            errors.push('First name must be at least 2 characters');
        }
        
        if (!data.lastName || data.lastName.trim().length < 2) {
            errors.push('Last name must be at least 2 characters');
        }
        
        if (!data.email || !this.isValidEmail(data.email)) {
            errors.push('Valid email address is required');
        }
        
        if (!data.phone || data.phone.trim().length < 10) {
            errors.push('Valid phone number is required');
        }
        
        if (!data.dateOfBirth) {
            errors.push('Date of birth is required');
        }
        
        return { isValid: errors.length === 0, errors };
    }
    
    static validateTreatmentData(data) {
        const errors = [];
        
        if (!data.title || data.title.trim().length < 5) {
            errors.push('Treatment title must be at least 5 characters');
        }
        
        if (!data.description || data.description.trim().length < 10) {
            errors.push('Treatment description must be at least 10 characters');
        }
        
        if (!data.patientId) {
            errors.push('Patient ID is required');
        }
        
        return { isValid: errors.length === 0, errors };
    }
    
    static isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }
    
    static sanitizeData(data) {
        const sanitized = {};
        
        for (const [key, value] of Object.entries(data)) {
            if (typeof value === 'string') {
                // Basic XSS prevention
                sanitized[key] = value.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '').trim();
            } else {
                sanitized[key] = value;
            }
        }
        
        return sanitized;
    }
}

// Firebase Firestore Service for data management
export class FirebaseDataService {
    constructor() {
        this.db = db;
        this.auth = auth;
        this.cache = new Map(); // Simple in-memory cache
        this.cacheTimeout = 5 * 60 * 1000; // 5 minutes
    }

    // Cache management
    setCacheItem(key, data) {
        this.cache.set(key, {
            data,
            timestamp: Date.now()
        });
    }

    getCacheItem(key) {
        const item = this.cache.get(key);
        if (!item) return null;
        
        // Check if cache item is expired
        if (Date.now() - item.timestamp > this.cacheTimeout) {
            this.cache.delete(key);
            return null;
        }
        
        return item.data;
    }

    clearCache() {
        this.cache.clear();
    }

    // Generic error handler
    handleError(error, operation) {
        console.error(`Data service error [${operation}]:`, error);
        
        const errorMessages = {
            'permission-denied': 'You don\'t have permission to perform this action.',
            'not-found': 'The requested data was not found.',
            'unavailable': 'Service temporarily unavailable. Please try again.',
            'deadline-exceeded': 'Request timed out. Please try again.',
            'already-exists': 'This record already exists.',
            'invalid-argument': 'Invalid data provided.',
            'unauthenticated': 'Please sign in to continue.',
            'resource-exhausted': 'Service quota exceeded. Please try again later.'
        };

        const message = errorMessages[error.code] || error.message || 'An unexpected error occurred.';
        throw new Error(message);
    }

    // Check if user is authenticated
    requireAuth() {
        const user = this.auth.currentUser;
        if (!user) {
            throw new Error('User not authenticated');
        }
        return user;
    }

    // PATIENT MANAGEMENT
    
    // Create a new patient record
    async createPatient(patientData) {
        try {
            const user = this.requireAuth();
            
            // Validate and sanitize data
            const validation = DataValidator.validatePatientData(patientData);
            if (!validation.isValid) {
                throw new Error(validation.errors.join(', '));
            }
            
            const sanitizedData = DataValidator.sanitizeData(patientData);
            
            const patientRef = await addDoc(collection(db, 'patients'), {
                ...sanitizedData,
                practitionerId: user.uid,
                status: 'active',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
                lastVisit: null,
                totalVisits: 0,
                tags: patientData.tags || [],
                notes: patientData.initialNotes || '',
                // Ayurvedic specific fields
                constitution: {
                    primary: patientData.primaryDosha || '',
                    secondary: patientData.secondaryDosha || '',
                    imbalance: patientData.currentImbalance || ''
                },
                vitals: {
                    height: patientData.height || null,
                    weight: patientData.weight || null,
                    bloodPressure: patientData.bloodPressure || null,
                    pulse: patientData.pulse || null
                }
            });

            // Update practitioner stats
            await this.updatePractitionerStats(user.uid, { patientsCount: increment(1) });
            
            // Clear patients cache
            this.clearCachePattern('patients_');

            return { success: true, id: patientRef.id };
        } catch (error) {
            this.handleError(error, 'createPatient');
        }
    }

    // Get all patients for current practitioner with pagination
    async getPatients(options = {}) {
        try {
            const user = this.requireAuth();
            const { 
                pageSize = 50, 
                lastDoc = null, 
                searchTerm = '', 
                status = 'all',
                sortBy = 'updatedAt',
                sortOrder = 'desc'
            } = options;
            
            // Check cache first
            const cacheKey = `patients_${user.uid}_${JSON.stringify(options)}`;
            const cached = this.getCacheItem(cacheKey);
            if (cached) return cached;

            let q = query(
                collection(db, 'patients'),
                where('practitionerId', '==', user.uid)
            );

            // Add status filter
            if (status !== 'all') {
                q = query(q, where('status', '==', status));
            }

            // Add sorting
            q = query(q, orderBy(sortBy, sortOrder));

            // Add pagination
            q = query(q, limit(pageSize));
            
            if (lastDoc) {
                q = query(q, startAfter(lastDoc));
            }
            
            const querySnapshot = await getDocs(q);
            const patients = [];
            let lastDocument = null;
            
            querySnapshot.forEach((doc) => {
                const patientData = { id: doc.id, ...doc.data() };
                
                // Filter by search term if provided
                if (searchTerm) {
                    const searchableText = `${patientData.firstName} ${patientData.lastName} ${patientData.email}`.toLowerCase();
                    if (searchableText.includes(searchTerm.toLowerCase())) {
                        patients.push(patientData);
                    }
                } else {
                    patients.push(patientData);
                }
                
                lastDocument = doc;
            });

            const result = {
                patients,
                hasMore: querySnapshot.size === pageSize,
                lastDoc: lastDocument
            };

            // Cache the result
            this.setCacheItem(cacheKey, result);

            return result;
        } catch (error) {
            this.handleError(error, 'getPatients');
        }
    }

    // Get single patient by ID
    async getPatient(patientId) {
        try {
            const user = this.requireAuth();
            
            // Check cache first
            const cacheKey = `patient_${patientId}`;
            const cached = this.getCacheItem(cacheKey);
            if (cached) return cached;

            const patientRef = doc(db, 'patients', patientId);
            const patientDoc = await getDoc(patientRef);

            if (!patientDoc.exists()) {
                throw new Error('Patient not found');
            }

            const patientData = patientDoc.data();
            
            // Verify ownership
            if (patientData.practitionerId !== user.uid) {
                throw new Error('You don\'t have permission to access this patient');
            }

            const result = { id: patientDoc.id, ...patientData };
            
            // Cache the result
            this.setCacheItem(cacheKey, result);

            return result;
        } catch (error) {
            this.handleError(error, 'getPatient');
        }
    }

    // Update patient record
    async updatePatient(patientId, updateData) {
        try {
            const user = this.requireAuth();
            
            // Verify ownership first
            const patient = await this.getPatient(patientId);
            if (!patient) {
                throw new Error('Patient not found');
            }

            const sanitizedData = DataValidator.sanitizeData(updateData);
            
            const patientRef = doc(db, 'patients', patientId);
            await updateDoc(patientRef, {
                ...sanitizedData,
                updatedAt: serverTimestamp()
            });

            // Clear cache
            this.cache.delete(`patient_${patientId}`);
            this.clearCachePattern('patients_');

            return { success: true };
        } catch (error) {
            this.handleError(error, 'updatePatient');
        }
    }

    // Delete patient record
    async deletePatient(patientId) {
        try {
            const user = this.requireAuth();
            
            // Verify ownership first
            const patient = await this.getPatient(patientId);
            if (!patient) {
                throw new Error('Patient not found');
            }

            // Instead of deleting, mark as deleted for data integrity
            await updateDoc(doc(db, 'patients', patientId), {
                status: 'deleted',
                deletedAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            });

            // Update practitioner stats
            await this.updatePractitionerStats(user.uid, { patientsCount: increment(-1) });

            // Clear cache
            this.cache.delete(`patient_${patientId}`);
            this.clearCachePattern('patients_');

            return { success: true };
        } catch (error) {
            this.handleError(error, 'deletePatient');
        }
    }

    // TREATMENT MANAGEMENT

    // Create treatment plan
    async createTreatment(treatmentData) {
        try {
            const user = this.requireAuth();
            
            // Validate data
            const validation = DataValidator.validateTreatmentData(treatmentData);
            if (!validation.isValid) {
                throw new Error(validation.errors.join(', '));
            }

            // Verify patient ownership
            await this.getPatient(treatmentData.patientId);

            const sanitizedData = DataValidator.sanitizeData(treatmentData);

            const treatmentRef = await addDoc(collection(db, 'treatments'), {
                ...sanitizedData,
                practitionerId: user.uid,
                status: 'active',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
                startDate: treatmentData.startDate || serverTimestamp(),
                endDate: treatmentData.endDate || null,
                progress: {
                    completed: 0,
                    total: treatmentData.totalSessions || 1,
                    notes: []
                }
            });

            // Update stats
            await this.updatePractitionerStats(user.uid, { treatmentsCount: increment(1) });
            
            // Update patient last visit
            await this.updatePatient(treatmentData.patientId, {
                lastVisit: serverTimestamp(),
                totalVisits: increment(1)
            });

            return { success: true, id: treatmentRef.id };
        } catch (error) {
            this.handleError(error, 'createTreatment');
        }
    }

    // Get treatments for a patient
    async getTreatments(patientId, options = {}) {
        try {
            const user = this.requireAuth();
            const { status = 'all', limit: queryLimit = 20 } = options;
            
            // Verify patient ownership
            await this.getPatient(patientId);

            let q = query(
                collection(db, 'treatments'),
                where('patientId', '==', patientId),
                where('practitionerId', '==', user.uid),
                orderBy('createdAt', 'desc'),
                limit(queryLimit)
            );

            if (status !== 'all') {
                q = query(q, where('status', '==', status));
            }
            
            const querySnapshot = await getDocs(q);
            const treatments = [];
            
            querySnapshot.forEach((doc) => {
                treatments.push({ id: doc.id, ...doc.data() });
            });

            return treatments;
        } catch (error) {
            this.handleError(error, 'getTreatments');
        }
    }

    // Update treatment progress
    async updateTreatmentProgress(treatmentId, progressData) {
        try {
            const user = this.requireAuth();
            
            const treatmentRef = doc(db, 'treatments', treatmentId);
            const treatmentDoc = await getDoc(treatmentRef);
            
            if (!treatmentDoc.exists()) {
                throw new Error('Treatment not found');
            }
            
            const treatment = treatmentDoc.data();
            if (treatment.practitionerId !== user.uid) {
                throw new Error('You don\'t have permission to update this treatment');
            }

            await updateDoc(treatmentRef, {
                'progress.completed': progressData.completed || 0,
                'progress.notes': arrayUnion({
                    note: progressData.note || '',
                    date: serverTimestamp(),
                    addedBy: user.uid
                }),
                status: progressData.status || treatment.status,
                updatedAt: serverTimestamp()
            });

            return { success: true };
        } catch (error) {
            this.handleError(error, 'updateTreatmentProgress');
        }
    }

    // USER PROFILE MANAGEMENT

    // Get user profile
    async getUserProfile(userId = null) {
        try {
            const user = this.auth.currentUser;
            const targetUserId = userId || user?.uid;
            
            if (!targetUserId) throw new Error('User not authenticated');

            // Check cache first
            const cacheKey = `user_${targetUserId}`;
            const cached = this.getCacheItem(cacheKey);
            if (cached) return cached;

            const userRef = doc(db, 'users', targetUserId);
            const userDoc = await getDoc(userRef);

            if (userDoc.exists()) {
                const result = userDoc.data();
                this.setCacheItem(cacheKey, result);
                return result;
            } else {
                throw new Error('User profile not found');
            }
        } catch (error) {
            this.handleError(error, 'getUserProfile');
        }
    }

    // Update user profile
    async updateUserProfile(updateData) {
        try {
            const user = this.requireAuth();

            const sanitizedData = DataValidator.sanitizeData(updateData);
            
            const userRef = doc(db, 'users', user.uid);
            await updateDoc(userRef, {
                ...sanitizedData,
                updatedAt: serverTimestamp()
            });

            // Clear cache
            this.cache.delete(`user_${user.uid}`);

            return { success: true };
        } catch (error) {
            this.handleError(error, 'updateUserProfile');
        }
    }

    // Update practitioner statistics
    async updatePractitionerStats(uid, stats) {
        try {
            const userRef = doc(db, 'users', uid);
            const updates = {};
            
            for (const [key, value] of Object.entries(stats)) {
                updates[`stats.${key}`] = value;
            }
            
            await updateDoc(userRef, {
                ...updates,
                updatedAt: serverTimestamp()
            });
        } catch (error) {
            console.error('Update stats error:', error);
            // Don't throw as this is not critical
        }
    }

    // APPOINTMENT MANAGEMENT

    // Create appointment
    async createAppointment(appointmentData) {
        try {
            const user = this.requireAuth();
            
            // Verify patient ownership
            await this.getPatient(appointmentData.patientId);

            const appointmentRef = await addDoc(collection(db, 'appointments'), {
                ...appointmentData,
                practitionerId: user.uid,
                status: 'scheduled',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
                reminderSent: false
            });

            // Update stats
            await this.updatePractitionerStats(user.uid, { appointmentsCount: increment(1) });

            return { success: true, id: appointmentRef.id };
        } catch (error) {
            this.handleError(error, 'createAppointment');
        }
    }

    // Get appointments
    async getAppointments(options = {}) {
        try {
            const user = this.requireAuth();
            const { startDate, endDate, status = 'all', patientId = null } = options;

            let q = query(
                collection(db, 'appointments'),
                where('practitionerId', '==', user.uid),
                orderBy('appointmentDate', 'asc')
            );

            if (status !== 'all') {
                q = query(q, where('status', '==', status));
            }

            if (patientId) {
                q = query(q, where('patientId', '==', patientId));
            }

            const querySnapshot = await getDocs(q);
            const appointments = [];
            
            querySnapshot.forEach((doc) => {
                const appointment = { id: doc.id, ...doc.data() };
                
                // Filter by date range if provided
                if (startDate || endDate) {
                    const apptDate = appointment.appointmentDate?.toDate();
                    if (apptDate) {
                        if (startDate && apptDate < startDate) return;
                        if (endDate && apptDate > endDate) return;
                    }
                }
                
                appointments.push(appointment);
            });

            return appointments;
        } catch (error) {
            this.handleError(error, 'getAppointments');
        }
    }

    // Update appointment status
    async updateAppointmentStatus(appointmentId, status, notes = '') {
        try {
            const user = this.requireAuth();
            
            const appointmentRef = doc(db, 'appointments', appointmentId);
            await updateDoc(appointmentRef, {
                status,
                notes: notes || '',
                updatedAt: serverTimestamp(),
                completedAt: status === 'completed' ? serverTimestamp() : null
            });

            return { success: true };
        } catch (error) {
            this.handleError(error, 'updateAppointmentStatus');
        }
    }

    // ANALYTICS AND REPORTS

    // Get practice statistics
    async getPracticeStats(options = {}) {
        try {
            const user = this.requireAuth();
            const { startDate, endDate } = options;

            // Get user profile for basic stats
            const profile = await this.getUserProfile();

            // Get detailed stats from collections
            const patientsQuery = query(
                collection(db, 'patients'),
                where('practitionerId', '==', user.uid),
                where('status', '==', 'active')
            );

            const treatmentsQuery = query(
                collection(db, 'treatments'),
                where('practitionerId', '==', user.uid),
                where('status', '==', 'active')
            );

            const appointmentsQuery = query(
                collection(db, 'appointments'),
                where('practitionerId', '==', user.uid),
                where('status', '==', 'scheduled')
            );

            const [patientsSnapshot, treatmentsSnapshot, appointmentsSnapshot] = await Promise.all([
                getDocs(patientsQuery),
                getDocs(treatmentsQuery),
                getDocs(appointmentsQuery)
            ]);

            return {
                patients: {
                    total: profile.stats.patientsCount || 0,
                    active: patientsSnapshot.size
                },
                treatments: {
                    total: profile.stats.treatmentsCount || 0,
                    active: treatmentsSnapshot.size
                },
                appointments: {
                    total: profile.stats.appointmentsCount || 0,
                    scheduled: appointmentsSnapshot.size
                },
                revenue: {
                    monthly: 0, // Would need to implement payment tracking
                    total: 0
                }
            };
        } catch (error) {
            this.handleError(error, 'getPracticeStats');
        }
    }

    // Get patient growth data
    async getPatientGrowthData(months = 6) {
        try {
            const user = this.requireAuth();
            
            const patientsQuery = query(
                collection(db, 'patients'),
                where('practitionerId', '==', user.uid),
                orderBy('createdAt', 'asc')
            );

            const snapshot = await getDocs(patientsQuery);
            const monthlyData = {};

            snapshot.forEach((doc) => {
                const data = doc.data();
                const date = data.createdAt?.toDate();
                if (date) {
                    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                    monthlyData[monthKey] = (monthlyData[monthKey] || 0) + 1;
                }
            });

            // Convert to array format
            const growthData = Object.entries(monthlyData)
                .sort()
                .slice(-months)
                .map(([month, count]) => ({
                    month,
                    count
                }));

            return growthData;
        } catch (error) {
            this.handleError(error, 'getPatientGrowthData');
        }
    }

    // SEARCH FUNCTIONALITY

    // Search across patients
    async searchPatients(searchTerm) {
        try {
            const user = this.requireAuth();
            
            if (!searchTerm || searchTerm.trim().length < 2) {
                return [];
            }

            // Get all patients (in production, use Algolia or similar)
            const patientsResult = await this.getPatients({ pageSize: 1000 });
            const patients = patientsResult.patients;

            // Filter by search term
            const searchLower = searchTerm.toLowerCase();
            return patients.filter(patient => {
                const searchableText = `${patient.firstName} ${patient.lastName} ${patient.email} ${patient.phone}`.toLowerCase();
                return searchableText.includes(searchLower);
            });
        } catch (error) {
            this.handleError(error, 'searchPatients');
        }
    }

    // UTILITY METHODS

    // Clear cache by pattern
    clearCachePattern(pattern) {
        const keysToDelete = [];
        for (const [key] of this.cache) {
            if (key.includes(pattern)) {
                keysToDelete.push(key);
            }
        }
        keysToDelete.forEach(key => this.cache.delete(key));
    }

    // Batch operations
    async batchUpdate(collection, updates) {
        try {
            const user = this.requireAuth();
            const promises = updates.map(({ id, data }) => {
                return updateDoc(doc(db, collection, id), {
                    ...data,
                    updatedAt: serverTimestamp()
                });
            });

            await Promise.all(promises);
            return { success: true, updated: updates.length };
        } catch (error) {
            this.handleError(error, 'batchUpdate');
        }
    }

    // Export data
    async exportData(dataType, format = 'json') {
        try {
            const user = this.requireAuth();
            let data = [];

            switch (dataType) {
                case 'patients':
                    const patientsResult = await this.getPatients({ pageSize: 10000 });
                    data = patientsResult.patients;
                    break;
                case 'treatments':
                    // Would need to implement getAllTreatments
                    break;
                case 'appointments':
                    data = await this.getAppointments({ pageSize: 10000 });
                    break;
                default:
                    throw new Error('Invalid data type');
            }

            if (format === 'json') {
                return JSON.stringify(data, null, 2);
            } else if (format === 'csv') {
                return this.convertToCSV(data);
            }

            throw new Error('Unsupported format');
        } catch (error) {
            this.handleError(error, 'exportData');
        }
    }

    convertToCSV(data) {
        if (!data || data.length === 0) return '';

        const headers = Object.keys(data[0]);
        const csvRows = [headers.join(',')];

        for (const row of data) {
            const values = headers.map(header => {
                const value = row[header];
                return typeof value === 'object' ? JSON.stringify(value) : value;
            });
            csvRows.push(values.join(','));
        }

        return csvRows.join('\n');
    }
}

// Initialize the data service
export const firebaseData = new FirebaseDataService();

// Export for global access
window.FirebaseData = firebaseData;