@echo off
echo ==========================================================
echo DisasterLens Automated Setup Installer
echo ==========================================================
echo.
echo This script will automatically install all dependencies 
echo for the Frontend and Backend without any manual CD commands.
echo.

echo [1/3] Installing Root Dependencies...
call npm install

echo.
echo [2/3] Installing Backend Dependencies...
call npm install --prefix social-agent-backend

echo.
echo [3/3] Installing Frontend Dependencies...
call npm install --prefix disasterlens-frontend

echo.
echo ==========================================================
echo Setup Complete! 
echo You can now use 'npm start' or START HERE.bat to launch!
echo ==========================================================
pause
