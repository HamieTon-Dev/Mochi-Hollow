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
PID=$(xcrun simctl launch "$ID" dev.hamieton.mochihollow | awk '{print $2}')
sleep 45
if [ -n "$PID" ] && kill -0 "$PID" 2>/dev/null; then
  xcrun simctl io "$ID" screenshot "start-$VERSION.png"
  echo "::notice title=iOS $VERSION::The app opened and stayed open"; END=0
else
  sleep 10
  LOG=$(find "$HOME/Library/Logs/DiagnosticReports" -name 'App-*.ips' -newer before 2>/dev/null | head -1)
  WHY="no crash report was found"
  if [ -n "$LOG" ]; then
    WHY=$(grep -E -A12 '"(termination|exception|asi)"' "$LOG" | grep -iE 'symbol|library|reason|indicator|"type"|signal|error' | head -8 | cut -c1-300 | tr '\n' ' ' | sed 's/%/%25/g')
    head -c 15000 "$LOG"
  fi
  echo "::error title=iOS $VERSION::The app closed by itself: $WHY"; END=1
fi
xcrun simctl shutdown "$ID"; xcrun simctl delete "$ID"
exit $END
