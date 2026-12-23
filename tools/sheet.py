"""img/art 의 그림을 한 장에 모아 눈으로 확인: python sheet.py 결과.jpg [시작 번호] [장수]"""
import sys, os
from PIL import Image, ImageDraw
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "img", "art")
from art_prompts import PROMPTS
ids = [i for i in PROMPTS if os.path.exists(os.path.join(D, i + ".webp"))]
a = int(sys.argv[2]) if len(sys.argv) > 2 else 0; n = int(sys.argv[3]) if len(sys.argv) > 3 else 40
ids = ids[a:a + n]; C = 8; S = 192
s = Image.new("RGB", (C * S, ((len(ids) + C - 1) // C) * S), "white"); d = ImageDraw.Draw(s)
for k, i in enumerate(ids):
    x, y = (k % C) * S, (k // C) * S
    s.paste(Image.open(os.path.join(D, i + ".webp")).resize((S, S)), (x, y)); d.rectangle((x, y, x + 78, y + 12), fill="black"); d.text((x + 2, y), i, fill="yellow")
s.save(sys.argv[1], quality=85); print(len(ids))
