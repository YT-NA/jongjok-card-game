#!/bin/bash
# 화면 찍기: tools/shot.sh 페이지.html 결과.png [가로 세로]   (엣지를 창 없이 띄워 한 장 찍는다)
D="$(cd "$(dirname "$0")/.." && pwd -W)"
"/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --disable-gpu --hide-scrollbars --allow-file-access-from-files \
  --user-data-dir="$TEMP/edge-shot" --window-size=${3:-1280},${4:-720} --virtual-time-budget=6000 --screenshot="$2" "file:///$D/$1" >/dev/null 2>&1
ls -l "$2" | awk '{print $5}'
