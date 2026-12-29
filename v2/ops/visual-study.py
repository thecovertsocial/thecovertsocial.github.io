"""Offline retrieval study only. Never downloads files or accesses a collection."""
from hashlib import sha256
import json
from pathlib import Path
import re
from statistics import median
import sys
from time import perf_counter

from PIL import Image
import torch
from torchvision import models, transforms

docs = Path(__file__).resolve().parents[1] / "docs"
pilot, us, other, weights = map(Path, sys.argv[1:])
torch.set_num_threads(2)


def rows(file):
    return json.loads((docs / file).read_text())


def checked(path, digest):
    if sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError("Unexpected study input")
    return path


def photo(directory, row):
    name = row.get("name", row["code"] + ".jpg")
    if not (re.fullmatch(r"\d{8,14}(?:-(?:front_[a-z_]+|\d+))?\.jpg", name)
            and re.split(r"[.-]", name)[0] == row["code"]):
        raise ValueError("Unexpected photo name")
    path = checked(directory / name, row["sha256"])
    with Image.open(path) as image:
        return image.convert("RGB")


def brand(row):
    return "".join(c for c in row["brand"].lower() if c.isalnum())


first = rows("recognition-pilot.json")
refs = first + rows("recognition-us.json")
by_code = {r["code"]: i for i, r in enumerate(refs)}
gallery = [photo(pilot if i < len(first) else us, r) for i, r in enumerate(refs)]
queries = rows("alternate-views.json")
if len({r["sha256"] for r in refs + queries}) != len(refs + queries):
    raise ValueError("Repeated photo")
if len({q["code"] for q in queries}) != len(queries):
    raise ValueError("Repeated query")
for query in queries:
    ref = refs[by_code[query["code"]]]
    if any(query[key] != ref[key] for key in ("brand", "ids")):
        raise ValueError("Inconsistent labels")
if len(by_code) != len(refs) or any(q["ref"] == q["alt"] for q in queries):
    raise ValueError("Repeated reference or image")

architectures = [
    ("mobile", models.mobilenet_v3_small, "mobilenet.pth",
     "047dcff4addef86ea5bc2eff13c9614dc11f47ab1160d0a71a25e7db994f4e1f"),
    ("resnet", models.resnet18, "resnet.pth",
     "f37072fd47e89c5e827621c5baffa7500819f7896bbacec160b1a16c560e07ec"),
]

preprocess = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize([.485, .456, .406], [.229, .224, .225]),
])

for name, build, file, digest in architectures:
    net = build(weights=None)
    net.load_state_dict(torch.load(checked(weights / file, digest),
                                   map_location="cpu", weights_only=True))
    if name == "mobile":
        net.classifier = torch.nn.Identity()
    else:
        net.fc = torch.nn.Identity()
    net.eval()

    @torch.inference_mode()
    def describe(image):
        vector = net(preprocess(image)[None])
        return torch.nn.functional.normalize(vector)[0]

    index = torch.stack([describe(image) for image in gallery])
    # Alternate same-code photos, then a stricter cross-code comparison.
    for task in ["new-view", "different-code"]:
        cases = ([(by_code[q["code"]], photo(other, q)) for q in queries]
                 if task == "new-view" else list(enumerate(gallery)))
        scores = {"brand": [], "expression": [], "code": []}
        durations = []
        for pos, image in cases:
            start = perf_counter()
            sim = index @ describe(image)
            eligible = list(range(len(refs)))
            if task == "different-code":
                eligible.remove(pos)
                sim[pos] = -torch.inf
            top = sim.topk(3).indices.tolist()
            durations.append((perf_counter() - start) * 1000)
            for key in scores:
                def equivalent(i):
                    if key == "brand":
                        return brand(refs[i]) == brand(refs[pos])
                    if key == "expression":
                        return bool(set(refs[i]["ids"]) & set(refs[pos]["ids"]))
                    return i == pos
                if any(equivalent(i) for i in eligible):
                    scores[key].append(next((j for j, i in enumerate(top, 1)
                                             if equivalent(i)), 4))
        metrics = {k: {"eligible": len(v), "first": v.count(1),
                       "top3": sum(i <= 3 for i in v)}
                   for k, v in scores.items() if v}
        print(json.dumps(dict(model=name, test=task, n=len(cases),
                              warmMedianMs=round(median(durations), 1), **metrics)))
