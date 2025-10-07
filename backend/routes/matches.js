const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Match = require('../models/Match');
const { auth } = require('../middleware/auth');

const router = express.Router();

// @route   POST /api/matches/like
// @desc    Like a user
// @access  Private
router.post('/like', [
    auth,
    body('userId').isMongoId().withMessage('Invalid user ID')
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

        const { userId } = req.body;
        const currentUserId = req.user._id;

        // Can't like yourself
        if (userId === currentUserId.toString()) {
            return res.status(400).json({
                error: 'Invalid action',
                message: 'You cannot like yourself'
            });
        }

        // Check if target user exists and is active
        const targetUser = await User.findById(userId);
        if (!targetUser || !targetUser.isActive) {
            return res.status(404).json({
                error: 'User not found',
                message: 'The user you are trying to like does not exist or is inactive'
            });
        }

        // Check if already liked
        const alreadyLiked = req.user.likes.some(like => like.userId.toString() === userId);
        if (alreadyLiked) {
            return res.status(400).json({
                error: 'Already liked',
                message: 'You have already liked this user'
            });
        }

        // Add like to current user
        await User.findByIdAndUpdate(currentUserId, {
            $push: {
                likes: {
                    userId: userId,
                    createdAt: new Date()
                }
            },
            // Remove from passes if previously passed
            $pull: {
                passes: { userId: userId }
            }
        });

        // Check if target user has also liked current user (mutual like = match)
        const targetUserLikedBack = targetUser.likes.some(like => 
            like.userId.toString() === currentUserId.toString()
        );

        let isMatch = false;
        let match = null;

        if (targetUserLikedBack) {
            // Create match
            const compatibility = req.user.getCompatibilityWith(targetUser);
            
            match = new Match({
                users: [currentUserId, userId],
                initiatedBy: currentUserId,
                compatibilityScore: compatibility
            });

            await match.save();
            
            // Populate match with user data
            await match.populate('users', 'name age photos bio lastSeen');
            
            isMatch = true;
        }

        res.json({
            message: isMatch ? 'It\'s a match!' : 'Like sent successfully',
            isMatch,
            match: isMatch ? match : null
        });

    } catch (error) {
        console.error('Like user error:', error);
        res.status(500).json({
            error: 'Server error',
            message: 'Failed to like user'
        });
    }
});

// @route   POST /api/matches/pass
// @desc    Pass on a user
// @access  Private
router.post('/pass', [
    auth,
    body('userId').isMongoId().withMessage('Invalid user ID')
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

        const { userId } = req.body;
        const currentUserId = req.user._id;

        // Can't pass on yourself
        if (userId === currentUserId.toString()) {
            return res.status(400).json({
                error: 'Invalid action',
                message: 'You cannot pass on yourself'
            });
        }

        // Check if already passed
        const alreadyPassed = req.user.passes.some(pass => pass.userId.toString() === userId);
        if (alreadyPassed) {
            return res.status(400).json({
                error: 'Already passed',
                message: 'You have already passed on this user'
            });
        }

        // Add pass to current user
        await User.findByIdAndUpdate(currentUserId, {
            $push: {
                passes: {
                    userId: userId,
                    createdAt: new Date()
                }
            },
            // Remove from likes if previously liked
            $pull: {
                likes: { userId: userId }
            }
        });

        res.json({
            message: 'Passed successfully'
        });

    } catch (error) {
        console.error('Pass user error:', error);
        res.status(500).json({
            error: 'Server error',
            message: 'Failed to pass on user'
        });
    }
});

// @route   GET /api/matches
// @desc    Get user's matches
// @access  Private
router.get('/', auth, async (req, res) => {
    try {
        const { page = 1, limit = 20 } = req.query;
        const skip = (page - 1) * limit;

        const matches = await Match.getUserMatches(req.user._id, {
            limit: parseInt(limit),
            skip: skip
        });

        // Add last message info to each match (for future implementation)
        const matchesWithLastMessage = matches.map(match => {
            const otherUser = match.getOtherUser(req.user._id);
            return {
                ...match.toObject(),
                otherUser,
                // lastMessage will be added when messaging is implemented
                lastMessage: null
            };
        });

        res.json({
            matches: matchesWithLastMessage,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: matches.length,
                hasMore: matches.length === parseInt(limit)
            }
        });

    } catch (error) {
        console.error('Get matches error:', error);
        res.status(500).json({
            error: 'Server error',
            message: 'Failed to fetch matches'
        });
    }
});

