@echo off
echo ========================================
echo   सुरक्षासाथी Backend Server
echo ========================================
echo.

REM 
if not exist "node_modules" (
    echo Installing dependencies...
    call npm install
    echo.
)

REM 
if not exist ".env" (
    echo Creating .env file from .env.example...
    copy .env.example .env
    echo.
    echo  Please edit .env file with your configuration!
    echo.
    pause
)

REM Check if database is set up
echo Checking database connection...
node -e "require('dotenv').config(); const {Pool} = require('pg'); const pool = new Pool({connectionString: process.env.DATABASE_URL}); pool.query('SELECT 1').then(() => {console.log('✅ Database connected'); process.exit(0);}).catch(() => {console.log('❌ Database connection failed. Please check your DATABASE_URL in .env'); process.exit(1);});" 2>nul
if errorlevel 1 (
    echo.
    echo ❌ Database connection failed!
    echo Please check your DATABASE_URL in .env file
    echo.
    pause
    exit /b 1
)

echo.
echo Starting server...
echo.
node server.js

