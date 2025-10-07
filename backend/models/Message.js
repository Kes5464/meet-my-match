const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
    match: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Match',
        required: true
    },
    
    sender: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    
    receiver: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    
    content: {
        type: String,
        required: [true, 'Message content is required'],
        trim: true,
        maxlength: [1000, 'Message cannot exceed 1000 characters']
    },
    
    messageType: {
        type: String,
        enum: ['text', 'image', 'gif', 'system'],
        default: 'text'
    },
    
    // Message status
    status: {
        type: String,
        enum: ['sent', 'delivered', 'read'],
        default: 'sent'
    },
    
    // Timestamps
    readAt: Date,
    deliveredAt: Date,
    
    // Soft delete
    isDeleted: {
        type: Boolean,
        default: false
    },
    deletedAt: Date,
    deletedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    
    // Message reactions (for future feature)
    reactions: [{
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        },
        reaction: {
            type: String,
            enum: ['like', 'love', 'laugh', 'wow', 'sad', 'angry']
        },
        createdAt: {
            type: Date,
            default: Date.now
        }
    }],
    
    // Reply to another message (for future feature)
    replyTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Message'
    }
}, {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
});

// Indexes
messageSchema.index({ match: 1, createdAt: -1 });
messageSchema.index({ sender: 1 });
messageSchema.index({ receiver: 1 });
messageSchema.index({ status: 1 });
messageSchema.index({ isDeleted: 1 });

// Pre-save middleware to set deliveredAt
messageSchema.pre('save', function(next) {
    if (this.isNew) {
        this.deliveredAt = new Date();
        this.status = 'delivered';
    }
    next();
});

// Instance method to mark as read
messageSchema.methods.markAsRead = function() {
    if (this.status !== 'read') {
        this.status = 'read';
        this.readAt = new Date();
        return this.save();
    }
    return Promise.resolve(this);
};

// Instance method to soft delete
messageSchema.methods.softDelete = function(deletedBy) {
    this.isDeleted = true;
    this.deletedAt = new Date();
    this.deletedBy = deletedBy;
    return this.save();
};

// Static method to get messages for a match
messageSchema.statics.getMatchMessages = function(matchId, options = {}) {
    const { limit = 50, skip = 0, sort = { createdAt: 1 } } = options;
    
    return this.find({
        match: matchId,
        isDeleted: false
    })
    .populate('sender', 'name photos')
    .populate('receiver', 'name photos')
    .sort(sort)
    .limit(limit)
    .skip(skip);
};

// Static method to get unread message count for user
messageSchema.statics.getUnreadCount = function(userId) {
    return this.countDocuments({
        receiver: userId,
        status: { $ne: 'read' },
        isDeleted: false
    });
};

// Static method to mark all messages as read in a match for a user
messageSchema.statics.markMatchMessagesAsRead = function(matchId, userId) {
    return this.updateMany({
        match: matchId,
        receiver: userId,
        status: { $ne: 'read' },
        isDeleted: false
    }, {
        status: 'read',
        readAt: new Date()
    });
};

module.exports = mongoose.model('Message', messageSchema);