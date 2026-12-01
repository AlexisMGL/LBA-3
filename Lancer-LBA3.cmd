@echo off
setlocal
cd /d "%~dp0"
where npm.cmd >nul 2>&1
if errorlevel 1 (
    echo Node.js est introuvable. Installe Node.js puis relance ce fichier.
    pause
    exit /b 1
)
echo.
echo LBA 3 - Vingt ans plus tard
echo Attends la fin de la compilation, puis ouvre cette adresse dans ton navigateur :
echo http://localhost:8080/#game=lba2
echo.
echo Clique sur "Commencer l'aventure" pour activer les dialogues sonores.
echo Garde cette fenetre ouverte pendant que tu joues. Ctrl+C pour arreter.
echo.
call npm.cmd run dev
if errorlevel 1 pause
