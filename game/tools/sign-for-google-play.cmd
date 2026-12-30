@echo off
setlocal
rem Signs a Google Play bundle (.aab) with your own upload key. The key and its password stay on this PC.
rem Put this file next to MochiHollow-...-unsigned.aab and double-click it, or drop the .aab onto it.
set "KEYDIR=%USERPROFILE%\MochiHollowKeys"
set "KEY=%KEYDIR%\mochi-hollow-upload.jks"
set "AAB=%~1"
if not defined AAB for %%F in ("%~dp0*-unsigned.aab") do set "AAB=%%~fF"
if not exist "%AAB%" echo No "...-unsigned.aab" file found next to this script. & goto fail
set "JBIN=%JAVA_HOME%\bin"
if not exist "%JBIN%\jarsigner.exe" echo Java tools not found. Install a JDK 21 and set JAVA_HOME. & goto fail

if exist "%KEY%" goto sign
echo.
echo FIRST TIME: making your upload key.
echo Choose a password of at least 6 characters. Nothing shows while you type; that is normal.
echo Write it down somewhere safe. You need it for every update.
echo.
if not exist "%KEYDIR%" mkdir "%KEYDIR%"
"%JBIN%\keytool.exe" -genkeypair -keystore "%KEY%" -storetype PKCS12 -alias upload -keyalg RSA -keysize 4096 -validity 10950 -dname "CN=HamieTon.dev"
if errorlevel 1 goto fail

:sign
set "OUT=%AAB:-unsigned.aab=-signed.aab%"
if /i "%OUT%"=="%AAB%" echo The file name must end in -unsigned.aab & goto fail
echo.
echo Signing. Type your key password when asked.
"%JBIN%\jarsigner.exe" -sigalg SHA256withRSA -digestalg SHA-256 -keystore "%KEY%" -signedjar "%OUT%" "%AAB%" upload
if errorlevel 1 goto fail
"%JBIN%\jarsigner.exe" -verify "%OUT%" | findstr /c:"jar verified" >nul
if errorlevel 1 goto fail
echo.
echo DONE. Upload this file to Google Play:
echo   %OUT%
echo Back up this folder somewhere safe, and never share it:
echo   %KEYDIR%
if not defined NOPAUSE pause
exit /b 0

:fail
echo.
echo It did not work. Nothing was uploaded or changed on Google Play.
if not defined NOPAUSE pause
exit /b 1
