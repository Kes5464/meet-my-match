const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const validator = require('validator');

const userSchema = new mongoose.Schema({
    // Basic Information
    email: {
        type: String,
        required: [true, 'Email is required'],
        unique: true,
        lowercase: true,
        validate: [validator.isEmail, 'Please provide a valid email']
    },
    password: {
        type: String,
        required: [true, 'Password is required'],
        minlength: [6, 'Password must be at least 6 characters long'],
        select: false // Don't include password in queries by default
    },
    
    // Profile Information
    name: {
        type: String,
        required: [true, 'Name is required'],
        trim: true,
        maxlength: [50, 'Name cannot exceed 50 characters']
    },
    age: {
        type: Number,
        required: [true, 'Age is required'],
        min: [18, 'Must be at least 18 years old'],
        max: [100, 'Age cannot exceed 100']
    },
    gender: {
        type: String,
        enum: ['male', 'female', 'other'],
        required: [true, 'Gender is required']
    },
    bio: {
        type: String,
        maxlength: [500, 'Bio cannot exceed 500 characters'],
        trim: true
    },
    
    // Location
    location: {
        city: {
            type: String,
            trim: true
        },
        state: {
            type: String,
            trim: true
        },
        country: {
            type: String,
            trim: true,
            default: 'United States'
        },
        coordinates: {
            latitude: Number,
            longitude: Number
        }
    },
    
    // Photos
    photos: [{
        url: String,
        filename: String,
        isPrimary: {
            type: Boolean,
            default: false
        },
        uploadedAt: {
            type: Date,
            default: Date.now
        }
    }],
    
    // Interests and Preferences
    interests: [String],
    lookingFor: {
        type: String,
        enum: ['serious', 'casual', 'friendship', 'open'],
        default: 'open'
    },
    agePreference: {
        min: {
            type: Number,
            min: 18,
            max: 100
        },
        max: {
            type: Number,
            min: 18,
            max: 100
        }
    },
    genderPreference: [{
        type: String,
        enum: ['male', 'female', 'other']
    }],
    maxDistance: {
        type: Number,
        default: 50, // miles
        min: 1,
        max: 500
    },
    
    // Additional Profile Info
    education: {
        type: String,
        enum: ['high-school', 'some-college', 'bachelors', 'masters', 'doctorate', 'other']
    },
    occupation: {
        type: String,
        trim: true,
        maxlength: [100, 'Occupation cannot exceed 100 characters']
    },
    smoking: {
        type: String,
        enum: ['never', 'occasionally', 'regularly', 'prefer-not-to-say']
    },
    drinking: {
        type: String,
        enum: ['never', 'occasionally', 'regularly', 'prefer-not-to-say']
    },
    
    // Account Status
    isVerified: {
        type: Boolean,
        default: false
    },
    isActive: {
        type: Boolean,
        default: true
    },
    isPremium: {
        type: Boolean,
        default: false
    },
    
    // Privacy Settings
    profileVisibility: {
        type: String,
        enum: ['everyone', 'matches-only', 'hidden'],
        default: 'everyone'
    },
    showOnlineStatus: {
        type: Boolean,
        default: true
    },
    emailNotifications: {
        type: Boolean,
        default: true
    },
    
    // Activity Tracking
    lastSeen: {
        type: Date,
        default: Date.now
    },
    profileViews: {
        type: Number,
        default: 0
    },
    
    // Actions
    likes: [{ 
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        createdAt: {
            type: Date,
            default: Date.now
        }
    }],
    passes: [{
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        createdAt: {
            type: Date,
            default: Date.now
        }
    }],
    
    // Security
    loginAttempts: {
        type: Number,
        default: 0
    },
    lockUntil: Date,
    passwordResetToken: String,
    passwordResetExpires: Date,
    emailVerificationToken: String,
    emailVerificationExpires: Date
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Indexes for better performance
userSchema.index({ email: 1 });
userSchema.index({ location: 1 });
userSchema.index({ age: 1 });
userSchema.index({ gender: 1 });
userSchema.index({ isActive: 1 });
userSchema.index({ 'location.coordinates': '2dsphere' });

// Virtual for age calculation (if birthdate is used instead of age)
userSchema.virtual('primaryPhoto').get(function() {
    const primaryPhoto = this.photos.find(photo => photo.isPrimary);
    return primaryPhoto ? primaryPhoto.url : null;
});

// Virtual for full name or display name
userSchema.virtual('displayName').get(function() {
    return this.name;
});

// Pre-save middleware to hash password
userSchema.pre('save', async function(next) {
    // Only hash the password if it has been modified (or is new)
    if (!this.isModified('password')) return next();
    
    try {
        // Hash password with cost of 12
        const salt = await bcrypt.genSalt(12);
        this.password = await bcrypt.hash(this.password, salt);
        next();
    } catch (error) {
        next(error);
    }
});

// Pre-save middleware to set primary photo
userSchema.pre('save', function(next) {
    // If no primary photo is set and there are photos, make the first one primary
    if (this.photos.length > 0 && !this.photos.some(photo => photo.isPrimary)) {
        this.photos[0].isPrimary = true;
    }
    next();
});

// Instance method to check password
userSchema.methods.comparePassword = async function(candidatePassword) {
    try {
        return await bcrypt.compare(candidatePassword, this.password);
    } catch (error) {
        throw new Error('Password comparison failed');
    }
};

// Instance method to check if user is locked
userSchema.methods.isLocked = function() {
    return !!(this.lockUntil && this.lockUntil > Date.now());
};

// Instance method to increment login attempts
userSchema.methods.incLoginAttempts = function() {
    // If we have a previous lock that has expired, restart at 1
    if (this.lockUntil && this.lockUntil < Date.now()) {
        return this.updateOne({
            $unset: { lockUntil: 1 },
            $set: { loginAttempts: 1 }
        });
    }
    
    const updates = { $inc: { loginAttempts: 1 } };
    
    // If we're at max attempts and it's not locked, lock the account
    if (this.loginAttempts + 1 >= 5 && !this.isLocked()) {
        updates.$set = { lockUntil: Date.now() + 2 * 60 * 60 * 1000 }; // 2 hours
    }
    
    return this.updateOne(updates);
};

// Instance method to get match compatibility
userSchema.methods.getCompatibilityWith = function(otherUser) {
    let score = 0;
    let factors = 0;
    
    // Age compatibility (within preference range)
    if (this.agePreference.min && this.agePreference.max) {
        if (otherUser.age >= this.agePreference.min && otherUser.age <= this.agePreference.max) {
            score += 20;
        }
        factors += 20;
    }
    
    // Gender preference compatibility
    if (this.genderPreference.includes(otherUser.gender)) {
        score += 20;
    }
    factors += 20;
    
    // Shared interests
    const sharedInterests = this.interests.filter(interest => 
        otherUser.interests.includes(interest)
    );
    const interestScore = Math.min((sharedInterests.length / Math.max(this.interests.length, 1)) * 30, 30);
    score += interestScore;
    factors += 30;
    
    // Looking for compatibility
    if (this.lookingFor === otherUser.lookingFor || 
        this.lookingFor === 'open' || 
        otherUser.lookingFor === 'open') {
        score += 15;
    }
    factors += 15;
    
    // Education level compatibility
    if (this.education && otherUser.education && this.education === otherUser.education) {
        score += 10;
    }
    factors += 10;
    
    // Lifestyle compatibility (smoking/drinking)
    if (this.smoking === otherUser.smoking) score += 2.5;
    if (this.drinking === otherUser.drinking) score += 2.5;
    factors += 5;
    
    return Math.round((score / factors) * 100);
};

// Static method to find potential matches
userSchema.statics.findPotentialMatches = function(userId, preferences = {}) {
    const query = {
        _id: { $ne: userId },
        isActive: true,
        [`likes.userId`]: { $ne: userId },
        [`passes.userId`]: { $ne: userId }
    };
    
    // Apply filters based on user preferences
    if (preferences.ageMin) query.age = { $gte: preferences.ageMin };
    if (preferences.ageMax) query.age = { ...query.age, $lte: preferences.ageMax };
    if (preferences.gender) query.gender = preferences.gender;
    
    return this.find(query).limit(20);
};

module.exports = mongoose.model('User', userSchema);