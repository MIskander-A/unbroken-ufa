"""Stitches viewport screenshots made by scripts/final-shots.mjs into full-page overview JPGs."""
import json
from pathlib import Path
from PIL import Image

root = Path("preview")
segments = root / "_segments"
for name, width, target_width in [("desktop", 1440, 1200), ("mobile", 390, 390)]:
    meta = json.loads((segments / f"_{name}-meta.json").read_text(encoding="utf-8"))
    height = int(meta["height"])
    canvas = Image.new("RGB", (width, height), "#f2ede4")
    for item in meta["segments"]:
        y = int(item["y"])
        actual = int(item["actual"])
        image = Image.open(segments / item["file"]).convert("RGB")
        # The last screenshot is clamped to the bottom of the page: skip its overlapping top.
        skip_top = y - actual
        visible = min(image.height - skip_top, height - y)
        piece = image.crop((0, skip_top, width, skip_top + visible))
        canvas.paste(piece, (0, y))
    ratio = target_width / canvas.width
    overview = canvas.resize((target_width, round(canvas.height * ratio)), Image.Resampling.LANCZOS)
    overview.save(root / f"{name}-full.jpg", quality=86, optimize=True, progressive=True)
    print(f"{name}: {overview.size} from {len(meta['segments'])} segments")
