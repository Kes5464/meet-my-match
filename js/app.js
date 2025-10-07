// Meet Your Age - Main JavaScript File

// DOM Elements
const forms = {
    login: document.getElementById('loginForm'),
    signup: document.getElementById('signupForm'),
    editProfile: document.getElementById('editProfileForm'),
    chatInput: document.getElementById('chatInputForm')
};

// App State
const appState = {
    currentUser: null,
    profiles: [],
    matches: [],
    conversations: [],
    messages: {},
    activeChat: null,
    isLoading: false,
    currentPage: 1
};

// Sample Data
const sampleProfiles = [
    {
        id: 1,
        name: 'Sarah Johnson',
        age: 28,
        bio: 'Love hiking, reading, and trying new restaurants. Looking for genuine connections and meaningful conversations.',
        interests: ['hiking', 'reading', 'cooking'],
        photo: '👩‍🦰'
    },
    {
        id: 2,
        name: 'Mike Chen',
        age: 32,
        bio: 'Software engineer by day, guitarist by night. Enjoy traveling and discovering new music.',
        interests: ['music', 'travel', 'technology'],
        photo: '👨‍💻'
    },
    {
        id: 3,
        name: 'Emma Wilson',
        age: 26,
        bio: 'Yoga instructor and food blogger. Passionate about wellness and sustainable living.',
        interests: ['yoga', 'wellness', 'photography'],
        photo: '👩‍🎨'
    },
    {
        id: 4,
        name: 'David Rodriguez',
        age: 35,
        bio: 'Adventure seeker and photographer. Always planning the next outdoor expedition.',
        interests: ['photography', 'adventure', 'nature'],
        photo: '👨‍🏫'
    },
    {
        id: 5,
        name: 'Lisa Park',
        age: 29,
        bio: 'Marketing professional who loves art galleries, wine tasting, and weekend getaways.',
        interests: ['art', 'wine', 'travel'],
        photo: '👩‍💼'
    },
    {
        id: 6,
        name: 'James Thompson',
        age: 31,
        bio: 'Fitness enthusiast and home chef. Looking for someone to share healthy adventures with.',
        interests: ['fitness', 'cooking', 'health'],
        photo: '👨‍🍳'
    }
];

// Initialize App
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
    setupEventListeners();
    loadProfiles();
});

async function initializeApp() {
    // Check if user is authenticated with backend
    const token = localStorage.getItem('authToken');
    if (token && window.api) {
        try {
            // Verify token with backend and get current user
            const currentUser = await api.getCurrentUser();
            appState.currentUser = currentUser.user;
            localStorage.setItem('currentUser', JSON.stringify(currentUser.user));
            
            // Connect to Socket.IO for real-time features
            if (window.socketManager) {
                socketManager.connect(token);
            }
        } catch (error) {
            console.warn('Authentication check failed:', error);
            // Clear invalid auth data
            localStorage.removeItem('authToken');
            localStorage.removeItem('currentUser');
            appState.currentUser = null;
        }
    } else {
        // Load saved user data for fallback
        const savedUser = localStorage.getItem('currentUser');
        if (savedUser) {
            appState.currentUser = JSON.parse(savedUser);
        }
    }

    // Initialize sample data if no backend
    if (!appState.profiles.length) {
        appState.profiles = sampleProfiles;
    }

    // Update UI based on current state
    updateAuthUI();
    
    // Add fade-in animation to main content
    const mainContent = document.querySelector('main');
    if (mainContent) {
        mainContent.classList.add('fade-in');
    }
}

function setupEventListeners() {
    // Navigation
    const mobileMenuBtn = document.querySelector('.mobile-menu-btn');
    if (mobileMenuBtn) {
        mobileMenuBtn.addEventListener('click', toggleMobileMenu);
    }

    // Form submissions
    if (forms.login) {
        forms.login.addEventListener('submit', handleLogin);
    }

    if (forms.signup) {
        forms.signup.addEventListener('submit', handleSignup);
    }

    if (forms.editProfile) {
        forms.editProfile.addEventListener('submit', handleEditProfile);
    }

    if (forms.chatInput) {
        forms.chatInput.addEventListener('submit', handleSendMessage);
    }

    // Profile interactions
    document.addEventListener('click', function(e) {
        if (e.target.classList.contains('like-btn')) {
            handleLike(e.target.dataset.profileId);
        }
        if (e.target.classList.contains('pass-btn')) {
            handlePass(e.target.dataset.profileId);
        }
        if (e.target.classList.contains('message-btn')) {
            startChat(e.target.dataset.profileId);
        }
    });

    // Chat functionality
    const chatContacts = document.querySelectorAll('.chat-contact');
    chatContacts.forEach(contact => {
        contact.addEventListener('click', function() {
            switchChat(this.dataset.userId);
        });
    });
}

