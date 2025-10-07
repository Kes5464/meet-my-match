// API Integration for Meet Your Age Dating Site
// Using RandomUser.me API for realistic user data

class DatingAPI {
    constructor() {
        this.baseURL = 'https://randomuser.me/api/';
        this.cache = new Map();
        this.quotaData = {
            isActive: localStorage.getItem('quotaData') ? JSON.parse(localStorage.getItem('quotaData')) : null
        };
    }

    // Generate realistic dating profiles using RandomUser API
    async fetchProfiles(count = 10, filters = {}) {
        try {
            // Check cache first
            const cacheKey = `profiles_${count}_${JSON.stringify(filters)}`;
            if (this.cache.has(cacheKey)) {
                return this.cache.get(cacheKey);
            }

            const params = new URLSearchParams({
                results: count,
                inc: 'name,email,dob,location,phone,picture,nat,login',
                noinfo: 'true'
            });

            // Apply gender filter if specified
            if (filters.gender) {
                params.append('gender', filters.gender);
            }

            // Apply nationality filter if specified  
            if (filters.nationality) {
                params.append('nat', filters.nationality);
            }

            const response = await fetch(`${this.baseURL}?${params}`);
            
            if (!response.ok) {
                throw new Error(`API request failed: ${response.status}`);
            }

            const data = await response.json();
            const profiles = this.transformToDateProfiles(data.results, filters);

            // Cache the results
            this.cache.set(cacheKey, profiles);
            
            return profiles;
        } catch (error) {
            console.error('Error fetching profiles:', error);
            // Fallback to local sample data
            return this.getFallbackProfiles(count);
        }
    }

    // Transform RandomUser data to our dating profile format
    transformToDateProfiles(users, filters = {}) {
        return users.map((user, index) => {
            const age = user.dob.age;
            
            // Skip if age doesn't match filter
            if (filters.minAge && age < filters.minAge) return null;
            if (filters.maxAge && age > filters.maxAge) return null;

            const profile = {
                id: Date.now() + index,
                name: `${user.name.first} ${user.name.last}`,
                age: age,
                email: user.email,
                location: `${user.location.city}, ${user.location.state}`,
                photo: user.picture.large,
                photoMedium: user.picture.medium,
                photoThumb: user.picture.thumbnail,
                bio: this.generateBio(user),
                interests: this.generateInterests(),
                lastSeen: this.generateLastSeen(),
                verified: Math.random() > 0.3, // 70% verified
                distance: Math.floor(Math.random() * 50) + 1, // 1-50 miles
                compatibility: Math.floor(Math.random() * 30) + 70, // 70-99% compatibility
                phone: user.phone,
                isOnline: Math.random() > 0.7, // 30% online
                joinDate: new Date(user.registered?.date || Date.now() - Math.random() * 365 * 24 * 60 * 60 * 1000).toLocaleDateString()
            };

            return profile;
        }).filter(profile => profile !== null);
    }

    // Generate realistic bio based on user data
    generateBio(user) {
        const bios = [
            `Love exploring new places and trying different cuisines. Originally from ${user.location.city}, but always up for an adventure! Looking for someone to share life's experiences with.`,
            `Passionate about fitness, music, and good conversations. I enjoy weekend hiking trips and cozy movie nights. Let's see where this journey takes us!`,
            `Professional by day, adventurer by weekend. I love traveling, reading, and discovering hidden gems in the city. Seeking genuine connections and meaningful conversations.`,
            `Life's too short for boring dates! I'm into photography, cooking, and spontaneous road trips. Looking for someone who shares my enthusiasm for life.`,
            `Outdoor enthusiast who loves camping, cycling, and beach walks. When I'm not exploring nature, you'll find me trying new restaurants or binge-watching series.`,
            `Yoga instructor and foodie looking for someone who appreciates both inner peace and great pizza. Love laughing, learning, and living in the moment.`,
            `Tech professional with a creative side. I paint, play guitar, and love live music. Seeking someone who values both ambition and work-life balance.`,
            `Dog lover, book enthusiast, and amateur chef. I believe in kindness, authenticity, and the power of a good sense of humor. Ready for a real connection!`
        ];
        
        return bios[Math.floor(Math.random() * bios.length)];
    }

