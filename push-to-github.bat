@echo off
setlocal
title Seatwise: push to GitHub
cd /d "%~dp0"
set REPO=https://github.com/saipavaniv/Seatwise_MiniProject.git

where git >nul 2>nul || (echo  [x] Git is not installed. Get it from https://git-scm.com/download/win, then run this again. & pause & exit /b 1)

if not exist ".git" (
  git init -q
  echo  [ok] Created a Git repository here
)

rem Use your existing Git name and email if you have them; otherwise set them for this project only.
git config user.name >nul 2>nul || git config user.name "Sai Pavani V"
git config user.email >nul 2>nul || git config user.email "saipavaniv@users.noreply.github.com"

git add -A

rem Safety check: stop if anything secret or personal is about to be uploaded.
git diff --cached --name-only | findstr /r /i /c:"^\.env$" /c:"^\.env\.[^e]" /c:"^uploads/" /c:"\.pem$" /c:"\.key$" >nul && (
  echo  [x] A secret or uploaded file is staged. Nothing was pushed. Check .gitignore.
  git reset -q
  pause & exit /b 1
)
echo  [ok] Safety check passed: no .env, keys or student uploads included

git diff --cached --quiet
if errorlevel 1 (
  git commit -q -m "Seatwise: consent-based college discovery and admissions platform" || (echo  [x] Commit failed. & pause & exit /b 1)
  echo  [ok] Committed
) else (
  echo  [ok] Nothing new to commit
)

git branch -M main
git remote get-url origin >nul 2>nul && git remote set-url origin %REPO% || git remote add origin %REPO%

echo.
echo  Pushing to %REPO%
echo  A GitHub sign-in window may open the first time. Sign in as saipavaniv.
git push -u origin main || (echo  [x] Push failed. See the message above. & pause & exit /b 1)

echo.
echo  [ok] Done: https://github.com/saipavaniv/Seatwise_MiniProject
pause
