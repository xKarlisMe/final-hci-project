#!/bin/bash
# usage: shoot.sh <shot> <outname>
C="/c/Program Files/Google/Chrome/Application/chrome.exe"
DIR="$(cd "$(dirname "$0")" && pwd -W)"
"$C" --headless=new --disable-gpu --no-first-run --user-data-dir="$TEMP/dfa-shots-$1" --allow-file-access-from-files --hide-scrollbars \
  --window-size=500,892 --virtual-time-budget=15000 --screenshot="$DIR/raw-$1.png" "file:///$DIR/wrap.html?shot=$1" >/dev/null 2>&1
python - "$DIR/raw-$1.png" "$DIR/../screenshots/$2.png" <<'PY'
import sys; from PIL import Image
Image.open(sys.argv[1]).crop((0,0,412,892)).save(sys.argv[2])
PY
echo "$2 done"
