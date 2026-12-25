#!/bin/bash
# Makes the owner's PDFs from the HTML pages in this folder, with Microsoft Edge (Windows).
# Usage, from this folder:  bash make.sh "<output folder>"
set -e
HERE=$(cd "$(dirname "$0")" && pwd -W 2>/dev/null || pwd)
OUT=${1:?output folder}
mkdir -p "$OUT"
OUT=$(cd "$OUT" && pwd -W 2>/dev/null || pwd)
EDGE="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
PROFILE="${TEMP:-/tmp}/mochi-guide-edge"
make() {
  "$EDGE" --headless=new --disable-gpu --no-first-run --user-data-dir="$PROFILE" --no-pdf-header-footer \
    --print-to-pdf="$OUT/$2" "file:///$HERE/$1" > /dev/null 2>&1
  ls -la "$OUT/$2" | awk '{print $5, $NF}'
}
make apple_purchases.html "Mochi Hollow - App Store purchases, step by step.pdf"
[ -f "$HERE/admob.html" ] && make admob.html "Mochi Hollow - Google AdMob, step by step.pdf"
if [ -f "$HERE/friends_server.html" ]; then
  make friends_server.html "Mochi Hollow - Friends server, step by step.pdf"
  # the one file the owner pastes into Cloudflare's editor; as .txt so a double-click opens it in Notepad
  NODE=${NODE:-node} bash "$HERE/../../../server/build.sh" > /dev/null && cp "$HERE/../../../server/dist/worker.js" "$OUT/friends-server.txt" && ls -la "$OUT/friends-server.txt" | awk '{print $5, $NF}'
fi
exit 0
