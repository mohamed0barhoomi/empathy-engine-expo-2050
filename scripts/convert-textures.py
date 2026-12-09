"""One-off: turn the Rocketbox 12 MB TGA colour textures into 1024 px WebP.
   python scripts/convert-textures.py <folder with the Rocketbox download>"""
import sys, os, glob
from PIL import Image
src, out = sys.argv[1], os.path.join('public', 'people')
os.makedirs(out, exist_ok=True)
for d in sorted(os.listdir(os.path.join(src, 'raw'))):
    for f in glob.glob(os.path.join(src, 'raw', d, '*_color.tga')):
        kind = 'opacity' if '_opacity_' in f else 'head' if '_head_' in f else 'body'
        im = Image.open(f)
        im = im.convert('RGBA' if kind == 'opacity' else 'RGB').resize((1024, 1024), Image.LANCZOS)
        im.save(os.path.join(out, f'{d}_{kind}.webp'), quality=88, method=4)
    print(d)
