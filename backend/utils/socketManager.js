const jwt = require('jsonwebtoken');
const User = require('../models/User');

class SocketManager {
    constructor(io) {
        this.io = io;
        this.connectedUsers = new Map(); // userId -> socketId
        this.userSockets = new Map(); // socketId -> userId
        
        this.setupSocketHandlers();
    }

    setupSocketHandlers() {
        this.io.on('connection', (socket) => {
            console.log('New client connected:', socket.id);

            // Handle user authentication
            socket.on('authenticate', async (token) => {
                try {
                    await this.authenticateUser(socket, token);
                } catch (error) {
                    socket.emit('auth_error', { message: 'Authentication failed' });
                }
            });

            // Handle joining a conversation
            socket.on('join_conversation', (matchId) => {
                this.joinConversation(socket, matchId);
            });

            // Handle leaving a conversation
            socket.on('leave_conversation', (matchId) => {
                this.leaveConversation(socket, matchId);
            });

            // Handle sending messages
            socket.on('send_message', async (data) => {
                try {
                    await this.handleSendMessage(socket, data);
                } catch (error) {
                    socket.emit('message_error', { message: 'Failed to send message' });
                }
            });

            // Handle typing indicators
            socket.on('typing_start', (matchId) => {
                this.handleTyping(socket, matchId, true);
            });

            socket.on('typing_stop', (matchId) => {
                this.handleTyping(socket, matchId, false);
            });

            // Handle message read receipts
            socket.on('message_read', (data) => {
                this.handleMessageRead(socket, data);
            });

            // Handle user going online/offline
            socket.on('user_online', () => {
                this.handleUserOnline(socket);
            });

            // Handle disconnection
            socket.on('disconnect', () => {
                this.handleDisconnect(socket);
            });
        });
    }

    async authenticateUser(socket, token) {
        if (!token) {
            throw new Error('No token provided');
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await User.findById(decoded.userId).select('-password');

        if (!user || !user.isActive) {
            throw new Error('Invalid user');
        }

        // Store user association
        socket.userId = user._id.toString();
        socket.user = user;
        
        // Update user maps
        this.connectedUsers.set(socket.userId, socket.id);
        this.userSockets.set(socket.id, socket.userId);

        // Update user's last seen and online status
        await User.findByIdAndUpdate(user._id, {
            lastSeen: new Date(),
            isOnline: true
        });

        socket.emit('authenticated', {
            user: {
                id: user._id,
                name: user.name,
                photos: user.photos
            }
        });

        console.log(`User ${user.name} authenticated with socket ${socket.id}`);
    }

    joinConversation(socket, matchId) {
        if (!socket.userId) {
            socket.emit('error', { message: 'Not authenticated' });
            return;
        }

        const room = `match_${matchId}`;
        socket.join(room);
        socket.currentMatch = matchId;

        console.log(`User ${socket.userId} joined conversation ${matchId}`);

        // Notify other user in the match that this user is now active
        socket.to(room).emit('user_joined_conversation', {
            userId: socket.userId,
            matchId
        });
    }

    leaveConversation(socket, matchId) {
        const room = `match_${matchId}`;
        socket.leave(room);
        
        if (socket.currentMatch === matchId) {
            socket.currentMatch = null;
        }

        // Notify other user that this user left
        socket.to(room).emit('user_left_conversation', {
            userId: socket.userId,
            matchId
        });

        console.log(`User ${socket.userId} left conversation ${matchId}`);
    }

    async handleSendMessage(socket, data) {
        if (!socket.userId) {
            throw new Error('Not authenticated');
        }

        const { matchId, content } = data;
        
        if (!matchId || !content || content.trim().length === 0) {
            throw new Error('Invalid message data');
        }

        const room = `match_${matchId}`;

        // Emit the message to all users in the conversation
        this.io.to(room).emit('new_message', {
            matchId,
            sender: {
                id: socket.userId,
                name: socket.user.name,
                photos: socket.user.photos
            },
            content: content.trim(),
            timestamp: new Date(),
            tempId: data.tempId // For client-side message handling
        });

        console.log(`Message sent in match ${matchId} by user ${socket.userId}`);
    }

    handleTyping(socket, matchId, isTyping) {
        if (!socket.userId || !matchId) {
            return;
        }

        const room = `match_${matchId}`;
        
        // Emit typing indicator to other users in the conversation
        socket.to(room).emit('typing_indicator', {
            userId: socket.userId,
            matchId,
            isTyping,
            user: {
                name: socket.user.name
            }
        });
    }

    handleMessageRead(socket, data) {
        if (!socket.userId) {
            return;
        }

        const { matchId, messageId } = data;
        const room = `match_${matchId}`;

        // Notify other users that message was read
        socket.to(room).emit('message_read_receipt', {
            messageId,
            readBy: socket.userId,
            readAt: new Date()
        });
    }

    async handleUserOnline(socket) {
        if (!socket.userId) {
            return;
        }

        // Update user's online status
        await User.findByIdAndUpdate(socket.userId, {
            lastSeen: new Date(),
            isOnline: true
        });

        // Notify relevant users (matches) about online status
        this.broadcastUserStatus(socket.userId, true);
    }

    async handleDisconnect(socket) {
        console.log('Client disconnected:', socket.id);

        if (socket.userId) {
            // Update user's offline status
            await User.findByIdAndUpdate(socket.userId, {
                lastSeen: new Date(),
                isOnline: false
            });

            // Clean up user maps
            this.connectedUsers.delete(socket.userId);
            this.userSockets.delete(socket.id);

            // Notify relevant users about offline status
            this.broadcastUserStatus(socket.userId, false);

            // Leave current conversation if any
            if (socket.currentMatch) {
                this.leaveConversation(socket, socket.currentMatch);
            }

            console.log(`User ${socket.userId} disconnected`);
        }
    }

    async broadcastUserStatus(userId, isOnline) {
        // This would typically notify users who have matches with this user
        // For now, we'll implement a basic version
        const Match = require('../models/Match');
        
        try {
            // Find all matches for this user
            const matches = await Match.find({
                users: userId,
                status: 'active'
            }).populate('users', '_id');

            // Get all other users in these matches
            const otherUserIds = matches.reduce((acc, match) => {
                const otherUser = match.users.find(user => user._id.toString() !== userId);
                if (otherUser) {
                    acc.push(otherUser._id.toString());
                }
                return acc;
            }, []);

            // Notify connected users about status change
            otherUserIds.forEach(otherUserId => {
                const otherUserSocketId = this.connectedUsers.get(otherUserId);
                if (otherUserSocketId) {
                    this.io.to(otherUserSocketId).emit('user_status_change', {
                        userId,
                        isOnline,
                        lastSeen: new Date()
                    });
                }
            });
        } catch (error) {
            console.error('Error broadcasting user status:', error);
        }
    }

    // Utility method to check if user is online
    isUserOnline(userId) {
        return this.connectedUsers.has(userId);
    }

    // Utility method to get socket for a user
    getUserSocket(userId) {
        const socketId = this.connectedUsers.get(userId);
        return socketId ? this.io.sockets.sockets.get(socketId) : null;
    }

    // Send notification to a specific user
    sendNotificationToUser(userId, event, data) {
        const socket = this.getUserSocket(userId);
        if (socket) {
            socket.emit(event, data);
            return true;
        }
        return false;
    }
}

module.exports = SocketManager;