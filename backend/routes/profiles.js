const express = require('express');
const { body, validationResult, param } = require('express-validator');
const User = require('../models/User');
const { auth, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/profiles
// @desc    Get all profiles for browsing
// @access  Private
router.get('/', auth, async (req, res) => {
    try {
        const {
            page = 1,
            limit = 20,
            minAge,
            maxAge,
            gender,
            maxDistance = 50,
            interests
        } = req.query;

        const currentUser = req.user;
        const skip = (page - 1) * limit;

        // Build query
        const query = {
            _id: { $ne: currentUser._id },
            isActive: true,
            // Exclude users already liked or passed
            _id: { 
                $nin: [
                    ...currentUser.likes.map(like => like.userId),
                    ...currentUser.passes.map(pass => pass.userId)
                ]
            }
        };

        // Apply filters based on user preferences and query params
        const ageMin = minAge || currentUser.agePreference?.min || 18;
        const ageMax = maxAge || currentUser.agePreference?.max || 65;
        
        query.age = { $gte: ageMin, $lte: ageMax };

        if (gender || currentUser.genderPreference?.length > 0) {
            query.gender = gender || { $in: currentUser.genderPreference };
        }

        if (interests) {
            const interestArray = interests.split(',').map(i => i.trim());
            query.interests = { $in: interestArray };
        }

        // Get profiles
        const profiles = await User.find(query)
            .select('-password -email -likes -passes -loginAttempts -lockUntil')
            .limit(parseInt(limit))
            .skip(skip)
            .sort({ lastSeen: -1 }); // Show recently active users first

        // Add compatibility scores
        const profilesWithCompatibility = profiles.map(profile => {
            const compatibility = currentUser.getCompatibilityWith(profile);
            return {
                ...profile.toObject(),
                compatibility
            };
        });

        // Sort by compatibility
        profilesWithCompatibility.sort((a, b) => b.compatibility - a.compatibility);

        res.json({
            profiles: profilesWithCompatibility,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: profilesWithCompatibility.length,
                hasMore: profilesWithCompatibility.length === parseInt(limit)
            }
        });

    } catch (error) {
        console.error('Get profiles error:', error);
        res.status(500).json({
            error: 'Server error',
            message: 'Failed to fetch profiles'
        });
    }
});

// @route   GET /api/profiles/:id
// @desc    Get specific profile
// @access  Private
router.get('/:id', [
    auth,
    param('id').isMongoId().withMessage('Invalid profile ID')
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

        const profile = await User.findById(req.params.id)
            .select('-password -email -likes -passes -loginAttempts -lockUntil');

        if (!profile) {
            return res.status(404).json({
                error: 'Profile not found',
                message: 'The requested profile does not exist'
            });
        }

        if (!profile.isActive) {
            return res.status(404).json({
                error: 'Profile not available',
                message: 'This profile is not currently available'
            });
        }

        // Increment profile views (but not for own profile)
        if (profile._id.toString() !== req.user._id.toString()) {
            await User.findByIdAndUpdate(req.params.id, {
                $inc: { profileViews: 1 }
            });
        }

        // Calculate compatibility
        const compatibility = req.user.getCompatibilityWith(profile);

        res.json({
            profile: {
                ...profile.toObject(),
                compatibility
            }
        });

    } catch (error) {
        console.error('Get profile error:', error);
        res.status(500).json({
            error: 'Server error',
            message: 'Failed to fetch profile'
        });
    }
});