// Authentication Functions
async function handleLogin(e) {
    e.preventDefault();
    
    if (appState.isLoading) return;
    
    const formData = new FormData(e.target);
    const email = formData.get('email');
    const password = formData.get('password');

    // Simple validation
    if (!validateEmail(email)) {
        showError('loginEmail', 'Please enter a valid email address');
        return;
    }

    if (password.length < 6) {
        showError('loginPassword', 'Password must be at least 6 characters');
        return;
    }

    // Show loading state
    appState.isLoading = true;
    const loginBtn = e.target.querySelector('button[type="submit"]');
    const originalText = loginBtn.textContent;
    loginBtn.textContent = 'Logging in...';
    loginBtn.disabled = true;

    try {
        // Call backend login API
        const result = await api.login({ email, password });
        
        // Store user data
        appState.currentUser = result.user;
        localStorage.setItem('currentUser', JSON.stringify(result.user));
        
        // Connect to Socket.IO for real-time features
        if (window.socketManager && result.token) {
            socketManager.connect(result.token);
        }
        
        showSuccess('Login successful! Redirecting...');
        setTimeout(() => {
            window.location.href = 'browse.html';
        }, 1500);

    } catch (error) {
        console.error('Login error:', error);
        showError('loginEmail', error.message || 'Login failed. Please try again.');
    } finally {
        // Reset loading state
        appState.isLoading = false;
        loginBtn.textContent = originalText;
        loginBtn.disabled = false;
    }
}

async function handleSignup(e) {
    e.preventDefault();
    
    if (appState.isLoading) return;
    
    const formData = new FormData(e.target);
    const name = formData.get('name');
    const email = formData.get('email');
    const password = formData.get('password');
    const confirmPassword = formData.get('confirmPassword');
    const age = formData.get('age');
    const gender = formData.get('gender');

    // Validation
    let hasErrors = false;

    if (name.length < 2) {
        showError('signupName', 'Name must be at least 2 characters');
        hasErrors = true;
    }

    if (!validateEmail(email)) {
        showError('signupEmail', 'Please enter a valid email address');
        hasErrors = true;
    }

    if (password.length < 6) {
        showError('signupPassword', 'Password must be at least 6 characters');
        hasErrors = true;
    }

    if (password !== confirmPassword) {
        showError('signupConfirmPassword', 'Passwords do not match');
        hasErrors = true;
    }

    if (age < 18 || age > 100) {
        showError('signupAge', 'Age must be between 18 and 100');
        hasErrors = true;
    }

    if (!gender) {
        showError('signupGender', 'Please select your gender');
        hasErrors = true;
    }

    if (hasErrors) return;

    // Show loading state
    appState.isLoading = true;
    const signupBtn = e.target.querySelector('button[type="submit"]');
    const originalText = signupBtn.textContent;
    signupBtn.textContent = 'Creating Account...';
    signupBtn.disabled = true;

    try {
        // Call backend registration API
        const userData = {
            name,
            email,
            password,
            age: parseInt(age),
            gender
        };

        const result = await api.register(userData);
        
        // Store user data
        appState.currentUser = result.user;
        localStorage.setItem('currentUser', JSON.stringify(result.user));
        
        // Connect to Socket.IO for real-time features
        if (window.socketManager && result.token) {
            socketManager.connect(result.token);
        }
        
        showSuccess('Account created successfully! Redirecting...');
        setTimeout(() => {
            window.location.href = 'edit-profile.html';
        }, 1500);

    } catch (error) {
        console.error('Signup error:', error);
        showError('signupEmail', error.message || 'Registration failed. Please try again.');
    } finally {
        // Reset loading state
        appState.isLoading = false;
        signupBtn.textContent = originalText;
        signupBtn.disabled = false;
    }
}

async function handleEditProfile(e) {
    e.preventDefault();
    
    if (appState.isLoading || !appState.currentUser) return;
    
    const formData = new FormData(e.target);
    const updatedData = {
        name: formData.get('name'),
        age: parseInt(formData.get('age')),
        bio: formData.get('bio'),
        interests: formData.get('interests') ? formData.get('interests').split(',').map(i => i.trim()) : [],
        location: formData.get('location') ? {
            city: formData.get('location')
        } : appState.currentUser.location
    };

    // Show loading state
    appState.isLoading = true;
    const updateBtn = e.target.querySelector('button[type="submit"]');
    const originalText = updateBtn.textContent;
    updateBtn.textContent = 'Updating...';
    updateBtn.disabled = true;

    try {
        // Call backend profile update API
        const result = await api.updateProfile(appState.currentUser._id, updatedData);
        
        // Update local state
        appState.currentUser = { ...appState.currentUser, ...result.user };
        localStorage.setItem('currentUser', JSON.stringify(appState.currentUser));
        
        showSuccess('Profile updated successfully!');

    } catch (error) {
        console.error('Profile update error:', error);
        showError('profileName', error.message || 'Failed to update profile. Please try again.');
    } finally {
        // Reset loading state
        appState.isLoading = false;
        updateBtn.textContent = originalText;
        updateBtn.disabled = false;
    }
}

