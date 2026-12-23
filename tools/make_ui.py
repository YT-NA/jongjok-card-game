"""화면 그림(배경·카드 뒷면·종이)과 이펙트를 뽑아 ../img/ui, ../img/fx 에 넣는다. 이미 있으면 건너뛴다.
쓰는 법: (컴피 파이썬) python make_ui.py [이름 ...] [--seed 2]   이름을 주면 그것만 다시 뽑는다."""
import sys, os
import numpy as np
from PIL import Image
from comfy import submit, wait
from art_prompts import STYLE

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "img")
MIN = "Korean folk painting (minhwa) style, bold black brush ink outlines, flat traditional Korean colors, hand-painted look. No text, no letters."
FX = " Cartoon game visual effect sprite, bright glowing saturated colors, thick shapes, centered, isolated on a pure solid black background (#000000). No text, no characters."

# 이름: (주문, 가로, 세로, 종류, 결과 긴 변)
UI = {
 "bg_board": ("Top-down view of an empty Korean village courtyard (madang) game board: a big woven straw mat in the center on packed yellow earth, a few pebbles and tufts of grass at the edges, a low stone wall border. Very simple, calm, empty in the middle, muted warm colors, slightly dark so game pieces stand out. " + MIN, 1344, 768, "jpg", 1344),
 "bg_menu": ("A lively Korean folk festival scene in a village courtyard at dusk with paper lanterns and a big full moon: a chubby pig in armor, a small green lizard wizard, a round star-speckled owl, a grubby goblin fairy, a goofy cross-eyed tiger and a pot-bellied red-bearded dwarf with a hammer all dancing together in a circle. Characters around the edges, the middle of the picture is calmer and darker. " + MIN, 1344, 768, "jpg", 1344),
 "card_back": ("A playing card back design: a symmetrical Korean traditional pattern with a red and blue taegeuk swirl in the center, surrounded by dancheong lotus patterns and clouds in deep indigo, red, jade green and gold, with a thin gold frame. Flat, ornamental, fills the entire image edge to edge. " + MIN, 512, 720, "jpg", 384),
 "paper": ("A flat blank sheet of aged cream-colored Korean hanji mulberry paper texture with subtle fibers and very faint stains, evenly lit, nothing drawn on it, fills the entire image. No text.", 512, 720, "jpg", 384),
 "wood": ("A flat texture of dark black lacquered wood with a delicate mother-of-pearl inlay (Korean najeonchilgi) pattern of small cranes, clouds and plum blossoms shimmering in pearl colors, mostly dark, fills the entire image, seamless feel. No text.", 1344, 512, "jpg", 1024),
}
FXS = {
 "fx_slash": "Three sharp white-yellow claw slash streaks, diagonal, with small sparks." + FX,
 "fx_hit": "A comic impact star burst, white core with orange and yellow jagged spikes." + FX,
 "fx_boom": "A big round fiery explosion with orange and yellow flames and flying debris." + FX,
 "fx_poof": "A soft round puff of white and pale gray cartoon smoke clouds, like something just vanished." + FX,
 "fx_heal": "A cluster of bright green plus signs and soft green sparkles rising upward." + FX,
 "fx_buff": "Golden upward-pointing chevron arrows with golden sparkles and stars rising." + FX,
 "fx_debuff": "Purple downward-pointing chevron arrows with dark violet drips falling." + FX,
 "fx_shield": "A round translucent golden energy bubble shield ring with hexagon pattern, hollow center." + FX,
 "fx_poison": "A bubbling toxic green gas cloud with small green bubbles and a faint skull shape." + FX,
 "fx_freeze": "A burst of sharp light-blue ice crystals and white snowflakes." + FX,
 "fx_fire": "A single ball of roaring orange-red fire with flame tongues." + FX,
 "fx_bolt": "A thick jagged bright yellow-white lightning bolt striking downward with sparks." + FX,
 "fx_star": "A burst of twinkling purple and blue stars and a small swirling galaxy." + FX,
 "fx_summon": "A ring of brown dust puffs and small pebbles kicked up from the ground, hollow center, seen slightly from above." + FX,
 "fx_magic": "A glowing circular magic rune circle in cyan and white light, seen from the front, hollow center." + FX,
}


def blackkey(src, out, size):
    a = np.asarray(Image.open(src).convert("RGB")).astype(float)
    m = a.max(2)
    alpha = np.clip((m - 14) / (255 - 14), 0, 1)
    h, w = m.shape
    edge = np.minimum(np.minimum(np.arange(w), np.arange(w)[::-1])[None, :], np.minimum(np.arange(h), np.arange(h)[::-1])[:, None])
    alpha *= np.clip(edge / (min(w, h) * .06), 0, 1)
    rgb = np.clip(a * 255 / np.maximum(m, 1)[..., None], 0, 255)
    im = Image.fromarray(np.dstack([rgb, alpha * 255]).astype("uint8"), "RGBA")
    box = im.getchannel("A").point(lambda v: 255 if v > 12 else 0).getbbox()
    im = im.crop(box); im.thumbnail((size, size), Image.LANCZOS)
    im.save(out, "WEBP", quality=84, method=6)


args = [a for a in sys.argv[1:] if not a.startswith("--")]
seed = int(sys.argv[sys.argv.index("--seed") + 1]) if "--seed" in sys.argv else 1
if "--seed" in sys.argv: args = [a for a in args if a != str(seed)]
os.makedirs(os.path.join(ROOT, "ui"), exist_ok=True); os.makedirs(os.path.join(ROOT, "fx"), exist_ok=True)
jobs = []
for k, (p, w, h, kind, size) in UI.items():
    out = os.path.join(ROOT, "ui", k + ".jpg")
    if (args and k not in args) or (not args and os.path.exists(out)): continue
    jobs.append((k, out, size, submit(p, seed, "cardgame/ui_" + k, w=w, h=h)))
for k, p in FXS.items():
    out = os.path.join(ROOT, "fx", k + ".webp")
    if (args and k not in args) or (not args and os.path.exists(out)): continue
    jobs.append((k, out, 256, submit(p, seed, "cardgame/" + k, w=768, h=768)))
print(len(jobs), "jobs", flush=True)
for k, out, size, pid in jobs:
    f = wait(pid)
    if out.endswith(".jpg"):
        im = Image.open(f).convert("RGB"); im.thumbnail((size, size), Image.LANCZOS); im.save(out, quality=84, optimize=True, progressive=True)
    else:
        blackkey(f, out, size)
    print(k, flush=True)
