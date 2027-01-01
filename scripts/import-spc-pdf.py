"""Import only the seven finishes in the customer's October SPC PDF.
Render first with pdftoppm -scale-to 1500 -png into tmp/pdfs/spc-2026/page.
Room photos and samples are cropped directly; no synthetic room composites.
"""
import hashlib, json, pathlib
from PIL import Image

source = pathlib.Path('/Users/work/Downloads/SPC Flooring-1.pdf')
root = pathlib.Path('tmp/pdfs/spc-2026')
out = pathlib.Path('public/catalog/spc')
out.mkdir(parents=True, exist_ok=True)
local = lambda en, ar: {'en': en, 'ar': ar}
def feature(en, ar, value_en, value_ar):
    return {'label': local(en, ar), 'value': local(value_en, value_ar)}
features = [
    feature('Available thicknesses', 'السُمك المتاح', '4 / 5 mm', '4 / 5 مم'),
    feature('Plank size', 'مقاس اللوح', '180 × 1220 mm', '180 × 1220 مم'),
    feature('Water resistance', 'مقاومة الماء', 'Waterproof', 'مقاوم للماء'),
    feature('Installation', 'التركيب', 'I4F drop-lock click system', 'نظام كليك I4F للتعشيق'),
    feature('Underlay', 'الطبقة السفلية', '1 mm IXPE backing', 'طبقة IXPE بسُمك 1 مم'),
]
models = [
    (4, 'Heritage', 'هيريتج', '1223-24', 'WoodLine'),
    (5, 'Cedar', 'سيدر', '1113-37', 'WoodLine'),
    (6, 'Earth', 'إيرث', 'YSD 1328-3', 'Majestic Forest'),
    (7, 'Barkwood', 'باركوود', '10381-15', 'WoodLine'),
    (8, 'Barkwood', 'باركوود', '3014-8', 'WoodLine'),
    (9, 'Smoky', 'سموكي', '0050-2', 'WoodLine'),
    (10, 'Barkwood', 'باركوود', '1359-3', 'WoodLine'),
]
products = []
for page, name, name_ar, code, series in models:
    image = Image.open(root / f'page-{page:02}.png').convert('RGB')
    def crop(kind, box):
        w, h = image.size
        result = image.crop(tuple(round(v * (w if i % 2 == 0 else h)) for i, v in enumerate(box)))
        dest = out / f'{kind}-{page:02}.webp'
        result.save(dest, 'WEBP', quality=90)
        return '/' + str(dest.relative_to('public')), result.size
    room, size = crop('room', (.30, .008, .991, .335))
    finish, _ = crop('finish', (.055, .39, .397, .95))
    slug = 'spc-' + code.lower().replace(' ', '-')
    src = 'customer-upload://' + source.name + f'#page={page}'
    products.append({
        'id': slug, 'slug': slug, 'family': 'flooring', 'category': 'spc-flooring',
        'categoryName': local('SPC Flooring', 'أرضيات SPC'),
        'name': local(f'{name} {code}', f'{name_ar} {code}'), 'code': code,
        'description': local('Rigid-core SPC flooring with a wood finish.', 'أرضيات SPC بقلب صلب وتشطيب خشبي.'),
        'image': room, 'imageWidth': size[0], 'imageHeight': size[1],
        'originalImage': 'public' + room, 'sourceUrl': src, 'sourceImageUrl': src,
        'sourceSha256': hashlib.sha256(pathlib.Path('public' + room).read_bytes()).hexdigest(),
        'flooring': {'page': page, 'series': series, 'features': features},
        'additionalImages': [{'image': finish, 'label': local('Finish sample', 'عينة التشطيب')}],
    })
catalog_path = pathlib.Path('data/catalog.json')
catalog = json.loads(catalog_path.read_text())
catalog['products'] = [p for p in catalog['products'] if p['category'] != 'spc-flooring'] + products
catalog['categories'] = [c for c in catalog['categories'] if c['slug'] != 'spc-flooring'] + [
    {'family': 'flooring', 'slug': 'spc-flooring', 'source': 'customer-upload://' + source.name,
     'en': 'SPC Flooring', 'ar': 'أرضيات SPC'}]
catalog_path.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + '\n')
imports_path = pathlib.Path('data/flooring-imports.json')
imports = json.loads(imports_path.read_text())
imports['sources'] = [s for s in imports['sources'] if s['brand'] != 'spc-flooring'] + [
    {'brand': 'spc-flooring', 'file': source.name, 'sha256': hashlib.sha256(source.read_bytes()).hexdigest(),
     'products': len(products), 'notes': 'Country unstated. Thickness options 4/5 mm are not assigned to individual finishes. Cover, benefit and technical sheets are not products.'}]
imports_path.write_text(json.dumps(imports, ensure_ascii=False, indent=2) + '\n')
print(f'Imported {len(products)} SPC finishes; total flooring products: {sum(p["family"] == "flooring" for p in catalog["products"])}')
