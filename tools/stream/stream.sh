#!/usr/bin/env bash
# billionSUNS-Dauersendung: Chrome zeigt die Reise (index.html?stream) auf einem virtuellen Bildschirm,
# ffmpeg schickt Bild und Ton per RTMP an YouTube. Für einen Linux-Server (Ubuntu/Debian, x86-64).
#   Einmalig:   sudo ./stream.sh install
#   Senden:     YT_KEY=xxxx-xxxx-xxxx-xxxx-xxxx ./stream.sh
#   Probelauf:  OUT=probe.mp4 SECS=60 ./stream.sh      (schreibt eine Datei statt zu senden)
set -euo pipefail
URL="${URL:-https://janbrueckner.github.io/sternenhimmel/?stream&lang=en}"
W="${W:-1920}"; H="${H:-1080}"; FPS="${FPS:-30}"; VBIT="${VBIT:-6000k}"
RESTART_H="${RESTART_H:-23}"      # Browser täglich frisch starten (Speicher), Unterbrechung nur wenige Sekunden
CHROME="${CHROME:-google-chrome}"

if [ "${1:-}" = install ]; then
  apt-get update
  apt-get install -y xvfb pulseaudio pulseaudio-utils ffmpeg wget fonts-dejavu-core
  if ! command -v google-chrome >/dev/null; then
    wget -qO /tmp/chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
    apt-get install -y /tmp/chrome.deb
  fi
  echo "Fertig. Start: YT_KEY=<Streamschlüssel> $0"; exit 0
fi

if [ -z "${OUT:-}" ] && [ -z "${YT_KEY:-}" ]; then echo "YT_KEY (Streamschlüssel aus YouTube Studio) fehlt." >&2; exit 1; fi
DEST="${OUT:-rtmp://a.rtmp.youtube.com/live2/${YT_KEY:-}}"
FMT=flv; [ -n "${OUT:-}" ] && FMT=mp4

export DISPLAY="${DISPLAY_NO:-:99}"
Xvfb "$DISPLAY" -screen 0 "${W}x${H}x24" -nolisten tcp >/dev/null 2>&1 &
XV=$!
pulseaudio --check 2>/dev/null || pulseaudio --start --exit-idle-time=-1 >/dev/null 2>&1 || true
pactl list short sinks 2>/dev/null | grep -q bsout || pactl load-module module-null-sink sink_name=bsout >/dev/null 2>&1 || true
pactl set-default-sink bsout 2>/dev/null || true
AUDIO=(-thread_queue_size 512 -f pulse -i bsout.monitor); pactl info >/dev/null 2>&1 || AUDIO=(-f lavfi -i anullsrc=r=44100:cl=stereo)
trap 'kill $XV 2>/dev/null; pkill -P $$ 2>/dev/null || true' EXIT

while true; do
  PROFILE="$(mktemp -d)"
  "$CHROME" --kiosk --no-first-run --no-default-browser-check --noerrdialogs --disable-infobars --disable-session-crashed-bubble \
    --autoplay-policy=no-user-gesture-required --window-position=0,0 --window-size="$W,$H" --user-data-dir="$PROFILE" \
    --ignore-gpu-blocklist --enable-unsafe-swiftshader --hide-scrollbars --lang=en-US --disable-features=Translate,TranslateUI --disable-translate ${CHROME_FLAGS:-} "$URL" >/dev/null 2>&1 &
  CH=$!
  sleep 20                                    # Laden, erste Überblendung
  LIMIT=$(( RESTART_H * 3600 )); [ -n "${SECS:-}" ] && LIMIT="$SECS"
  ffmpeg -hide_banner -loglevel warning -t "$LIMIT" \
    -thread_queue_size 512 -f x11grab -video_size "${W}x${H}" -framerate "$FPS" -draw_mouse 0 -i "$DISPLAY" "${AUDIO[@]}" \
    -c:v libx264 -preset veryfast -b:v "$VBIT" -maxrate "$VBIT" -bufsize 12000k -pix_fmt yuv420p -g $(( FPS * 2 )) -keyint_min $(( FPS * 2 )) \
    -c:a aac -b:a 160k -ar 44100 -f "$FMT" "$DEST" || sleep 5
  kill "$CH" 2>/dev/null || true; wait "$CH" 2>/dev/null || true; rm -rf "$PROFILE"
  [ -n "${OUT:-}" ] && break
done
