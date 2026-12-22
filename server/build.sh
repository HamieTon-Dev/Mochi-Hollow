#!/bin/bash
# Makes the whole friends server into one file, dist/worker.js, that can be pasted into Cloudflare's editor in the browser
# (the owner's way: game/docs/store_guides/friends_server.html), and tries that file against an empty database.
# Usage, from anywhere:  bash server/build.sh        (NODE=/path/to/node if node is not on the PATH)
set -e
HERE=$(cd "$(dirname "$0")" && pwd -W 2>/dev/null || pwd)
NODE=${NODE:-node}
cd "$HERE/../game"
"$NODE" node_modules/rolldown/bin/cli.mjs ../server/worker.ts --file ../server/dist/bundle.js --format esm > /dev/null
{ echo "// Mochi Hollow friends server, made on $(date +%Y-%m-%d). Paste ALL of this file into Cloudflare's editor, in place of what is there."; cat ../server/dist/bundle.js; } > ../server/dist/worker.js
rm ../server/dist/bundle.js
if grep -qE '^import |require\(' ../server/dist/worker.js; then echo "The file still needs other files: it cannot be pasted."; exit 1; fi
"$NODE" ../server/try_bundle.mjs ../server/dist/worker.js
wc -c ../server/dist/worker.js | awk '{print $1 " bytes: server/dist/worker.js"}'
