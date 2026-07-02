@echo off
setlocal

set "ROOT=%~dp0"

echo Starting Dressity backend and frontend...

start "Dressity Backend" cmd /k "cd /d "%ROOT%server" && npm run dev"
start "Dressity Frontend" cmd /k "cd /d "%ROOT%client" && npm run dev"

echo.
echo Open http://localhost:5173 in your browser.
echo.

endlocal