// @route   PUT /api/profiles/:id
// @desc    Update user profile
// @access  Private (own profile only)
router.put('/:id', [
    auth,
    param('id').isMongoId().withMessage('Invalid profile ID'),
    body('name')
        .optional()
        .trim()
        .isLength({ min: 2, max: 50 })
        .withMessage('Name must be between 2 and 50 characters'),
    body('age')
        .optional()
        .isInt({ min: 18, max: 100 })
        .withMessage('Age must be between 18 and 100'),
    body('bio')
        .optional()
        .isLength({ max: 500 })
        .withMessage('Bio cannot exceed 500 characters'),
    body('interests')
        .optional()
        .isArray()
        .withMessage('Interests must be an array'),
    body('lookingFor')
        .optional()
        .isIn(['serious', 'casual', 'friendship', 'open'])
        .withMessage('Invalid lookingFor value'),
    body('education')
        .optional()
        .isIn(['high-school', 'some-college', 'bachelors', 'masters', 'doctorate', 'other'])
        .withMessage('Invalid education value')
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

        // Check if user is updating their own profile
        if (req.params.id !== req.user._id.toString()) {
            return res.status(403).json({
                error: 'Access denied',
                message: 'You can only update your own profile'
            });
        }

        const allowedUpdates = [
            'name', 'age', 'bio', 'interests', 'lookingFor', 'agePreference',
            'genderPreference', 'maxDistance', 'education', 'occupation',
            'smoking', 'drinking', 'location', 'profileVisibility',
            'showOnlineStatus', 'emailNotifications'
        ];

        const updates = {};
        Object.keys(req.body).forEach(key => {
            if (allowedUpdates.includes(key)) {
                updates[key] = req.body[key];
            }
        });

        const updatedUser = await User.findByIdAndUpdate(
            req.params.id,
            updates,
            { new: true, runValidators: true }
        ).select('-password');

        if (!updatedUser) {
            return res.status(404).json({
                error: 'Profile not found',
                message: 'The requested profile does not exist'
            });
        }

        res.json({
            message: 'Profile updated successfully',
            user: updatedUser
        });

    } catch (error) {
        console.error('Update profile error:', error);
        res.status(500).json({
            error: 'Server error',
            message: 'Failed to update profile'
        });
    }
});

// @route   DELETE /api/profiles/:id
// @desc    Delete user profile
// @access  Private (own profile only)
router.delete('/:id', [
    auth,
    param('id').isMongoId().withMessage('Invalid profile ID')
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

        // Check if user is deleting their own profile
        if (req.params.id !== req.user._id.toString()) {
            return res.status(403).json({
                error: 'Access denied',
                message: 'You can only delete your own profile'
            });
        }

        // Soft delete by deactivating
        const user = await User.findByIdAndUpdate(
            req.params.id,
            { isActive: false },
            { new: true }
        );

        if (!user) {
            return res.status(404).json({
                error: 'Profile not found',
                message: 'The requested profile does not exist'
            });
        }

        res.json({
            message: 'Profile deleted successfully'
        });

    } catch (error) {
        console.error('Delete profile error:', error);
        res.status(500).json({
            error: 'Server error',
            message: 'Failed to delete profile'
        });
    }
});

// @route   GET /api/profiles/search/:query
// @desc    Search profiles by name or interests
// @access  Private
router.get('/search/:query', auth, async (req, res) => {
    try {
        const searchQuery = req.params.query;
        const { page = 1, limit = 20 } = req.query;
        const skip = (page - 1) * limit;

        const query = {
            _id: { $ne: req.user._id },
            isActive: true,
            $or: [
                { name: { $regex: searchQuery, $options: 'i' } },
                { interests: { $regex: searchQuery, $options: 'i' } },
                { bio: { $regex: searchQuery, $options: 'i' } }
            ]
        };

        const profiles = await User.find(query)
            .select('-password -email -likes -passes')
            .limit(parseInt(limit))
            .skip(skip)
            .sort({ profileViews: -1 });

        res.json({
            profiles,
            query: searchQuery,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total: profiles.length
            }
        });

    } catch (error) {
        console.error('Search profiles error:', error);
        res.status(500).json({
            error: 'Server error',
            message: 'Failed to search profiles'
        });
    }
});

// @route   GET /api/profiles/stats/:id
// @desc    Get profile statistics
// @access  Private (own profile only)
router.get('/stats/:id', [
    auth,
    param('id').isMongoId().withMessage('Invalid profile ID')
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

        // Check if user is viewing their own stats
        if (req.params.id !== req.user._id.toString()) {
            return res.status(403).json({
                error: 'Access denied',
                message: 'You can only view your own statistics'
            });
        }

        const user = req.user;

        const stats = {
            profileViews: user.profileViews,
            totalLikes: user.likes.length,
            totalPasses: user.passes.length,
            joinDate: user.createdAt,
            lastSeen: user.lastSeen,
            isVerified: user.isVerified,
            isPremium: user.isPremium,
            photosCount: user.photos.length
        };

        res.json({ stats });

    } catch (error) {
        console.error('Get profile stats error:', error);
        res.status(500).json({
            error: 'Server error',
            message: 'Failed to fetch profile statistics'
        });
    }
});

module.exports = router;