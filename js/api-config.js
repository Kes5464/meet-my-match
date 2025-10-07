// API Configuration for Meet Your Age
const API_CONFIG = {
    BASE_URL: 'http://localhost:5000/api',
    SOCKET_URL: 'http://localhost:5000',
    OFFLINE_MODE: false, // Will be set to true if backend is unavailable
    
    // API Endpoints
    ENDPOINTS: {
        // Authentication
        AUTH: {
            REGISTER: '/auth/register',
            LOGIN: '/auth/login',
            LOGOUT: '/auth/logout',
            ME: '/auth/me',
            CHANGE_PASSWORD: '/auth/change-password',
            DEACTIVATE: '/auth/deactivate'
        },
        
        // Profiles
        PROFILES: {
            BASE: '/profiles',
            BY_ID: (id) => `/profiles/${id}`,
            SEARCH: '/profiles/search',
            STATS: '/profiles/stats'
        },
        
        // Matches
        MATCHES: {
            BASE: '/matches',
            LIKE: '/matches/like',
            PASS: '/matches/pass',
            POTENTIAL: '/matches/potential',
            MUTUAL_LIKES: '/matches/mutual-likes',
            STATS: '/matches/stats',
            UNMATCH: (id) => `/matches/${id}`
        },
        
        // Messages
        MESSAGES: {
            BASE: '/messages',
            BY_MATCH: (matchId) => `/messages/${matchId}`,
            CONVERSATIONS: '/messages',
            READ: (messageId) => `/messages/${messageId}/read`,
            DELETE: (messageId) => `/messages/${messageId}`,
            UNREAD_COUNT: '/messages/unread-count'
        }
    }
};

// API Helper class
class APIClient {
    constructor() {
        this.token = localStorage.getItem('authToken');
        this.baseURL = API_CONFIG.BASE_URL;
    }

    // Set authentication token
    setToken(token) {
        this.token = token;
        if (token) {
            localStorage.setItem('authToken', token);
        } else {
            localStorage.removeItem('authToken');
        }
    }

    // Get authentication headers
    getHeaders(contentType = 'application/json') {
        const headers = {
            'Content-Type': contentType
        };
        
        if (this.token) {
            headers.Authorization = `Bearer ${this.token}`;
        }
        
        return headers;
    }

    // Generic API request method
    async request(endpoint, options = {}) {
        const url = `${this.baseURL}${endpoint}`;
        const config = {
            headers: this.getHeaders(),
            ...options
        };

        try {
            const response = await fetch(url, config);
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || data.error || 'API request failed');
            }

