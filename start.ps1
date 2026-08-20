# DisasterLens — One-Click Start Script
# Run this from e:\SIH to launch all servers

Write-Host "Starting DisasterLens..." -ForegroundColor Cyan

# Start Backend (social-agent-backend) in its own window
Start-Process powershell -ArgumentList '-NoExit', '-Command', `
  'Write-Host "BACKEND — social-agent-backend" -ForegroundColor Green; cd e:\SIH\social-agent-backend; npm start' `
  -WindowStyle Normal

Start-Sleep -Milliseconds 1500

# Start Frontend (disasterlens-frontend) in its own window
Start-Process powershell -ArgumentList '-NoExit', '-Command', `
  'Write-Host "FRONTEND — disasterlens-frontend" -ForegroundColor Blue; cd e:\SIH\disasterlens-frontend; npm run dev' `
  -WindowStyle Normal

Write-Host ""
Write-Host "Both servers are starting!" -ForegroundColor Green
Write-Host "Frontend -> http://localhost:5173" -ForegroundColor Yellow
Write-Host "Backend  -> http://localhost:3005" -ForegroundColor Yellow





https://github.com/MakazhanAlpamys/Soup.git        