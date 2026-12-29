#!/bin/bash
# Starts a simulator build of the app on one iOS version and reports whether it stays open.
# Use: ios_start.sh <App.app> <iOS version, or "newest">   (needs a Mac; called by .github/workflows/ios-old-new.yml)
set -u
APP="$1"; WANT="$2"
if [ "$WANT" != newest ]; then
  if ! xcrun simctl list runtimes available | grep -q "^iOS $WANT "; then
    echo "Fetching the iOS $WANT simulator from Apple"
    xcodebuild -downloadPlatform iOS -buildVersion "$WANT" > runtime.log 2>&1 || { tail -5 runtime.log; echo "::error title=iOS $WANT::This Mac could not get the iOS $WANT simulator, so nothing was tested on it"; exit 2; }
  fi
  LINE=$(xcrun simctl list runtimes available | grep "^iOS $WANT " | head -1)
else
  LINE=$(xcrun simctl list runtimes available | grep '^iOS ' | sort -V -k2,2 | tail -1)
fi
RUNTIME=$(echo "$LINE" | grep -oE 'com\.apple\.CoreSimulator\.SimRuntime\.iOS[-0-9]+' | head -1)
VERSION=$(echo "$LINE" | awk '{print $2}')
[ -n "$RUNTIME" ] || { xcrun simctl list runtimes; echo "::error title=iOS $WANT::No such simulator on this Mac, so nothing was tested on it"; exit 2; }
ID=""
for TYPE in iPhone-8-Plus iPhone-14 iPhone-16 iPhone-17; do
  ID=$(xcrun simctl create "start-$VERSION" "com.apple.CoreSimulator.SimDeviceType.$TYPE" "$RUNTIME" 2>/dev/null) && { echo "Testing on $TYPE, iOS $VERSION"; break; }
  ID=""
done
[ -n "$ID" ] || { echo "::error title=iOS $VERSION::No iPhone could be made for this iOS version"; exit 2; }
xcrun simctl boot "$ID" && xcrun simctl bootstatus "$ID" > /dev/null
xcrun simctl install "$ID" "$APP" || { echo "::error title=iOS $VERSION::The app could not be installed"; exit 2; }
touch before
# what the app and the system's loader print goes to said.txt: a missing part of iOS is named there
xcrun simctl launch --console-pty --terminate-running-process "$ID" dev.hamieton.mochihollow > said.txt 2>&1 &
sleep 60
xcrun simctl spawn "$ID" launchctl list | grep dev.hamieton.mochihollow
if xcrun simctl spawn "$ID" launchctl list | grep dev.hamieton.mochihollow | grep -qE '^[0-9]+'; then
  xcrun simctl io "$ID" screenshot "start-$VERSION.png"
  echo "::notice title=iOS $VERSION::The app opened and stayed open"; END=0
else
  sleep 20
  tell() { [ -z "$2" ] || echo "::error title=iOS $VERSION, $1::$(printf '%s' "$2" | cut -c1-600 | head -c 3500 | sed 's/%/%25/g' | tr -d '\r' | awk '{printf "%s%%0A", $0}')"; }
  echo "::error title=iOS $VERSION::The app closed by itself"; END=1
  tell "what it said" "$(head -c 3000 said.txt)"
  LOG=$(find "$HOME/Library/Logs/DiagnosticReports" "$HOME/Library/Developer/CoreSimulator/Devices/$ID/data/Library/Logs" -name '*.ips' -newer before 2>/dev/null | grep -E '/App[-_]' | head -1)
  if [ -n "$LOG" ]; then
    tell "crash report" "$(python3 - "$LOG" <<'PY'
import json, sys
d = json.loads(open(sys.argv[1]).read().split('\n', 1)[1])
print(json.dumps({k: d.get(k) for k in ('exception', 'termination', 'asi')}))
im = d.get('usedImages', [])
for t in d.get('threads', []):
    if t.get('triggered'):
        for f in t['frames'][:22]: print(im[f['imageIndex']].get('name'), f.get('symbol', hex(f['imageOffset'])), f.get('sourceFile', ''), f.get('sourceLine', ''))
PY
)"
  fi
  tell "system log" "$(xcrun simctl spawn "$ID" log show --last 3m --style compact --predicate '(process == "App" AND messageType >= 16) OR (eventMessage CONTAINS "dev.hamieton.mochihollow" AND eventMessage CONTAINS[c] "exit") OR (eventMessage CONTAINS "Symbol not found") OR (eventMessage CONTAINS "Library not loaded")' 2>&1 | tail -25)"
fi
xcrun simctl shutdown "$ID"; xcrun simctl delete "$ID"
exit $END
