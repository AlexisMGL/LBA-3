@echo off
cd /d "%~dp0"
if not exist "build\native-cave\bundle.js" node tools\lba3\native-cave\build.cjs
if errorlevel 1 goto fail
node tools\lba3\native-cave\serve.cjs --open
goto :eof
:fail
pause
