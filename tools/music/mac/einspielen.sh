#!/bin/bash
# eine Spur einspielen: einspielen.sh <stück> <spur>
cd "$(dirname "$0")"; S=$1; n=$2; M=../midi/$S; O=wav/$S
if [ -f zust/$n.plist ]; then ./aurender render "BBC Symphony Orchestra" zust/$n.plist $M/$n.mid $O/$n.wav --wait 15 --set 30=0.3
else Z=zust_neu; [ -f $Z/$n.plist ] || Z=zust_si; ./aurender render "Splice INSTRUMENT" $Z/$n.plist $M/$n.mid $O/$n.wav --wait 30; fi 2>&1 | tail -1
