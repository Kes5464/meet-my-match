const jwt = require('jsonwebtoken');
const User = require('../models/User');

const auth = async (req, res, next) => {
    try {
        // Get token from header
        const token = req.header('x-auth-token') || req.header('Authorization')?.replace('Bearer ', '');
        
        if (!token) {
            return res.status(401).json({
                error: 'Access denied',
                message: 'No token provided'
            });
        }
        
        try {
            // Verify token
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            
            // Get user from database
            const user = await User.findById(decoded.userId).select('-password');
            
            if (!user) {
                return res.status(401).json({
                    error: 'Access denied',
                    message: 'Invalid token - user not found'
                });
            }
            
            if (!user.isActive) {
                return res.status(401).json({
                    error: 'Access denied',
                    message: 'Account is deactivated'
                });
            }
            
            // Update last seen
            user.lastSeen = new Date();
            await user.save();
            
            req.user = user;
            next();
        } catch (tokenError) {
            return res.status(401).json({
                error: 'Access denied',
                message: 'Invalid token'
            });
        }
    } catch (error) {
        console.error('Auth middleware error:', error);
        res.status(500).json({
            error: 'Server error',
            message: 'Authentication failed'
        });
    }
};

// Optional auth middleware (doesn't fail if no token)
const optionalAuth = async (req, res, next) => {
    const token = req.header('x-auth-token') || req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
        return next();
    }
    
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.userId).select('-password');
        
        if (user && user.isActive) {
            req.user = user;
        }
    } catch (error) {
        // Continue without user if token is invalid
    }
    
    next();
};

// Admin auth middleware
const adminAuth = async (req, res, next) => {
    try {
        // First check if user is authenticated
        await auth(req, res, () => {});
        
        if (!req.user) {
            return res.status(401).json({
                error: 'Access denied',
                message: 'Authentication required'
            });
        }
        
        // Check if user is admin
        if (!req.user.isAdmin) {
            return res.status(403).json({
                error: 'Access denied',
                message: 'Admin privileges required'
            });
        }
        
        next();
    } catch (error) {
        console.error('Admin auth error:', error);
        res.status(500).json({
            error: 'Server error',
            message: 'Authorization failed'
        });
    }
};

// Premium user middleware
const premiumAuth = async (req, res, next) => {
    try {
        if (!req.user) {
            return res.status(401).json({
                error: 'Access denied',
                message: 'Authentication required'
            });
        }
        
        if (!req.user.isPremium) {
            return res.status(403).json({
                error: 'Premium required',
                message: 'This feature requires a premium subscription'
            });
        }
        
        next();
    } catch (error) {
        console.error('Premium auth error:', error);
        res.status(500).json({
            error: 'Server error',
            message: 'Premium authorization failed'
        });
    }
};

module.exports = {
    auth,
    optionalAuth,
    adminAuth,
    premiumAuth
};