const express = require('express');
const { body, validationResult } = require('express-validator');
const Message = require('../models/Message');
const Match = require('../models/Match');
const { auth } = require('../middleware/auth');

const router = express.Router();

// @route   POST /api/messages
// @desc    Send a message
// @access  Private
router.post('/', [
    auth,
    body('matchId').isMongoId().withMessage('Invalid match ID'),
    body('content').trim().isLength({ min: 1, max: 1000 }).withMessage('Message must be between 1 and 1000 characters')
], async (req, res) => {
    try {
        // Check for validation errors
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                error: 'Validation failed',
                details: errors.array()
            });
        }

        const { matchId, content } = req.body;
        const senderId = req.user._id;

        // Verify match exists and user is part of it
        const match = await Match.findById(matchId);
        if (!match) {
            return res.status(404).json({
                error: 'Match not found',
                message: 'The requested match does not exist'
            });
        }

        const isUserInMatch = match.users.some(userId => 
            userId.toString() === senderId.toString()
        );

        if (!isUserInMatch) {
            return res.status(403).json({
                error: 'Access denied',
                message: 'You are not part of this match'
            });
        }

        // Check if match is still active
        if (match.status !== 'active') {
            return res.status(400).json({
                error: 'Invalid match status',
                message: 'You cannot send messages to this match'
            });
        }

        // Create message
        const message = new Message({
            match: matchId,
            sender: senderId,
            content: content.trim()
        });

        await message.save();

        // Populate message with sender info
        await message.populate('sender', 'name photos');

        // Update match with last message info
        match.lastMessage = message._id;
        match.lastMessageAt = new Date();
        await match.save();

        res.status(201).json({
            message,
            success: true
        });

    } catch (error) {
        console.error('Send message error:', error);
        res.status(500).json({
            error: 'Server error',
            message: 'Failed to send message'
        });
    }
});

// @route   GET /api/messages/:matchId
// @desc    Get messages for a match
// @access  Private
router.get('/:matchId', auth, async (req, res) => {
    try {
        const { matchId } = req.params;
        const { page = 1, limit = 50 } = req.query;

        // Verify match exists and user is part of it
        const match = await Match.findById(matchId);
        if (!match) {
            return res.status(404).json({
                error: 'Match not found',
                message: 'The requested match does not exist'
            });
        }

        const isUserInMatch = match.users.some(userId => 
            userId.toString() === req.user._id.toString()
        );

        if (!isUserInMatch) {
            return res.status(403).json({
                error: 'Access denied',
                message: 'You are not part of this match'
            });
        }

        // Get messages with pagination (most recent first)
        const skip = (page - 1) * limit;
        const messages = await Message.find({ match: matchId })
            .populate('sender', 'name photos')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(parseInt(limit));

        // Mark messages as read by current user
        await Message.updateMany(
            {
                match: matchId,
                sender: { $ne: req.user._id },
                readBy: { $not: { $elemMatch: { user: req.user._id } } }
            },
            {
                $push: {
                    readBy: {
                        user: req.user._id,
                        readAt: new Date()
                    }
                }
            }
        );

        // Reverse to show oldest first
        const orderedMessages = messages.reverse();

        res.json({
            messages: orderedMessages,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                hasMore: messages.length === parseInt(limit)
            }
        });

    } catch (error) {
        console.error('Get messages error:', error);
        res.status(500).json({
            error: 'Server error',
            message: 'Failed to fetch messages'
        });
    }
});