            return data;
        } catch (error) {
            console.error('API Request Error:', error);
            // Check if it's a network error and enable offline mode
            if (error.message.includes('fetch') || error.name === 'TypeError') {
                console.warn('Backend unavailable, switching to offline mode');
                API_CONFIG.OFFLINE_MODE = true;
            }
            throw error;
        }
    }

    // Offline fallback methods
    async offlineLogin(credentials) {
        // Simple demo login for offline mode
        if (credentials.email && credentials.password.length >= 6) {
            const demoUser = {
                _id: 'demo-user-' + Date.now(),
                name: 'Demo User',
                email: credentials.email,
                age: 28,
                gender: 'other',
                bio: 'Demo user for offline mode',
                photos: ['👤']
            };
            const demoToken = 'demo-token-' + Date.now();
            return { user: demoUser, token: demoToken };
        }
        throw new Error('Invalid credentials');
    }

    async offlineRegister(userData) {
        // Simple demo registration for offline mode
        const demoUser = {
            _id: 'demo-user-' + Date.now(),
            name: userData.name,
            email: userData.email,
            age: userData.age,
            gender: userData.gender,
            bio: 'Welcome to Meet Your Age!',
            photos: ['👤']
        };
        const demoToken = 'demo-token-' + Date.now();
        return { user: demoUser, token: demoToken };
    }

    // GET request
    async get(endpoint, params = {}) {
        const queryString = new URLSearchParams(params).toString();
        const url = queryString ? `${endpoint}?${queryString}` : endpoint;
        
        return this.request(url, {
            method: 'GET'
        });
    }

    // POST request
    async post(endpoint, data = {}) {
        return this.request(endpoint, {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    // PUT request
    async put(endpoint, data = {}) {
        return this.request(endpoint, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    }

    // DELETE request
    async delete(endpoint) {
        return this.request(endpoint, {
            method: 'DELETE'
        });
    }

    // Authentication methods
    async register(userData) {
        try {
            const result = await this.post(API_CONFIG.ENDPOINTS.AUTH.REGISTER, userData);
            if (result.token) {
                this.setToken(result.token);
            }
            return result;
        } catch (error) {
            if (API_CONFIG.OFFLINE_MODE) {
                console.log('Using offline registration');
                return this.offlineRegister(userData);
            }
            throw error;
        }
    }

    async login(credentials) {
        try {
            const result = await this.post(API_CONFIG.ENDPOINTS.AUTH.LOGIN, credentials);
            if (result.token) {
                this.setToken(result.token);
            }
            return result;
        } catch (error) {
            if (API_CONFIG.OFFLINE_MODE) {
                console.log('Using offline login');
                return this.offlineLogin(credentials);
            }
            throw error;
        }
    }

    async logout() {
        try {
            await this.post(API_CONFIG.ENDPOINTS.AUTH.LOGOUT);
        } catch (error) {
            console.warn('Logout API call failed:', error);
        } finally {
            this.setToken(null);
        }
    }

    async getCurrentUser() {
        return this.get(API_CONFIG.ENDPOINTS.AUTH.ME);
    }

    // Profile methods
    async getProfiles(filters = {}) {
        return this.get(API_CONFIG.ENDPOINTS.PROFILES.BASE, filters);
    }

    async getProfile(id) {
        return this.get(API_CONFIG.ENDPOINTS.PROFILES.BY_ID(id));
    }

    async updateProfile(id, data) {
        return this.put(API_CONFIG.ENDPOINTS.PROFILES.BY_ID(id), data);
    }

    async deleteProfile(id) {
        return this.delete(API_CONFIG.ENDPOINTS.PROFILES.BY_ID(id));
    }

    async searchProfiles(query, filters = {}) {
        return this.get(API_CONFIG.ENDPOINTS.PROFILES.SEARCH, { q: query, ...filters });
    }

    async getProfileStats() {
        return this.get(API_CONFIG.ENDPOINTS.PROFILES.STATS);
    }

    // Match methods
    async likeUser(userId) {
        return this.post(API_CONFIG.ENDPOINTS.MATCHES.LIKE, { userId });
    }

    async passUser(userId) {
        return this.post(API_CONFIG.ENDPOINTS.MATCHES.PASS, { userId });
    }

    async getMatches(page = 1, limit = 20) {
        return this.get(API_CONFIG.ENDPOINTS.MATCHES.BASE, { page, limit });
    }

    async getPotentialMatches(filters = {}) {
        return this.get(API_CONFIG.ENDPOINTS.MATCHES.POTENTIAL, filters);
    }

    async getMatchStats() {
        return this.get(API_CONFIG.ENDPOINTS.MATCHES.STATS);
    }

    async unmatch(matchId) {
        return this.delete(API_CONFIG.ENDPOINTS.MATCHES.UNMATCH(matchId));
    }

    // Message methods
    async sendMessage(matchId, content) {
        return this.post(API_CONFIG.ENDPOINTS.MESSAGES.BASE, { matchId, content });
    }

    async getMessages(matchId, page = 1, limit = 50) {
        return this.get(API_CONFIG.ENDPOINTS.MESSAGES.BY_MATCH(matchId), { page, limit });
    }

    async getConversations(page = 1, limit = 20) {
        return this.get(API_CONFIG.ENDPOINTS.MESSAGES.CONVERSATIONS, { page, limit });
    }

    async markMessageAsRead(messageId) {
        return this.put(API_CONFIG.ENDPOINTS.MESSAGES.READ(messageId));
    }

    async deleteMessage(messageId) {
        return this.delete(API_CONFIG.ENDPOINTS.MESSAGES.DELETE(messageId));
    }

    async getUnreadCount() {
        return this.get(API_CONFIG.ENDPOINTS.MESSAGES.UNREAD_COUNT);
    }
}

// Create global API client instance
const api = new APIClient();

// Export for use in other files
window.API_CONFIG = API_CONFIG;
window.APIClient = APIClient;
window.api = api;