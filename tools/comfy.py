"""컴피(ComfyUI, FLUX.2 klein 4B)로 그림 뽑기. 컴피가 http://127.0.0.1:8188 에 켜져 있어야 한다.
쓰는 법: python comfy.py 이름 "영어 주문" [--n 1] [--size 768x768] [--seed 1]
결과는 컴피 출력 폴더의 cardgame/ 에 쌓인다."""
import argparse, json, time, urllib.request

OUT = "C:/Users/sjart/OneDrive/바탕 화면/게임개발/5. 마법소녀 모험/그림시안/"  # 컴피를 켠 쪽(마법소녀 도구)의 출력 폴더


def call(path, data=None):
    r = urllib.request.Request("http://127.0.0.1:8188" + path, json.dumps(data).encode() if data is not None else None, {"Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(r, timeout=60))


def graph(text, seed, prefix, w=768, h=768, steps=4):
    return {
        "unet": {"class_type": "UNETLoader", "inputs": {"unet_name": "flux-2-klein-4b-fp8.safetensors", "weight_dtype": "default"}},
        "clip": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen_3_4b_fp4_flux2.safetensors", "type": "flux2", "device": "default"}},
        "vae": {"class_type": "VAELoader", "inputs": {"vae_name": "flux2-vae.safetensors"}},
        "pos": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["clip", 0], "text": text}},
        "neg": {"class_type": "ConditioningZeroOut", "inputs": {"conditioning": ["pos", 0]}},
        "noise": {"class_type": "RandomNoise", "inputs": {"noise_seed": seed}},
        "samp": {"class_type": "KSamplerSelect", "inputs": {"sampler_name": "euler"}},
        "sig": {"class_type": "Flux2Scheduler", "inputs": {"steps": steps, "width": w, "height": h}},
        "lat": {"class_type": "EmptyFlux2LatentImage", "inputs": {"width": w, "height": h, "batch_size": 1}},
        "gui": {"class_type": "CFGGuider", "inputs": {"model": ["unet", 0], "positive": ["pos", 0], "negative": ["neg", 0], "cfg": 1}},
        "run": {"class_type": "SamplerCustomAdvanced", "inputs": {"noise": ["noise", 0], "guider": ["gui", 0], "sampler": ["samp", 0], "sigmas": ["sig", 0], "latent_image": ["lat", 0]}},
        "dec": {"class_type": "VAEDecode", "inputs": {"samples": ["run", 0], "vae": ["vae", 0]}},
        "save": {"class_type": "SaveImage", "inputs": {"images": ["dec", 0], "filename_prefix": prefix}},
    }


def submit(text, seed, prefix, **kw):
    return call("/prompt", {"prompt": graph(text, seed, prefix, **kw)})["prompt_id"]


def wait(pid):
    while True:
        h = call("/history/" + pid)
        if pid in h:
            break
        time.sleep(0.5)
    st = h[pid]["status"]
    if st["status_str"] != "success":
        raise SystemExit(str(st)[-1500:])
    x = [x for o in h[pid]["outputs"].values() for x in o.get("images", [])][0]
    return OUT + (x["subfolder"] + "/" if x["subfolder"] else "") + x["filename"]


if __name__ == "__main__":
    a = argparse.ArgumentParser()
    a.add_argument("name"); a.add_argument("text")
    a.add_argument("--n", type=int, default=1); a.add_argument("--size", default="768x768"); a.add_argument("--seed", type=int, default=1)
    o = a.parse_args()
    w, h = map(int, o.size.split("x"))
    for s in range(o.seed, o.seed + o.n):
        t = time.time()
        print(wait(submit(o.text, s, "cardgame/" + o.name, w=w, h=h)), round(time.time() - t), "s", flush=True)
