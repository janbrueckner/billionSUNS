#!/bin/bash
# billionSUNS-Dauersendung starten (Mac). Doppelklick genügt.
# caffeinate hält den Mac wach, solange OBS läuft; der Bildschirm darf ausgehen.
open -W -a OBS --args --profile "billionSUNS" --collection "billionSUNS" --startstreaming --disable-shutdown-check &
sleep 5
caffeinate -i -s -w "$(pgrep -x OBS | head -1)"
