# Meet Your Age - Backend API

A comprehensive Node.js backend API for the Meet Your Age dating platform with real-time messaging, authentication, and matching systems.

## 🚀 Features

- **User Authentication**: JWT-based secure authentication with registration, login, and profile management
- **Profile Management**: Complete CRUD operations for user profiles with preferences and photos
- **Matching System**: Like/pass functionality with mutual match detection and compatibility scoring
- **Real-time Messaging**: Socket.IO powered instant messaging with typing indicators and read receipts
- **Security**: Rate limiting, input validation, password hashing, and secure headers
- **Database**: MongoDB with Mongoose ODM for robust data modeling

## 📋 Prerequisites

- Node.js (v14 or higher)
- MongoDB (local installation or MongoDB Atlas)
- npm or yarn package manager

## 🛠️ Installation

1. **Navigate to the backend directory:**
   ```bash
   cd backend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Create environment file:**
   ```bash
   cp .env.example .env
   ```

4. **Configure environment variables in `.env`:**
   ```env
   NODE_ENV=development
   PORT=5000
   MONGODB_URI=mongodb://localhost:27017/meetyourage
   JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
   FRONTEND_URL=http://localhost:3000
   ```

## 🚀 Running the Server

### Development Mode
```bash
npm run dev
```

### Production Mode
```bash
npm start
```

The server will start on `http://localhost:5000` (or your specified PORT).

## 📡 API Endpoints

### Authentication Routes (`/api/auth`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/register` | Register new user | ❌ |
| POST | `/login` | User login | ❌ |
| POST | `/logout` | User logout | ✅ |
| GET | `/me` | Get current user profile | ✅ |
| PUT | `/change-password` | Change user password | ✅ |
| DELETE | `/deactivate` | Deactivate account | ✅ |

### Profile Routes (`/api/profiles`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/` | Browse profiles with filters | ✅ |
| GET | `/:id` | Get specific profile | ✅ |
| PUT | `/:id` | Update user profile | ✅ |
| DELETE | `/:id` | Delete user profile | ✅ |
| GET | `/search` | Search profiles | ✅ |
| GET | `/stats` | Get profile statistics | ✅ |

### Match Routes (`/api/matches`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/like` | Like a user | ✅ |
| POST | `/pass` | Pass on a user | ✅ |
| GET | `/` | Get user's matches | ✅ |
| DELETE | `/:matchId` | Unmatch with user | ✅ |
| GET | `/potential` | Get potential matches | ✅ |
| GET | `/mutual-likes` | Get mutual likes | ✅ |
| GET | `/stats` | Get matching statistics | ✅ |

### Message Routes (`/api/messages`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/` | Send a message | ✅ |
| GET | `/:matchId` | Get messages for match | ✅ |
| GET | `/` | Get all conversations | ✅ |
| PUT | `/:messageId/read` | Mark message as read | ✅ |
| DELETE | `/:messageId` | Delete a message | ✅ |
| GET | `/unread-count` | Get unread message count | ✅ |

## 🔌 WebSocket Events

The server provides real-time functionality through Socket.IO:

### Client Events (Emit to Server)
- `authenticate` - Authenticate user with JWT token
- `join_conversation` - Join a match conversation
- `leave_conversation` - Leave a match conversation
- `send_message` - Send a real-time message
- `typing_start` - Start typing indicator
- `typing_stop` - Stop typing indicator
- `message_read` - Mark message as read
- `user_online` - Update online status

### Server Events (Listen from Server)
- `authenticated` - Successful authentication
- `new_message` - New message received
- `typing_indicator` - Typing status change
- `message_read_receipt` - Message read confirmation
- `user_status_change` - User online/offline status
- `user_joined_conversation` - User joined conversation
- `user_left_conversation` - User left conversation

## 🗄️ Database Models

### User Model
```javascript
{
  name: String,
  email: String (unique),
  password: String (hashed),
  age: Number,
  gender: String,
  location: Object,
  bio: String,
  photos: [String],
  interests: [String],
  agePreference: { min: Number, max: Number },
  genderPreference: [String],
  likes: [{ userId, createdAt }],
  passes: [{ userId, createdAt }],
  isActive: Boolean,
  isOnline: Boolean,
  lastSeen: Date,
  profileViews: Number
}
```

### Match Model
```javascript
{
  users: [ObjectId],
  initiatedBy: ObjectId,
  status: String,
  compatibilityScore: Number,
  lastMessage: ObjectId,
  lastMessageAt: Date,
  unmatchedBy: ObjectId,
  unmatchedAt: Date
}
```

### Message Model
```javascript
{
  match: ObjectId,
  sender: ObjectId,
  content: String,
  readBy: [{ user: ObjectId, readAt: Date }],
  isDeleted: Boolean,
  deletedAt: Date
}
```

## 🔐 Security Features

- **JWT Authentication**: Secure token-based authentication
- **Password Hashing**: bcryptjs for password security
- **Rate Limiting**: Prevents API abuse
- **Input Validation**: express-validator for request validation
- **Security Headers**: Helmet.js for secure HTTP headers
- **CORS Protection**: Cross-origin resource sharing configuration

## 🧪 Testing the API

### Health Check
```bash
curl http://localhost:5000/api/health
```

### Register User
```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Doe",
    "email": "john@example.com",
    "password": "password123",
    "age": 28,
    "gender": "male"
  }'
```

### Login
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john@example.com",
    "password": "password123"
  }'
```

## 📂 Project Structure

```
backend/
├── models/           # Database models
│   ├── User.js      # User schema
│   ├── Match.js     # Match schema
│   └── Message.js   # Message schema
├── routes/          # API route handlers
│   ├── auth.js      # Authentication routes
│   ├── profiles.js  # Profile management routes
│   ├── matches.js   # Matching system routes
│   └── messages.js  # Messaging routes
├── middleware/      # Custom middleware
│   ├── auth.js      # JWT authentication middleware
│   └── errorHandler.js # Error handling middleware
├── utils/           # Utility functions
│   └── socketManager.js # Socket.IO management
├── server.js        # Main server file
├── package.json     # Dependencies and scripts
└── .env.example     # Environment variables template
```

## 🔧 Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Environment mode | `development` |
| `PORT` | Server port | `5000` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017/meetyourage` |
| `JWT_SECRET` | JWT signing secret | Required |
| `FRONTEND_URL` | Frontend URL for CORS | `http://localhost:3000` |

### Rate Limiting

- General API: 100 requests per 15 minutes
- Authentication endpoints: 5 requests per 15 minutes

## 🚨 Error Handling

The API uses standardized error responses:

```javascript
{
  "error": "Error Type",
  "message": "Descriptive error message",
  "details": [], // Validation errors if applicable
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

## 🔄 Real-time Features

### Messaging
- Instant message delivery
- Typing indicators
- Read receipts
- Online/offline status

### Match Notifications
- Real-time match notifications
- User status updates
- Connection management

## 📈 Performance Features

- **Compression**: gzip compression enabled
- **Logging**: Morgan HTTP request logging
- **Connection Pooling**: MongoDB connection optimization
- **Error Handling**: Comprehensive error management

## 🛡️ Production Considerations

1. **Change JWT_SECRET**: Use a strong, unique secret key
2. **Database Security**: Configure MongoDB authentication
3. **HTTPS**: Use SSL/TLS certificates in production
4. **Environment Variables**: Secure storage of sensitive data
5. **Rate Limiting**: Adjust limits based on usage patterns
6. **Monitoring**: Implement logging and monitoring solutions

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

---

**Meet Your Age Backend** - Building meaningful connections through technology 💕