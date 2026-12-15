@echo off
setlocal
title Seatwise
cd /d "%~dp0"
echo.
echo  ===============================================
echo   Seatwise: install, set up the database, start
echo  ===============================================
echo.

where node >nul 2>nul || (echo  [x] Node.js is not installed. Get Node 22 LTS from https://nodejs.org and run this again. & pause & exit /b 1)
for /f "delims=" %%v in ('node -v') do echo  [ok] Node %%v

if not exist ".env" (
  copy ".env.example" ".env" >nul
  echo  [!] Created .env. Fill in DATABASE_URL, AUTH_SECRET, AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET and ADMIN_EMAILS, save, then run this again.
  start notepad ".env"
  pause & exit /b 1
)
findstr /r /c:"^DATABASE_URL=.*postgres" ".env" >nul || (echo  [x] DATABASE_URL in .env is empty. Fill it in, save, and run this again. & start notepad ".env" & pause & exit /b 1)
echo  [ok] .env found

where docker >nul 2>nul && (
  echo  [..] Starting the database container
  docker compose up -d >nul 2>nul && echo  [ok] Database container running
)

attrib -R /S /D * >nul 2>nul

if not exist "node_modules\.installed-v3" (
  echo.
  echo  [1/4] Installing packages. First time takes 2 to 5 minutes...
  call npm install --no-audit --no-fund || (echo  [x] npm install failed. See the messages above. & pause & exit /b 1)
  echo done> "node_modules\.installed-v3"
) else (
  echo  [ok] Packages already installed
)

echo.
echo  [2/4] Preparing the database client...
call npx prisma generate || (echo  [x] prisma generate failed. See the messages above. & pause & exit /b 1)

echo.
echo  [3/4] Creating or updating the database tables...
call npx prisma db push || (echo  [x] Could not reach PostgreSQL. Is Docker Desktop running, and is DATABASE_URL right? & pause & exit /b 1)

echo.
if exist ".seeded-v3" (
  echo  [ok] Public data already loaded
) else (
  echo  [4/4] Loading public data: institutions, NIRF, JoSAA cut-offs, entrance exams. About a minute...
  call npm run db:seed || (echo  [x] Loading data failed. See the messages above. & pause & exit /b 1)
  echo done> ".seeded-v3"
)

call npm run -s privacy:encrypt

rem Fast mode: build once, then serve the built app (every page opens in well under a second).
rem Development mode ("npm run dev") compiles each page the first time it is opened, which on
rem Windows can take 10 to 30 seconds per page. Run  start-seatwise.bat dev  if you are editing code.
echo.
if /i "%~1"=="dev" (
  echo  Starting in development mode at http://localhost:3000  (close this window to stop it)
  start "" cmd /c "timeout /t 12 >nul & start http://localhost:3000"
  call npm run dev
) else (
  echo  Building the fast version. This takes 1 to 2 minutes the first time...
  call npm run build || (echo  [x] Build failed. See the messages above. & pause & exit /b 1)
  echo.
  echo  Starting Seatwise at http://localhost:3000  (close this window to stop it)
  start "" cmd /c "timeout /t 6 >nul & start http://localhost:3000"
  call npm start
)
pause
