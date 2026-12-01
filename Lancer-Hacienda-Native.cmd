@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
    echo Node.js est necessaire pour lancer l'Hacienda.
    goto fail
)
if not exist "build\native-cave\bundle.js" (
    node tools\lba3\native-cave\build.cjs
    if errorlevel 1 goto fail
)
node tools\lba3\native-cave\serve.cjs --exterior --open %*
if errorlevel 1 goto fail
goto :eof
:fail
pause
