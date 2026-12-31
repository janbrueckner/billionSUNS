#!/bin/zsh
# Baut aurender (braucht nur die Xcode Command Line Tools).
cd "$(dirname "$0")"
swiftc -O -o aurender AURender.swift -framework AVFoundation -framework AudioToolbox -framework AppKit -framework CoreAudioKit
