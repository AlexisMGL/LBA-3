@echo off
setlocal
cd /d "%~dp0"
node tools\lba3\native-cave\build.cjs
if errorlevel 1 goto fail
node tools\lba3\native-cave\serve.cjs --exterior --mission --open
if errorlevel 1 goto fail
goto :eof
:fail
pause
