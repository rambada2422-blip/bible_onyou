@echo off
setlocal
cd /d "%~dp0"
if not exist "tools\onyou-local.cjs" (
  echo Please extract the entire ZIP before running this file.
  pause
  exit /b 1
)
where.exe node.exe >nul 2>&1
if errorlevel 1 (
  echo Node.js 18 or newer is required to run this local game.
  pause
  exit /b 1
)
echo Building the game. Keep this window open while playing.
if /i "%~1"=="--test" (
  node.exe "tools\onyou-local.cjs" --test
) else (
  node.exe "tools\onyou-local.cjs"
)
if errorlevel 1 (
  pause
  exit /b 1
)
