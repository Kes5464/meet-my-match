// Socket.IO Client Manager for Real-time Features
class SocketManager {
    constructor() {
        this.socket = null;
        this.isConnected = false;
        this.currentMatchId = null;
        this.listeners = new Map();
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
    }

    // Connect to Socket.IO server
    connect(token) {
        if (this.socket && this.isConnected) {
            return;
        }

        try {
            // Load Socket.IO if not already loaded
            if (typeof io === 'undefined') {
                console.warn('Socket.IO client library not loaded');
                return;
            }

            this.socket = io(API_CONFIG.SOCKET_URL, {
                autoConnect: false,
                reconnection: true,
                reconnectionAttempts: this.maxReconnectAttempts,
                reconnectionDelay: 1000,
                timeout: 5000
            });

            this.setupEventHandlers();
            this.socket.connect();

            // Authenticate after connection
            if (token) {
                this.socket.emit('authenticate', token);
            }

        } catch (error) {
            console.error('Socket connection error:', error);
        }
    }

    // Disconnect from Socket.IO server
    disconnect() {
        if (this.socket) {
            this.socket.disconnect();
            this.socket = null;
            this.isConnected = false;
            this.currentMatchId = null;
        }
    }

    // Setup event handlers
    setupEventHandlers() {
        if (!this.socket) return;

        // Connection events
        this.socket.on('connect', () => {
            console.log('Socket connected:', this.socket.id);
            this.isConnected = true;
            this.reconnectAttempts = 0;
            this.emit('socket_connected');
        });

        this.socket.on('disconnect', (reason) => {
            console.log('Socket disconnected:', reason);
            this.isConnected = false;
            this.emit('socket_disconnected', reason);
        });

        this.socket.on('connect_error', (error) => {
            console.error('Socket connection error:', error);
            this.reconnectAttempts++;
            this.emit('socket_error', error);
        });

        // Authentication events
        this.socket.on('authenticated', (data) => {
            console.log('Socket authenticated:', data.user.name);
            this.emit('authenticated', data);
        });

        this.socket.on('auth_error', (error) => {
            console.error('Socket authentication error:', error);
            this.emit('auth_error', error);
        });

        // Message events
        this.socket.on('new_message', (data) => {
            console.log('New message received:', data);
            this.emit('new_message', data);
        });

        this.socket.on('message_read_receipt', (data) => {
            this.emit('message_read_receipt', data);
        });

        this.socket.on('message_error', (error) => {
            console.error('Message error:', error);
            this.emit('message_error', error);
        });

        // Typing events
        this.socket.on('typing_indicator', (data) => {
            this.emit('typing_indicator', data);
        });

        // User status events
        this.socket.on('user_status_change', (data) => {
            this.emit('user_status_change', data);
        });

        this.socket.on('user_joined_conversation', (data) => {
            this.emit('user_joined_conversation', data);
        });

        this.socket.on('user_left_conversation', (data) => {
            this.emit('user_left_conversation', data);
        });
    }

    // Authenticate with token
    authenticate(token) {
        if (this.socket && this.isConnected) {
            this.socket.emit('authenticate', token);
        }
    }

    // Join a conversation
    joinConversation(matchId) {
        if (this.socket && this.isConnected) {
            if (this.currentMatchId && this.currentMatchId !== matchId) {
                this.leaveConversation(this.currentMatchId);
            }
            this.socket.emit('join_conversation', matchId);
            this.currentMatchId = matchId;
            console.log('Joined conversation:', matchId);
        }
    }

    // Leave a conversation
    leaveConversation(matchId = null) {
        if (this.socket && this.isConnected) {
            const targetMatchId = matchId || this.currentMatchId;
            if (targetMatchId) {
                this.socket.emit('leave_conversation', targetMatchId);
                if (targetMatchId === this.currentMatchId) {
                    this.currentMatchId = null;
                }
                console.log('Left conversation:', targetMatchId);
            }
        }
    }

    // Send a message
    sendMessage(matchId, content, tempId = null) {
        if (this.socket && this.isConnected) {
            this.socket.emit('send_message', {
                matchId,
                content,
                tempId: tempId || Date.now()
            });
        }
    }

    // Start typing indicator
    startTyping(matchId) {
        if (this.socket && this.isConnected) {
            this.socket.emit('typing_start', matchId);
        }
    }

    // Stop typing indicator
    stopTyping(matchId) {
        if (this.socket && this.isConnected) {
            this.socket.emit('typing_stop', matchId);
        }
    }

    // Mark message as read
    markMessageAsRead(matchId, messageId) {
        if (this.socket && this.isConnected) {
            this.socket.emit('message_read', { matchId, messageId });
        }
    }

    // Update user online status
    updateOnlineStatus() {
        if (this.socket && this.isConnected) {
            this.socket.emit('user_online');
        }
    }

    // Event listener management
    on(event, callback) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, []);
        }
        this.listeners.get(event).push(callback);
    }

    off(event, callback) {
        if (this.listeners.has(event)) {
            const callbacks = this.listeners.get(event);
            const index = callbacks.indexOf(callback);
            if (index > -1) {
                callbacks.splice(index, 1);
            }
        }
    }

    emit(event, data) {
        if (this.listeners.has(event)) {
            this.listeners.get(event).forEach(callback => {
                try {
                    callback(data);
                } catch (error) {
                    console.error('Socket event listener error:', error);
                }
            });
        }
    }

    // Utility methods
    isSocketConnected() {
        return this.socket && this.isConnected;
    }

    getSocketId() {
        return this.socket ? this.socket.id : null;
    }

    getCurrentMatch() {
        return this.currentMatchId;
    }
}

// Create global socket manager instance
const socketManager = new SocketManager();

// Export for use in other files
window.SocketManager = SocketManager;
window.socketManager = socketManager;

// Auto-connect when user is authenticated
document.addEventListener('DOMContentLoaded', () => {
    const token = localStorage.getItem('authToken');
    if (token) {
        // Small delay to ensure Socket.IO library is loaded
        setTimeout(() => {
            socketManager.connect(token);
        }, 1000);
    }
});