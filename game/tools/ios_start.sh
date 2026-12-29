#!/bin/bash
# Starts a simulator build of the app on one iOS version and reports whether it stays open.
# Use: ios_start.sh <App.app> <iOS versions, best first, or "newest">   (needs a Mac; called by .github/workflows/ios-old-new.yml)
set -u
APP="$1"; shift; LINE=""
if [ "$1" = newest ]; then
  LINE=$(xcrun simctl list runtimes available | grep '^iOS ' | sort -V -k2,2 | tail -1)
else
  for WANT in "$@"; do   # the first of these versions this Mac has or can get
    LINE=$(xcrun simctl list runtimes available | grep "^iOS $WANT " | head -1)
    if [ -z "$LINE" ]; then
      echo "Fetching the iOS $WANT simulator from Apple"
      xcodebuild -downloadPlatform iOS -buildVersion "$WANT" > runtime.log 2>&1 || echo "::warning title=iOS $WANT not available::$(tail -3 runtime.log | cut -c1-300 | tr '\n' ' ')"
      LINE=$(xcrun simctl list runtimes available | grep "^iOS $WANT " | head -1)
    fi
    [ -z "$LINE" ] || break
  done
fi
RUNTIME=$(echo "$LINE" | grep -oE 'com\.apple\.CoreSimulator\.SimRuntime\.iOS[-0-9]+' | head -1)
VERSION=$(echo "$LINE" | awk '{print $2}')
[ -n "$RUNTIME" ] || { xcrun simctl list runtimes; echo "::error title=Simulator::No such simulator on this Mac, so nothing was tested on it"; exit 2; }
# an iPhone this Mac already has for that iOS version, otherwise a new one
ID=$(xcrun simctl list devices available | awk -v want="-- iOS $VERSION --" '/^-- /{on=($0==want)} on && /iPhone/' | grep -oE '[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}' | head -1)
MADE=""
if [ -n "$ID" ]; then echo "Testing on an iPhone this Mac already has, iOS $VERSION"; else for TYPE in com.apple.CoreSimulator.SimDeviceType.iPhone-8-Plus $(xcrun simctl list devicetypes | grep -oE 'com\.apple\.CoreSimulator\.SimDeviceType\.iPhone[-0-9A-Za-z]+' | sort -rV); do
  ID=$(xcrun simctl create "start-$VERSION" "$TYPE" "$RUNTIME" 2>create.log) && { MADE=1; echo "Testing on $TYPE, iOS $VERSION"; break; }
  ID=""
done; fi
[ -n "$ID" ] || { xcrun simctl list runtimes; xcrun simctl list devicetypes; echo "::error title=iOS $VERSION::No iPhone could be made for this iOS version ($RUNTIME): $(tail -3 create.log 2>/dev/null | cut -c1-300 | tr '\n' ' ')"; exit 2; }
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
xcrun simctl shutdown "$ID"; [ -z "$MADE" ] || xcrun simctl delete "$ID"
exit $END
