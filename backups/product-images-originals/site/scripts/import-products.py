"""Import published WooCommerce products without executing HTML from the export."""
import argparse
import csv
import hashlib
import html
import json
import re
import unicodedata
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]


def plain(value):
    value = value.replace('\\r', '\n').replace('\\n', '\n')
    value = re.sub(r'<(script|style)\b[^>]*>.*?</\1>', '', value, flags=re.S | re.I)
    value = re.sub(r'<[^>]+>', ' ', value)
    return re.sub(r'\s+', ' ', html.unescape(value)).strip()


def safe(value):
    return html.escape(value, quote=True)


def slug(value):
    value = unicodedata.normalize('NFKD', value).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', value).strip('-')


def specs_from(value):
    result = []
    for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', value, re.S | re.I):
        cells = [plain(c) for c in re.findall(r'<t[dh]\b[^>]*>(.*?)</t[dh]>', row, re.S | re.I)]
        if len(cells) < 2 or not cells[0] or slug(cells[0]) == 'caracteristicas-tecnicas':
            continue
        unit = cells[1] if len(cells) > 2 else ''
        number = ' / '.join(cells[2:]) if len(cells) > 2 else cells[1]
        if unit and unit not in ('-', '*'):
            number += ' ' + unit.lower()
        label = {'Tamanho da mesa': 'Mesa', 'Peso m\u00e1ximo sobre a mesa': 'Carga m\u00e1xima sobre a mesa'}.get(cells[0], cells[0])
        result.append([safe(label), safe(number)])
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('csv_path', type=Path)
    parser.add_argument('--download', action='store_true')
    args = parser.parse_args()
    with args.csv_path.open(encoding='utf-8-sig', newline='') as source:
        rows = list(csv.reader(source))[1:]
    rows = [r for r in rows if r[5] == '1']
    rows = [r for r in rows if re.search(r'\b(?:E-)?(?:ITMC|ITBT|ITB|ITX)(?=[\s-]*\d)', plain(r[4]))]
    definitions = [
        ('itmc', 'Linha ITMC', 'itmc-650.webp'),
        ('itb', 'Linha ITB', 'itb-420.webp'),
        ('itbt', 'Linha ITBT', 'inclinado.webp'),
        ('itx', 'Linha ITX', 'itx-exemplo.svg'),
    ]
    category_map = {d[0]: d for d in definitions}
    urls = sorted({url.strip() for r in rows for url in r[30].split(',') if url.strip()})
    images = {url: 'catalog/' + hashlib.sha256(url.encode()).hexdigest()[:16] + Path(urlparse(url).path).suffix.lower() for url in urls}
    image_dir = ROOT / 'assets' / 'catalog'
    image_dir.mkdir(parents=True, exist_ok=True)
    if args.download:
        def download(url):
            target = ROOT / 'assets' / images[url]
            if target.exists() and target.stat().st_size:
                return
            request = urllib.request.Request(url, headers={'User-Agent': 'InterCNC-Catalog-Import/1.0'})
            with urllib.request.urlopen(request, timeout=45) as response:
                if not response.headers.get('Content-Type', '').startswith('image/'):
                    raise ValueError('Not an image: ' + url)
                target.write_bytes(response.read())
        with ThreadPoolExecutor(max_workers=6) as pool:
            list(pool.map(download, urls))
    products = []
    for row in rows:
        name = plain(row[4])
        model = re.search(r'(?:E-)?IT[A-Z]+[\s-]*\d[\w\s/.-]*$', name).group(0).strip()
        product_id = slug(model)
        if row[0] == '877':
            product_id = 'itf-2242'  # Keep the existing public product URL.
        family = re.match(r'(?:E-)?(ITMC|ITBT|ITB|ITX)(?=[\s-]*\d)', model).group(1).lower()
        group = category_map[family]
        specs = specs_from(row[9])
        if not specs:
            raise ValueError('Missing specifications: ' + name)
        short = row[8].replace('\\r', '\n').replace('\\n', '\n')
        if re.search(r'<(?:p|li)\b', short, re.I):
            paragraphs = re.split(r'</p>|</li>|<br\s*/?>|\n\s*[•–]', short, flags=re.I)
        else:
            paragraphs = short.splitlines()
        features = list(dict.fromkeys(safe(plain(p).strip(' \u2013-;')) for p in paragraphs if len(plain(p).strip(' \u2013-;')) > 8))
        features = [f for f in features if slug(html.unescape(f)) not in ('caracteristicas-standard', 'caracteristicas-standards', 'itens-standard', 'itens-opcionais')]
        text = plain(row[8])
        full_text = text
        sentence = re.match(r'.{60,300}?[.!?](?:\s|$)', text)
        if sentence:
            text = sentence.group(0).strip()
        elif len(text) > 260:
            text = text[:260].rsplit(' ', 1)[0].rstrip(' ,;:') + '\u2026'
        gallery = [images[u.strip()] for u in row[30].split(',') if u.strip()]
        priorities = ('curso-do-eixo-x', 'rotacao', 'diametro-admissivel-sobre-o-barramento', 'max-diametro-de-corte', 'mesa', 'diametro-da-mesa-de-trabalho')
        ranked = sorted(enumerate(specs), key=lambda entry: (next((i for i, key in enumerate(priorities) if key in slug(html.unescape(entry[1][0]))), 99), entry[0]))
        stats = [[s[1], s[0]] for _, s in ranked[:3]]
        products.append(dict(id=product_id, wooId=int(row[0]), name=safe(name), model=safe(model), category=safe(row[27]), filter=group[0], image=gallery[0], gallery=gallery, tag=group[1].upper(), headline=group[1], description=safe(text), descriptionFull=safe(full_text), features=features, specs=specs, stats=stats, source='https://intercncmaquinas.com.br/?post_type=product&p=' + row[0]))
    if not any(p['filter'] == 'itx' for p in products):
        products.append(dict(id='itx-exemplo', wooId=None, isExample=True, name='Linha ITX - Produto de exemplo', model='ITX', category='Linha ITX', filter='itx', image='itx-exemplo.svg', gallery=['itx-exemplo.svg'], tag='PRODUTO DE EXEMPLO', headline='Conhe\u00e7a a linha ITX.', description='Produto de exemplo da linha ITX. Os modelos, imagens e dados t\u00e9cnicos ser\u00e3o adicionados em breve.', descriptionFull='Produto de exemplo da linha ITX.', features=['Cadastro de demonstra\u00e7\u00e3o da linha ITX', 'Modelo e configura\u00e7\u00e3o a definir', 'Converse com a equipe para saber mais sobre esta linha'], specs=[['Modelo', 'Exemplo de apresenta\u00e7\u00e3o'], ['Configura\u00e7\u00e3o', 'A definir'], ['Dados t\u00e9cnicos', 'Em breve']], stats=[['Em breve', 'Modelos da linha'], ['A definir', 'Configura\u00e7\u00e3o'], ['Sob consulta', 'Mais informa\u00e7\u00f5es']], source=''))
    assert len({p['id'] for p in products}) == len(products), 'Duplicate product URLs'
    categories = [list(d[:3]) for d in definitions]
    payload = {'products': products, 'categories': categories}
    (ROOT / 'data' / 'catalog.json').write_text(json.dumps(payload, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    (ROOT / 'catalog-data.js').write_text('// Generated by scripts/import-products.py from published CSV records.\nconst products = ' + json.dumps(products, ensure_ascii=False, indent=2) + ';\nconst categories = ' + json.dumps(categories, ensure_ascii=False) + ';\n', encoding='utf-8')
    template = (ROOT / 'produto-itmc-1100.html').read_text(encoding='utf-8')
    for product in products:
        page = re.sub(r'<title>.*?</title>', '<title>' + product['model'] + ' | InterCNC</title>', template)
        page = re.sub(r'<meta name="description" content="[^"]*">', lambda _: '<meta name="description" content="' + product['name'] + '. Conhe\u00e7a a ficha t\u00e9cnica e solicite uma cota\u00e7\u00e3o.">', page)
        (ROOT / ('produto-' + product['id'] + '.html')).write_text(page, encoding='utf-8')
    print(json.dumps({'published': len(products), 'categories': {d[0]: sum(p['filter'] == d[0] for p in products) for d in definitions}, 'images': len(images)}, ensure_ascii=True))


if __name__ == '__main__':
    main()