    // Generate random interests
    generateInterests() {
        const allInterests = [
            'hiking', 'travel', 'cooking', 'music', 'photography', 'fitness', 'yoga', 'reading',
            'movies', 'art', 'dancing', 'swimming', 'cycling', 'camping', 'wine tasting', 'gaming',
            'gardening', 'meditation', 'volunteering', 'concerts', 'theater', 'museums', 'beaches',
            'skiing', 'surfing', 'rock climbing', 'kayaking', 'fishing', 'board games', 'trivia'
        ];
        
        const numberOfInterests = Math.floor(Math.random() * 6) + 3; // 3-8 interests
        const selectedInterests = [];
        
        while (selectedInterests.length < numberOfInterests) {
            const randomInterest = allInterests[Math.floor(Math.random() * allInterests.length)];
            if (!selectedInterests.includes(randomInterest)) {
                selectedInterests.push(randomInterest);
            }
        }
        
        return selectedInterests;
    }

    // Generate last seen time
    generateLastSeen() {
        const options = [
            'Online now',
            'Active 5 minutes ago',
            'Active 1 hour ago',
            'Active 2 hours ago',
            'Active today',
            'Active yesterday',
            'Active this week'
        ];
        
        return options[Math.floor(Math.random() * options.length)];
    }

    // Fallback profiles if API fails
    getFallbackProfiles(count) {
        const fallbackProfiles = [
            {
                id: 1,
                name: 'Sarah Johnson',
                age: 28,
                bio: 'Love hiking, reading, and trying new restaurants. Looking for genuine connections.',
                interests: ['hiking', 'reading', 'cooking'],
                photo: '👩‍🦰',
                location: 'San Francisco, CA',
                distance: 5,
                compatibility: 92,
                lastSeen: 'Online now',
                verified: true
            },
            {
                id: 2,
                name: 'Mike Chen',
                age: 32,
                bio: 'Software engineer by day, guitarist by night. Enjoy traveling and music.',
                interests: ['music', 'travel', 'technology'],
                photo: '👨‍💻',
                location: 'Austin, TX',
                distance: 12,
                compatibility: 88,
                lastSeen: 'Active 1 hour ago',
                verified: true
            }
        ];
        
        return fallbackProfiles.slice(0, count);
    }

    // Fetch messages for chat (simulated)
    async fetchMessages(userId) {
        // This would typically fetch from a real chat API
        const sampleMessages = [
            { id: 1, text: "Hey! Thanks for the like! 😊", sender: userId, timestamp: new Date() },
            { id: 2, text: "I love your profile! We seem to have a lot in common.", sender: 'user', timestamp: new Date() }
        ];
        
        return sampleMessages;
    }

    // Send a message (simulated)
    async sendMessage(userId, message) {
        // Simulate API delay
        await new Promise(resolve => setTimeout(resolve, 500));
        
        // Auto-generate response after a delay
        setTimeout(() => {
            const responses = [
                "That's really interesting!",
                "I totally agree with you!",
                "Tell me more about that!",
                "That sounds like fun!",
                "I'd love to hear more about your experiences.",
                "You seem like a really genuine person!"
            ];
            
            const response = {
                id: Date.now(),
                text: responses[Math.random() * responses.length | 0],
                sender: userId,
                timestamp: new Date()
            };
            
            // Trigger custom event to update UI
            window.dispatchEvent(new CustomEvent('newMessage', { detail: response }));
        }, 2000 + Math.random() * 3000); // 2-5 second delay
        
        return { success: true, id: Date.now() };
    }

    // Get match suggestions based on preferences
    async getMatches(preferences = {}) {
        const filters = {
            minAge: preferences.minAge || 18,
            maxAge: preferences.maxAge || 65,
            gender: preferences.gender || null,
            nationality: preferences.nationality || null
        };
        
        return this.fetchProfiles(20, filters);
    }

    // Like a profile
    async likeProfile(profileId) {
        // Simulate API call
        await new Promise(resolve => setTimeout(resolve, 300));
        
        // 60% chance of match
        const isMatch = Math.random() > 0.4;
        
        return {
            success: true,
            match: isMatch,
            profileId: profileId
        };
    }

    // Check API quota/rate limits
    checkQuota() {
        const now = Date.now();
        const oneHour = 60 * 60 * 1000;
        
        if (!this.quotaData.isActive || now - this.quotaData.lastReset > oneHour) {
            this.quotaData = {
                isActive: true,
                requests: 0,
                limit: 100, // RandomUser allows 100 requests per hour for free
                lastReset: now
            };
            localStorage.setItem('quotaData', JSON.stringify(this.quotaData.isActive));
        }
        
        return {
            remaining: this.quotaData.limit - this.quotaData.requests,
            limit: this.quotaData.limit,
            resetTime: new Date(this.quotaData.lastReset + oneHour)
        };
    }
}

// Initialize API
const datingAPI = new DatingAPI();

// Export for use in main app
window.datingAPI = datingAPI;