const mongoose = require('mongoose');

const matchSchema = new mongoose.Schema({
    users: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    }],
    
    // Match metadata
    matchedAt: {
        type: Date,
        default: Date.now
    },
    
    // Match status
    status: {
        type: String,
        enum: ['active', 'unmatched', 'blocked'],
        default: 'active'
    },
    
    // Who initiated the match (first person to like)
    initiatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    
    // Compatibility score when matched
    compatibilityScore: {
        type: Number,
        min: 0,
        max: 100
    },
    
    // Last interaction timestamp
    lastActivity: {
        type: Date,
        default: Date.now
    },
    
    // Message count for quick reference
    messageCount: {
        type: Number,
        default: 0
    },
    
    // Whether either user has viewed the match
    viewedBy: [{
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        viewedAt: {
            type: Date,
            default: Date.now
        }
    }],
    
    // Unmatch/block information
    unmatchedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    unmatchedAt: Date,
    unmatchReason: String
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Indexes
matchSchema.index({ users: 1 });
matchSchema.index({ matchedAt: -1 });
matchSchema.index({ status: 1 });
matchSchema.index({ lastActivity: -1 });

// Ensure users array has exactly 2 users
matchSchema.pre('save', function(next) {
    if (this.users.length !== 2) {
        return next(new Error('A match must have exactly 2 users'));
    }
    
    // Ensure users are unique
    const user1 = this.users[0].toString();
    const user2 = this.users[1].toString();
    
    if (user1 === user2) {
        return next(new Error('A user cannot match with themselves'));
    }
    
    next();
});

// Virtual to get the other user in the match
matchSchema.methods.getOtherUser = function(currentUserId) {
    return this.users.find(userId => userId.toString() !== currentUserId.toString());
};

// Static method to find match between two users
matchSchema.statics.findBetweenUsers = function(userId1, userId2) {
    return this.findOne({
        users: { $all: [userId1, userId2] },
        status: 'active'
    });
};

// Static method to get user's matches
matchSchema.statics.getUserMatches = function(userId, options = {}) {
    const { limit = 20, skip = 0, sort = { lastActivity: -1 } } = options;
    
    return this.find({
        users: userId,
        status: 'active'
    })
    .populate('users', 'name age photos bio lastSeen')
    .sort(sort)
    .limit(limit)
    .skip(skip);
};

module.exports = mongoose.model('Match', matchSchema);