// @route   GET /api/messages/conversations
// @desc    Get all conversations for a user
// @access  Private
router.get('/', auth, async (req, res) => {
    try {
        const { page = 1, limit = 20 } = req.query;

        // Find all matches for the user
        const matches = await Match.find({
            users: req.user._id,
            status: 'active'
        })
        .populate('users', 'name age photos lastSeen')
        .populate('lastMessage')
        .sort({ lastMessageAt: -1 })
        .skip((page - 1) * limit)
        .limit(parseInt(limit));

        // Transform matches to conversation format
        const conversations = await Promise.all(matches.map(async (match) => {
            const otherUser = match.getOtherUser(req.user._id);
            
            // Get unread message count
            const unreadCount = await Message.countDocuments({
                match: match._id,
                sender: { $ne: req.user._id },
                readBy: { $not: { $elemMatch: { user: req.user._id } } }
            });

            return {
                matchId: match._id,
                otherUser,
                lastMessage: match.lastMessage,
                lastMessageAt: match.lastMessageAt,
                unreadCount,
                createdAt: match.createdAt
            };
        }));

        res.json({
            conversations,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                hasMore: conversations.length === parseInt(limit)
            }
        });

    } catch (error) {
        console.error('Get conversations error:', error);
        res.status(500).json({
            error: 'Server error',
            message: 'Failed to fetch conversations'
        });
    }
});

// @route   PUT /api/messages/:messageId/read
// @desc    Mark a message as read
// @access  Private
router.put('/:messageId/read', auth, async (req, res) => {
    try {
        const { messageId } = req.params;

        const message = await Message.findById(messageId);
        if (!message) {
            return res.status(404).json({
                error: 'Message not found',
                message: 'The requested message does not exist'
            });
        }

        // Check if user is part of the match
        const match = await Match.findById(message.match);
        const isUserInMatch = match.users.some(userId => 
            userId.toString() === req.user._id.toString()
        );

        if (!isUserInMatch) {
            return res.status(403).json({
                error: 'Access denied',
                message: 'You are not part of this conversation'
            });
        }

        // Check if already marked as read by this user
        const alreadyRead = message.readBy.some(read => 
            read.user.toString() === req.user._id.toString()
        );

        if (!alreadyRead) {
            message.readBy.push({
                user: req.user._id,
                readAt: new Date()
            });
            await message.save();
        }

        res.json({
            message: 'Message marked as read',
            success: true
        });

    } catch (error) {
        console.error('Mark message as read error:', error);
        res.status(500).json({
            error: 'Server error',
            message: 'Failed to mark message as read'
        });
    }
});

// @route   DELETE /api/messages/:messageId
// @desc    Delete a message (only sender can delete)
// @access  Private
router.delete('/:messageId', auth, async (req, res) => {
    try {
        const { messageId } = req.params;

        const message = await Message.findById(messageId);
        if (!message) {
            return res.status(404).json({
                error: 'Message not found',
                message: 'The requested message does not exist'
            });
        }

        // Only sender can delete their own message
        if (message.sender.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                error: 'Access denied',
                message: 'You can only delete your own messages'
            });
        }

        // Soft delete - mark as deleted instead of removing
        message.isDeleted = true;
        message.deletedAt = new Date();
        await message.save();

        res.json({
            message: 'Message deleted successfully',
            success: true
        });

    } catch (error) {
        console.error('Delete message error:', error);
        res.status(500).json({
            error: 'Server error',
            message: 'Failed to delete message'
        });
    }
});

// @route   GET /api/messages/unread-count
// @desc    Get total unread message count for user
// @access  Private
router.get('/unread-count', auth, async (req, res) => {
    try {
        // Get all matches for user
        const userMatches = await Match.find({
            users: req.user._id,
            status: 'active'
        }).select('_id');

        const matchIds = userMatches.map(match => match._id);

        // Count unread messages across all matches
        const unreadCount = await Message.countDocuments({
            match: { $in: matchIds },
            sender: { $ne: req.user._id },
            readBy: { $not: { $elemMatch: { user: req.user._id } } },
            isDeleted: { $ne: true }
        });

        res.json({
            unreadCount
        });

    } catch (error) {
        console.error('Get unread count error:', error);
        res.status(500).json({
            error: 'Server error',
            message: 'Failed to fetch unread count'
        });
    }
});

module.exports = router;