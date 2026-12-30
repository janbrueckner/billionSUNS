@echo off
rem billionSUNS - startet OBS mit laufendem Stream und startet es neu, falls es beendet wurde.
rem Zum Beenden erst dieses Fenster schliessen, dann OBS.
title billionSUNS Livestream
set "OBS=C:\Program Files\obs-studio\bin\64bit"
if not exist "%OBS%\obs64.exe" (
  echo OBS wurde nicht gefunden: %OBS%
  pause
  exit /b 1
)
:loop
tasklist /FI "IMAGENAME eq obs64.exe" | find /I "obs64.exe" >nul
if errorlevel 1 (
  rem Merker eines Absturzes entfernen, sonst wartet OBS ab Version 32 auf eine Rueckfrage
  if exist "%APPDATA%\obs-studio\.sentinel" rd /s /q "%APPDATA%\obs-studio\.sentinel"
  echo %date% %time% OBS wird gestartet
  start "" /D "%OBS%" obs64.exe --startstreaming --minimize-to-tray
)
timeout /t 60 /nobreak >nul
goto loop