// Profile and Matching Functions
async function loadProfiles() {
    const profilesContainer = document.getElementById('profilesContainer');
    if (!profilesContainer) return;

    // Show loading state
    profilesContainer.innerHTML = '<div class="loading-container" style="text-align: center; padding: 2rem;"><div class="loading"></div><p>Finding amazing matches for you...</p></div>';
    
    try {
        // Load potential matches from backend
        const filters = getCurrentFilters();
        const result = await api.getPotentialMatches({
            page: appState.currentPage,
            limit: 12,
            ...filters
        });
        
        appState.profiles = result.profiles || [];
        
        // Clear loading state
        profilesContainer.innerHTML = '';
        
        // Display profiles
        if (appState.profiles.length === 0) {
            profilesContainer.innerHTML = '<div class="card text-center"><h3>No matches found</h3><p>Try adjusting your filters to see more profiles.</p></div>';
            return;
        }
        
        appState.profiles.forEach(profile => {
            const profileCard = createProfileCard(profile);
            profilesContainer.appendChild(profileCard);
        });
        
        // Update count if on browse page
        const totalProfilesEl = document.getElementById('totalProfiles');
        if (totalProfilesEl) {
            totalProfilesEl.textContent = appState.profiles.length;
        }
        
    } catch (error) {
        console.error('Error loading profiles:', error);
        profilesContainer.innerHTML = '<div class="card text-center"><h3>Unable to load profiles</h3><p>Please check your internet connection and try again.</p><button onclick="loadProfiles()" class="btn btn-primary">Retry</button></div>';
    }
}

function getCurrentFilters() {
    // Get current filter values from the page
    const filters = {};
    
    const ageMin = document.getElementById('ageMin');
    const ageMax = document.getElementById('ageMax');
    
    if (ageMin && ageMin.value) filters.minAge = parseInt(ageMin.value);
    if (ageMax && ageMax.value) filters.maxAge = parseInt(ageMax.value);
    
    return filters;
}

function createProfileCard(profile) {
    const card = document.createElement('div');
    card.className = 'profile-card';
    
    // Handle both API photos and emoji fallbacks
    const photoElement = profile.photo && profile.photo.startsWith('http') ? 
        `<img src="${profile.photo}" alt="${profile.name}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 8px;">` : 
        `<div style="font-size: 4rem;">${profile.photo || '👤'}</div>`;
    
    // Create verification badge if verified
    const verifiedBadge = profile.verified ? 
        '<span style="position: absolute; top: 10px; right: 10px; background: #4caf50; color: white; padding: 2px 8px; border-radius: 12px; font-size: 0.75rem;">✓ Verified</span>' : '';
    
    // Create distance and compatibility info
    const extraInfo = profile.distance ? 
        `<div style="display: flex; justify-content: space-between; font-size: 0.85rem; color: var(--text-secondary); margin-bottom: 0.5rem;">
            <span>${profile.distance} miles away</span>
            ${profile.compatibility ? `<span>${profile.compatibility}% match</span>` : ''}
        </div>` : '';
    
    // Create interests tags
    const interestsTags = profile.interests ? 
        `<div style="display: flex; gap: 0.25rem; flex-wrap: wrap; margin-top: 0.5rem;">
            ${profile.interests.slice(0, 3).map(interest => 
                `<span style="background: var(--background-color); color: var(--primary-color); padding: 2px 8px; border-radius: 12px; font-size: 0.75rem;">${interest}</span>`
            ).join('')}
            ${profile.interests.length > 3 ? `<span style="color: var(--text-secondary); font-size: 0.75rem;">+${profile.interests.length - 3} more</span>` : ''}
        </div>` : '';
    
    card.innerHTML = `
        <div class="profile-image" style="position: relative;">
            ${photoElement}
            ${verifiedBadge}
            ${profile.isOnline ? '<div style="position: absolute; bottom: 10px; left: 10px; width: 12px; height: 12px; background: #4caf50; border-radius: 50%; border: 2px solid white;"></div>' : ''}
        </div>
        <div class="profile-info">
            <div class="profile-name">${profile.name}</div>
            <div class="profile-age">${profile.age} years old</div>
            ${extraInfo}
            <div class="profile-bio">${profile.bio}</div>
            ${interestsTags}
            ${profile.lastSeen ? `<div style="font-size: 0.8rem; color: var(--text-secondary); margin-top: 0.5rem;">${profile.lastSeen}</div>` : ''}
            <div class="profile-actions" style="margin-top: 1rem;">
                <button class="btn btn-secondary pass-btn" data-profile-id="${profile.id}">Pass</button>
                <button class="btn btn-primary like-btn" data-profile-id="${profile.id}">Like</button>
                <button class="btn btn-primary message-btn" data-profile-id="${profile.id}">Message</button>
            </div>
        </div>
    `;
    return card;
}

