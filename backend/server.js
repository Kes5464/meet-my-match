const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
const morgan = require('morgan');
const path = require('path');
const { Server } = require('socket.io');
const http = require('http');
require('dotenv').config();

// Import routes
const authRoutes = require('./routes/auth');
const profileRoutes = require('./routes/profiles');
const matchRoutes = require('./routes/matches');
const messageRoutes = require('./routes/messages');

// Import middleware
const errorHandler = require('./middleware/errorHandler');

// Import Socket.IO manager
const SocketManager = require('./utils/socketManager');

const app = express();
const server = http.createServer(app);

// Initialize Socket.IO
const io = new Server(server, {
    cors: {
        origin: process.env.FRONTEND_URL || "http://localhost:3000",
        methods: ["GET", "POST"]
    }
});

// Environment variables with defaults
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/meetyourage';
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-this-in-production';

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: {
        error: 'Too many requests from this IP, please try again later.',
        retryAfter: '15 minutes'
    }
});

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // limit each IP to 5 auth requests per windowMs
    message: {
        error: 'Too many authentication attempts, please try again later.',
        retryAfter: '15 minutes'
    }
});

// Middleware
app.use(helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" }
}));
app.use(compression());
app.use(morgan('combined'));
app.use(limiter);

// CORS configuration
app.use(cors({
    origin: process.env.FRONTEND_URL || ['http://localhost:3000', 'http://127.0.0.1:5500', 'file://'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-auth-token']
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve static files
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: process.env.NODE_ENV || 'development'
    });
});

// API Routes
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/profiles', profileRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/messages', messageRoutes);
// Upload route will be added later

// API Documentation endpoint
app.get('/api', (req, res) => {
    res.json({
        message: 'Meet Your Age API',
        version: '1.0.0',
        endpoints: {
            auth: {
                'POST /api/auth/register': 'Register new user',
                'POST /api/auth/login': 'User login',
                'POST /api/auth/logout': 'User logout',
                'GET /api/auth/me': 'Get current user'
            },
            profiles: {
                'GET /api/profiles': 'Get all profiles',
                'GET /api/profiles/:id': 'Get specific profile',
                'PUT /api/profiles/:id': 'Update profile',
                'DELETE /api/profiles/:id': 'Delete profile'
            },
            matches: {
                'POST /api/matches/like': 'Like a profile',
                'POST /api/matches/pass': 'Pass on a profile',
                'GET /api/matches': 'Get user matches'
            },
            messages: {
                'GET /api/messages/:matchId': 'Get messages for a match',
                'POST /api/messages': 'Send a message'
            },
            upload: {
                'POST /api/upload/photo': 'Upload profile photo'
            }
        },
        documentation: 'Visit /api/docs for detailed documentation'
    });
});

// Socket.IO connection handling
io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    // Join user to their room for direct messages
    socket.on('join-user', (userId) => {
        socket.join(`user-${userId}`);
        console.log(`User ${userId} joined their room`);
    });

    // Join match room for chat
    socket.on('join-match', (matchId) => {
        socket.join(`match-${matchId}`);
        console.log(`User joined match room: ${matchId}`);
    });

    // Handle sending messages
    socket.on('send-message', (data) => {
        // Broadcast message to match room
        socket.to(`match-${data.matchId}`).emit('new-message', data);
    });

    // Handle typing indicators
    socket.on('typing', (data) => {
        socket.to(`match-${data.matchId}`).emit('user-typing', data);
    });

    socket.on('stop-typing', (data) => {
        socket.to(`match-${data.matchId}`).emit('user-stop-typing', data);
    });

    // Handle user status updates
    socket.on('user-online', (userId) => {
        socket.broadcast.emit('user-status-change', { userId, status: 'online' });
    });

    socket.on('disconnect', () => {
        console.log('User disconnected:', socket.id);
    });
});

// Error handling middleware (must be last)
app.use(errorHandler);

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({
        error: 'Endpoint not found',
        message: `Cannot ${req.method} ${req.originalUrl}`,
        availableEndpoints: '/api'
    });
});

// Initialize Socket.IO manager for real-time features
const socketManager = new SocketManager(io);

// Database connection
mongoose.connect(MONGODB_URI)
    .then(() => {
        console.log('✅ Connected to MongoDB');
        console.log('📄 Database:', mongoose.connection.name);
    })
    .catch(err => {
        console.error('❌ MongoDB connection error:', err);
        process.exit(1);
    });

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM received, shutting down gracefully');
    server.close(() => {
        mongoose.connection.close();
        console.log('Process terminated');
    });
});

// Start server
server.listen(PORT, () => {
    console.log(`🚀 Meet Your Age API Server running on port ${PORT}`);
    console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log(`📡 API Base URL: http://localhost:${PORT}/api`);
    console.log(`🔍 Health Check: http://localhost:${PORT}/api/health`);
    console.log(`💬 Socket.IO enabled for real-time messaging`);
});

// Export for testing
module.exports = { app, server, io, socketManager };