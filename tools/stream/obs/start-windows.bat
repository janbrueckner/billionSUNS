@echo off
rem billionSUNS-Dauersendung starten (Windows). Doppelklick genügt.
rem Rechner am Netz nie in den Standby schicken; der Bildschirm darf ausgehen.
powercfg /change standby-timeout-ac 0
powercfg /change hibernate-timeout-ac 0
cd /d "%ProgramFiles%\obs-studio\bin\64bit"
start "" obs64.exe --profile "billionSUNS" --collection "billionSUNS" --startstreaming --disable-shutdown-check
