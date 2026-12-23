"""카드 그림을 한꺼번에 뽑아 ../img/art/<id>.webp 로 넣는다. 이미 있는 것은 건너뛴다.
쓰는 법: (컴피 파이썬) python make_art.py [id ...] [--redo] [--seed 2]"""
import sys, os
from PIL import Image
from comfy import submit, wait
from art_prompts import PROMPTS

DST = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "img", "art")
os.makedirs(DST, exist_ok=True)
args = [a for a in sys.argv[1:] if not a.startswith("--")]
redo = "--redo" in sys.argv
seed = int(sys.argv[sys.argv.index("--seed") + 1]) if "--seed" in sys.argv else 1
if "--seed" in sys.argv: args = [a for a in args if a != str(seed)]
ids = args or list(PROMPTS)
jobs = []
for i in ids:
    out = os.path.join(DST, i + ".webp")
    if os.path.exists(out) and not redo and not args:
        continue
    jobs.append((i, out, submit(PROMPTS[i], seed, "cardgame/art_" + i)))
print(len(jobs), "jobs", flush=True)
for n, (i, out, pid) in enumerate(jobs):
    f = wait(pid)
    Image.open(f).convert("RGB").resize((384, 384), Image.LANCZOS).save(out, "WEBP", quality=82, method=6)
    print(n + 1, i, flush=True)
