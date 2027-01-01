"""Merge the November customer uploads without repeating existing model/grade entries.
PDF photography is extracted independently of the supplier's page furniture.
"""
import copy, hashlib, json, pathlib, re
import pymupdf
root = pathlib.Path(__file__).resolve().parents[1]
read = lambda p: json.loads((root / p).read_text())
write = lambda p, value: (root / p).write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')
catalog = read('data/catalog.json')
imports = read('data/flooring-imports.json')
files = {'classen': 'ClassenLaminateFlooring1.pdf', 'camsan': 'CamsanLaminateFlooring1.pdf', 'krono': 'KRONO Turkey modera🇹🇷.pdf'}
# The reviewed page mapping uses identical page renderings in the two Classen editions.
matches = read('tmp/pdfs/flooring-2026-11-07/classen-matches.json')
by_old_page = {p['flooring']['page']: p for p in catalog['products'] if p['category'] == 'classen' and 'ClassenLaminateFlooring.pdf#' in p['sourceUrl']}
updated = []
for match in matches:
    if match['error'] != 0 or match['oldPage'] not in by_old_page:
        continue
    p = by_old_page[match['oldPage']]
    p['flooring']['page'] = match['page']
    p['sourceUrl'] = p['sourceImageUrl'] = 'customer-upload://' + files['classen'] + '#page=' + str(match['page'])
    updated.append(p['code'])
# Page 3 is the one decor absent from the previous edition.
if not any(p['category'] == 'classen' and p['code'] == '64509' for p in catalog['products']):
    template = next(p for p in catalog['products'] if p['category'] == 'classen' and p['code'] == '65818')
    p = copy.deepcopy(template)
    p.update(id='classen-832-4-64509', slug='classen-832-4-64509', code='64509', name={'en': 'Walnut Red 64509', 'ar': 'Walnut Red 64509'})
    doc = pymupdf.open(pathlib.Path.home() / 'Downloads' / files['classen'])
    page = doc[2]
    paths = []
    for kind, box in [('room', (.003, .125, .997, .366)), ('finish', (.085, .49, .448, .884))]:
        rect = pymupdf.Rect(*(v * (page.rect.width if i % 2 == 0 else page.rect.height) for i, v in enumerate(box)))
        pix = page.get_pixmap(clip=rect, matrix=pymupdf.Matrix(2, 2))
        from PIL import Image
        im = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
        dest = '/catalog/classen/' + kind + '-64509-2026-11-07.webp'
        im.save(root / ('public' + dest), 'WEBP', quality=88)
        paths.append(dest)
        if kind == 'room': p.update(imageWidth=im.width, imageHeight=im.height)
    p.update(image=paths[0], originalImage='public' + paths[0], sourceSha256=hashlib.sha256((root / ('public' + paths[0])).read_bytes()).hexdigest())
    p['additionalImages'] = [{'image': paths[1], 'label': {'en': 'Finish sample', 'ar': 'عينة التشطيب'}}]
    p['flooring']['page'] = 3
    p['sourceUrl'] = p['sourceImageUrl'] = 'customer-upload://' + files['classen'] + '#page=3'
    catalog['products'].append(p)
# Extract clean plank details, excluding the supplier logo at the right edge.
krono_doc = pymupdf.open(pathlib.Path.home() / 'Downloads' / files['krono'])
for p in catalog['products']:
    if p['category'] == 'krono' and p['code'] in ['8096', '5985']:
        page = krono_doc[2 if p['code'] == '8096' else 4]
        w, h = page.rect.width, page.rect.height
        pix = page.get_pixmap(clip=pymupdf.Rect(.05*w, .22*h, .82*w, .73*h), matrix=pymupdf.Matrix(2, 2))
        from PIL import Image
        im = Image.frombytes('RGB', (pix.width, pix.height), pix.samples)
        dest = '/catalog/krono/board-' + p['code'] + '-2026-11-07.webp'
        im.save(root / ('public' + dest), 'WEBP', quality=88)
        p['additionalImages'][0]['image'] = dest
# Deduplicate only identical brand/model/collection specifications: different grades are real variants.
seen = set(); unique = []; removed = []
for p in catalog['products']:
    if p['category'] in files:
        key = (p['category'], p['code'].casefold(), p['flooring']['series'], json.dumps(p['flooring']['features'], sort_keys=True))
        if key in seen:
            removed.append(p['slug']); continue
        seen.add(key)
    unique.append(p)
catalog['products'] = unique
for c in catalog['categories']:
    if c['slug'] == 'classen': c['source'] = 'customer-upload://' + files['classen']
for brand, file in files.items():
    entry = next(s for s in imports['sources'] if s['brand'] == brand)
    if brand == 'classen' and entry['file'] != file: entry['previousEdition'] = {k: entry[k] for k in ['file', 'sha256']}
    entry.update(file=file, sha256=hashlib.sha256((pathlib.Path.home() / 'Downloads' / file).read_bytes()).hexdigest(), products=sum(p['category'] == brand for p in unique))
imports['review20261107'] = {'unrelatedProductsSha256': hashlib.sha256(json.dumps([p for p in unique if p['family'] != 'flooring' and p['category'] != 'wpc-interior-doors'], ensure_ascii=False, separators=(',', ':')).encode()).hexdigest(), 'newModels': ['classen-832-4-64509'], 'duplicateUploadsSkipped': ['camsan', 'krono'], 'matchingClassenModels': 93, 'removedDuplicateListings': removed, 'notes': 'Keep unique models from the previous Classen edition and distinct Çamsan wear-grade variants. Supplier page headers, profiles and footers excluded from photos; Elmelegi branding is rendered by ProductImageBrand.'}
write('data/catalog.json', catalog); write('data/flooring-imports.json', imports)
print('Updated Classen references:', len(updated), 'Brand totals:', {b: sum(p['category'] == b for p in unique) for b in files})
