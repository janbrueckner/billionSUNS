#!/bin/bash
# eine Spur einspielen: einspielen.sh <stück> <spur> [zustand]   (läuft im Ordner render/mac)
cd "$(dirname "$0")"; S=$1; n=$2; z=${3:-$2}; M=../midi/$S; O=wav/$S; mkdir -p "$O"
if [ -f zust/$z.plist ]; then ./aurender render "BBC Symphony Orchestra" zust/$z.plist $M/$n.mid $O/$n.wav --wait 15 --set 30=0.3
elif [ -f "zust_lea/$z.plist" ]; then ./aurender render "Lea Bertucci - Acoustic Shadows" "zust_lea/$z.plist" $M/$n.mid $O/$n.wav --wait 5
else Z=zust_neu; [ -f $Z/$z.plist ] || Z=zust_pads; [ -f $Z/$z.plist ] || Z=zust_si; ./aurender render "Splice INSTRUMENT" $Z/$z.plist $M/$n.mid $O/$n.wav --wait 25; fi 2>&1 | tail -1
