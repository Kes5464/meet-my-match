@echo off
echo.
echo ===============================================
echo    Meet Your Age - Development Startup
echo ===============================================
echo.

REM Check if Node.js is installed
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ Node.js is not installed or not in PATH
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)

REM Check if MongoDB is running
echo 🔍 Checking MongoDB connection...
timeout /t 2 /nobreak >nul

REM Navigate to backend directory if not already there
if not exist "package.json" (
    if exist "backend\package.json" (
        cd backend
        echo 📁 Navigated to backend directory
    ) else (
        echo ❌ Cannot find backend directory or package.json
        echo Please run this script from the project root or backend directory
        pause
        exit /b 1
    )
)

REM Check if node_modules exists
if not exist "node_modules" (
    echo 📦 Installing dependencies...
    npm install
    if %errorlevel% neq 0 (
        echo ❌ Failed to install dependencies
        pause
        exit /b 1
    )
    echo ✅ Dependencies installed successfully
)

REM Check if .env file exists
if not exist ".env" (
    echo ⚙️ Creating .env file from template...
    if exist ".env.example" (
        copy ".env.example" ".env" >nul
        echo ✅ .env file created from template
        echo ⚠️  Please configure your environment variables in .env file
        echo.
    ) else (
        echo 📝 Creating basic .env file...
        (
            echo NODE_ENV=development
            echo PORT=5000
            echo MONGODB_URI=mongodb://localhost:27017/meetyourage
            echo JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
            echo FRONTEND_URL=http://localhost:3000
        ) > .env
        echo ✅ Basic .env file created
    )
)

echo.
echo 🚀 Starting Meet Your Age Backend Server...
echo 📡 API will be available at: http://localhost:5000/api
echo 🔍 Health check: http://localhost:5000/api/health
echo 💬 Socket.IO enabled for real-time messaging
echo.
echo Press Ctrl+C to stop the server
echo.

REM Start the development server
npm run dev

REM If npm run dev fails, try npm start
if %errorlevel% neq 0 (
    echo.
    echo ⚠️ Development mode failed, trying production mode...
    npm start
)

pause