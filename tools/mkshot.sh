#!/bin/bash
# 시험 화면 찍기: tools/mkshot.sh 이름 '실행할 자바스크립트' [가로 세로]
#   지금의 index.html 에 코드를 덧붙인 _shot_이름.html 을 만들어 _shot_이름.png 로 찍는다
cd "$(dirname "$0")/.." || exit 1
python - "$1" "$2" <<'PY'
import sys
name, code = sys.argv[1], sys.argv[2]
s = open('index.html', encoding='utf-8').read()
s = s.replace('</body>', '<script>window.runAI=()=>{};window.onerror=(m)=>{document.title="ERR "+m};setTimeout(()=>{try{' + code + '}catch(e){document.title="ERR "+e.message;document.body.insertAdjacentHTML("beforeend","<pre style=\'position:fixed;top:0;left:0;z-index:9999;background:#fff;color:#c00\'>"+e.stack+"</pre>")}},400);</script></body>')
open('_shot_' + name + '.html', 'w', encoding='utf-8', newline='\n').write(s)
PY
bash tools/shot.sh "_shot_$1.html" "$(pwd -W)/_shot_$1.png" ${3:-1280} ${4:-720}
