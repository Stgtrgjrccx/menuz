"""Packs the engine and artwork layers into one shareable file: python3 build-preview.py"""
import base64, json, pathlib
d = pathlib.Path(__file__).parent
layers = {p.stem.replace('-', ''): 'data:image/webp;base64,' + base64.b64encode(p.read_bytes()).decode() for p in sorted((d / 'assets').glob('*.webp'))}
h = (d / 'preview.src.html').read_text()
h = h.replace('/*ENGINE*/', (d / 'sara-mascot.js').read_text()).replace('/*LAYERS*/{}', json.dumps(layers))
(d / 'sara-preview.html').write_text(h)
