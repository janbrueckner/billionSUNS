#!/bin/bash
# alle Spuren eines Stücks einspielen, fünf gleichzeitig: alle.sh <stück> <auftragsdatei> (Zeilen: spur zustand)
cd "$(dirname "$0")"; export S=$1
xargs -P5 -L1 bash -c './einspielen.sh "$S" "$0" "$1"' < "$2"
