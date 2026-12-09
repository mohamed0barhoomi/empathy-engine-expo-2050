"""
One-off asset preparation (already run; the results are in public/town).

    python scripts/convert-town.py <folder with the Poly Haven downloads>

Source: Poly Haven (https://polyhaven.com), all CC0. The 1k JPG maps are
re-saved as WebP and the sky is copied as it is. Prints where the sun is in
the sky image, which src/world/photo.ts needs to line the shadows up with it.
"""
import math, os, shutil, struct, sys
from PIL import Image

src = sys.argv[1]
out = os.path.join(os.path.dirname(__file__), '..', 'public', 'town')
os.makedirs(out, exist_ok=True)
for f in sorted(os.listdir(src)):
    if not f.endswith('.jpg'):
        continue
    im = Image.open(os.path.join(src, f))
    kind = f.rsplit('_', 1)[1][:-4]
    im = im.convert('L' if kind == 'rough' else 'RGB')
    im.save(os.path.join(out, f[:-4] + '.webp'), quality=90 if kind == 'nor' else 82, method=6)
shutil.copyfile(os.path.join(src, 'sky_2k.hdr'), os.path.join(out, 'sky_2k.hdr'))

# find the sun: the brightest spot of the Radiance (RGBE) picture
with open(os.path.join(src, 'sky_2k.hdr'), 'rb') as fh:
    data = fh.read()
pos = data.index(b'\n\n') + 2
end = data.index(b'\n', pos)
parts = data[pos:end].split()
h, w = int(parts[1]), int(parts[3])
pos = end + 1
best = (0.0, 0, 0)
for y in range(h):
    assert data[pos] == 2 and data[pos + 1] == 2
    pos += 4
    rows = []
    for _ in range(4):
        row = bytearray()
        while len(row) < w:
            n = data[pos]; pos += 1
            if n > 128:
                row += bytes([data[pos]]) * (n - 128); pos += 1
            else:
                row += data[pos:pos + n]; pos += n
        rows.append(row)
    for x in range(0, w, 2):
        e = rows[3][x]
        if e:
            v = (rows[0][x] + rows[1][x] + rows[2][x]) * math.ldexp(1, e - 136)
            if v > best[0]:
                best = (v, x, y)
_, x, y = best
print('size', w, h, 'sun at u', round(x / w, 4), 'v', round(y / h, 4), 'elevation', round(90 - y / h * 180, 1), 'deg')