// @route   DELETE /api/matches/:matchId
// @desc    Unmatch with a user
// @access  Private
router.delete('/:matchId', auth, async (req, res) => {
    try {
        const { matchId } = req.params;

        // Find the match
        const match = await Match.findById(matchId);
        if (!match) {
            return res.status(404).json({
                error: 'Match not found',
                message: 'The requested match does not exist'
            });
        }

        // Check if current user is part of this match
        const isUserInMatch = match.users.some(userId => 
            userId.toString() === req.user._id.toString()
        );

        if (!isUserInMatch) {
            return res.status(403).json({
                error: 'Access denied',
                message: 'You are not part of this match'
            });
        }

        // Update match status instead of deleting
        match.status = 'unmatched';
        match.unmatchedBy = req.user._id;
        match.unmatchedAt = new Date();
        await match.save();

        res.json({
            message: 'Unmatched successfully'
        });

    } catch (error) {
        console.error('Unmatch error:', error);
        res.status(500).json({
            error: 'Server error',
            message: 'Failed to unmatch'
        });
    }
});

// @route   GET /api/matches/potential
// @desc    Get potential matches based on preferences
// @access  Private
router.get('/potential', auth, async (req, res) => {
    try {
        const {
            page = 1,
            limit = 10,
            minAge,
            maxAge,
            gender,
            maxDistance = 50
        } = req.query;

        const currentUser = req.user;
        
        // Use static method to find potential matches
        const profiles = await User.findPotentialMatches(currentUser._id, {
            ageMin: minAge || currentUser.agePreference?.min,
            ageMax: maxAge || currentUser.agePreference?.max,
            gender: gender || (currentUser.genderPreference?.length > 0 ? { $in: currentUser.genderPreference } : undefined)
        });

        // Calculate compatibility and sort
        const profilesWithCompatibility = profiles
            .map(profile => ({
                ...profile.toObject(),
                compatibility: currentUser.getCompatibilityWith(profile)
            }))
            .sort((a, b) => b.compatibility - a.compatibility)
            .slice((page - 1) * limit, page * limit);

        res.json({
            profiles: profilesWithCompatibility,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: profilesWithCompatibility.length
            }
        });

    } catch (error) {
        console.error('Get potential matches error:', error);
        res.status(500).json({
            error: 'Server error',
            message: 'Failed to fetch potential matches'
        });
    }
});

// @route   GET /api/matches/mutual-likes
// @desc    Get users who have liked each other but haven't matched yet
// @access  Private
router.get('/mutual-likes', auth, async (req, res) => {
    try {
        const currentUser = req.user;

        // Find users who current user has liked
        const likedUserIds = currentUser.likes.map(like => like.userId);

        // Find users who have also liked the current user back
        const mutualLikes = await User.find({
            _id: { $in: likedUserIds },
            'likes.userId': currentUser._id,
            isActive: true
        }).select('name age photos bio');

        res.json({
            mutualLikes
        });

    } catch (error) {
        console.error('Get mutual likes error:', error);
        res.status(500).json({
            error: 'Server error',
            message: 'Failed to fetch mutual likes'
        });
    }
});

// @route   GET /api/matches/stats
// @desc    Get matching statistics for user
// @access  Private
router.get('/stats', auth, async (req, res) => {
    try {
        const currentUser = req.user;

        // Get match count
        const matchCount = await Match.countDocuments({
            users: currentUser._id,
            status: 'active'
        });

        // Get like stats
        const likeStats = {
            sent: currentUser.likes.length,
            received: await User.countDocuments({
                'likes.userId': currentUser._id
            })
        };

        // Get pass stats
        const passStats = {
            sent: currentUser.passes.length,
            received: await User.countDocuments({
                'passes.userId': currentUser._id
            })
        };

        const stats = {
            matches: matchCount,
            likes: likeStats,
            passes: passStats,
            profileViews: currentUser.profileViews,
            matchRate: likeStats.sent > 0 ? ((matchCount / likeStats.sent) * 100).toFixed(1) : 0
        };

        res.json({ stats });

    } catch (error) {
        console.error('Get match stats error:', error);
        res.status(500).json({
            error: 'Server error',
            message: 'Failed to fetch match statistics'
        });
    }
});

module.exports = router;