async function handleLike(profileId) {
    const profile = appState.profiles.find(p => p._id === profileId || p.id === profileId);
    if (!profile) return;
    
    try {
        // Show loading state on button
        const likeBtn = document.querySelector(`[data-profile-id="${profileId}"].like-btn`);
        if (likeBtn) {
            likeBtn.innerHTML = '<div class="loading"></div>';
            likeBtn.disabled = true;
        }
        
        // Call backend like API
        const result = await api.likeUser(profileId);
        
        if (result.isMatch) {
            showSuccess(`You liked ${profile.name}! It's a match! 💖`);
            // Show match modal if on browse page
            if (typeof showMatchModal === 'function') {
                showMatchModal(profile.name, result.match);
            }
            // Add to matches list
            if (result.match) {
                appState.matches.push(result.match);
            }
        } else {
            showSuccess(`You liked ${profile.name}!`);
        }
        
        // Remove from current profiles and reload
        appState.profiles = appState.profiles.filter(p => (p._id || p.id) !== profileId);
        loadProfiles();
        
    } catch (error) {
        console.error('Error liking profile:', error);
        showError('profileError', error.message || 'Unable to like profile. Please try again.');
        
        // Reset button state on error
        const likeBtn = document.querySelector(`[data-profile-id="${profileId}"].like-btn`);
        if (likeBtn) {
            likeBtn.innerHTML = '❤️';
            likeBtn.disabled = false;
        }
    }
}

async function handlePass(profileId) {
    const profile = appState.profiles.find(p => p._id === profileId || p.id === profileId);
    if (!profile) return;
    
    try {
        // Show loading state on button
        const passBtn = document.querySelector(`[data-profile-id="${profileId}"].pass-btn`);
        if (passBtn) {
            passBtn.innerHTML = '<div class="loading"></div>';
            passBtn.disabled = true;
        }
        
        // Call backend pass API
        await api.passUser(profileId);
        
        // Remove from current profiles and reload
        appState.profiles = appState.profiles.filter(p => (p._id || p.id) !== profileId);
        loadProfiles();
        
    } catch (error) {
        console.error('Error passing profile:', error);
        showError('profileError', error.message || 'Unable to pass on profile. Please try again.');
        
        // Reset button state on error
        const passBtn = document.querySelector(`[data-profile-id="${profileId}"].pass-btn`);
        if (passBtn) {
            passBtn.innerHTML = '❌';
            passBtn.disabled = false;
        }
    }
}

// Chat Functions
function handleSendMessage(e) {
    e.preventDefault();
    
    const messageInput = document.getElementById('messageInput');
    const messageText = messageInput.value.trim();
    
    if (!messageText || !appState.activeChat) return;

    const message = {
        id: Date.now(),
        text: messageText,
        sender: appState.currentUser.id,
        receiver: appState.activeChat,
        timestamp: new Date().toISOString()
    };

    // Add message to state
    if (!appState.messages[appState.activeChat]) {
        appState.messages[appState.activeChat] = [];
    }
    appState.messages[appState.activeChat].push(message);
    
    // Save to localStorage
    localStorage.setItem('messages', JSON.stringify(appState.messages));
    
    // Clear input and update UI
    messageInput.value = '';
    displayMessages();
}

function startChat(profileId) {
    appState.activeChat = parseInt(profileId);
    window.location.href = `messages.html?chat=${profileId}`;
}

function switchChat(userId) {
    appState.activeChat = parseInt(userId);
    displayMessages();
    
    // Update active chat UI
    document.querySelectorAll('.chat-contact').forEach(contact => {
        contact.classList.remove('active');
    });
    document.querySelector(`[data-user-id="${userId}"]`).classList.add('active');
}

