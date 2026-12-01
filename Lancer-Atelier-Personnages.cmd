@echo off
cd /d "%~dp0"
node tools/lba3/character-studio/server.cjs --open
if errorlevel 1 pause