function displayMessages() {
    const messagesContainer = document.getElementById('messagesContainer');
    if (!messagesContainer || !appState.activeChat) return;

    const messages = appState.messages[appState.activeChat] || [];
    
    messagesContainer.innerHTML = '';
    
    messages.forEach(message => {
        const messageEl = document.createElement('div');
        messageEl.className = `message ${message.sender === appState.currentUser.id ? 'sent' : 'received'}`;
        messageEl.textContent = message.text;
        messagesContainer.appendChild(messageEl);
    });

    // Scroll to bottom
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
}

// Utility Functions
function validateEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

function showError(fieldId, message) {
    const field = document.getElementById(fieldId);
    const errorEl = field.parentElement.querySelector('.error-message') || document.createElement('div');
    
    errorEl.className = 'error-message';
    errorEl.textContent = message;
    
    if (!field.parentElement.querySelector('.error-message')) {
        field.parentElement.appendChild(errorEl);
    }
    
    field.classList.add('error');
    
    // Remove error after 5 seconds
    setTimeout(() => {
        field.classList.remove('error');
        errorEl.remove();
    }, 5000);
}

function showSuccess(message) {
    // Create or update success message
    let successEl = document.getElementById('successMessage');
    if (!successEl) {
        successEl = document.createElement('div');
        successEl.id = 'successMessage';
        successEl.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: #4caf50;
            color: white;
            padding: 1rem 1.5rem;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.15);
            z-index: 1000;
            font-weight: 500;
        `;
        document.body.appendChild(successEl);
    }
    
    successEl.textContent = message;
    successEl.style.display = 'block';
    
    // Remove after 3 seconds
    setTimeout(() => {
        successEl.style.display = 'none';
    }, 3000);
}

function updateAuthUI() {
    const authButtons = document.querySelector('.nav-buttons');
    if (!authButtons) return;

    if (appState.currentUser) {
        authButtons.innerHTML = `
            <a href="profile.html" class="btn btn-secondary">Profile</a>
            <button onclick="logout()" class="btn btn-primary">Logout</button>
        `;
    }
}

async function logout() {
    try {
        // Call backend logout API
        if (window.api) {
            await api.logout();
        }
        
        // Disconnect socket
        if (window.socketManager) {
            socketManager.disconnect();
        }
        
        // Clear local state
        appState.currentUser = null;
        localStorage.removeItem('currentUser');
        localStorage.removeItem('authToken');
        
        // Redirect to home
        window.location.href = 'index.html';
    } catch (error) {
        console.error('Logout error:', error);
        // Force logout even if API call fails
        appState.currentUser = null;
        localStorage.clear();
        window.location.href = 'index.html';
    }
}

function toggleMobileMenu() {
    const navLinks = document.querySelector('.nav-links');
    navLinks.classList.toggle('mobile-open');
}

// Page-specific initializations
function initializePage() {
    const currentPage = window.location.pathname.split('/').pop();
    
    switch(currentPage) {
        case 'browse.html':
            loadProfiles();
            break;
        case 'messages.html':
            initializeChat();
            break;
        case 'profile.html':
            loadUserProfile();
            break;
        case 'edit-profile.html':
            loadEditProfileForm();
            break;
    }
}

function initializeChat() {
    // Get chat ID from URL params
    const urlParams = new URLSearchParams(window.location.search);
    const chatId = urlParams.get('chat');
    
    if (chatId) {
        appState.activeChat = parseInt(chatId);
        displayMessages();
    }
}

function loadUserProfile() {
    if (!appState.currentUser) {
        window.location.href = 'login.html';
        return;
    }
    
    // Populate profile information
    const profileElements = {
        name: document.getElementById('profileName'),
        age: document.getElementById('profileAge'),
        bio: document.getElementById('profileBio')
    };
    
    if (profileElements.name) profileElements.name.textContent = appState.currentUser.name;
    if (profileElements.age) profileElements.age.textContent = `${appState.currentUser.age} years old`;
    if (profileElements.bio) profileElements.bio.textContent = appState.currentUser.bio;
}

function loadEditProfileForm() {
    if (!appState.currentUser) {
        window.location.href = 'login.html';
        return;
    }
    
    // Populate form with current user data
    const form = document.getElementById('editProfileForm');
    if (form) {
        form.name.value = appState.currentUser.name || '';
        form.age.value = appState.currentUser.age || '';
        form.bio.value = appState.currentUser.bio || '';
        form.interests.value = appState.currentUser.interests ? appState.currentUser.interests.join(', ') : '';
    }
}

// Initialize page-specific functionality
document.addEventListener('DOMContentLoaded', initializePage);

// Export functions for global access
window.logout = logout;