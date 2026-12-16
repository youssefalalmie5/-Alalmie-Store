#!/usr/bin/env python3
"""Sync finder_devices with UnlockTool's supported-models list.

Dry run (default) prints what would change. --apply writes, and needs
SUPABASE_SERVICE_ROLE_KEY in the environment. Devices that disappear from the
list are hidden (active=false), never deleted. Rows added by hand in the admin
(source 'admin') or the Apple A12/A13 rows are not touched.
"""
import argparse, html, json, os, re, sys, urllib.parse, urllib.request
from collections import OrderedDict

SRC = 'https://www.unlocktool.org/supported-models'
SB_URL = 'https://lbqgugoogcokmokdbyqx.supabase.co'
ANON = ('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxicWd1Z29vZ2Nva21va2RieXF4Iiwicm9sZSI6ImFub24i'
        'LCJpYXQiOjE3OTYyNTY4MzEsImV4cCI6MjExMTgzMjgzMX0.-nrfx9d1TfE791si4eEamNhMmemyd1t6DRVM65723Hc')
SOURCE = 'unlocktool.org/supported-models'
TOOL = 'unlocktool'
PAGE = {'lg': 'LG', 'zte': 'ZTE', 'tcl': 'TCL', 'asus': 'ASUS', 'oneplus': 'OnePlus', 'hisilicon': 'HiSilicon', 'itel': 'itel'}
OTHER = {'redmi': 'Xiaomi', 'qmobile': 'QMobile', 'coolpad': 'Coolpad', 'blackshark': 'Black Shark', 'black': 'Black Shark',
         'tiger': 'Generic', 'generic': 'Generic', 'driver': 'Generic', 'universal': 'Generic', 'china': 'Generic'}
MONTHS = {m: i for i, m in enumerate(['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'], 1)}


def get(url, headers=None, data=None, method=None):
    req = urllib.request.Request(url, data=data, method=method, headers=headers or {'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=90) as r:
        return r.read().decode('utf-8')


def clean(x):
    return html.unescape(re.sub(r'<!-- -->|<[^>]+>', '', x)).strip()


def family(c):
    c = c.lower()
    if re.search(r'\bmt\d|mediatek|helio|dimensity', c): return 'MediaTek'
    if re.search(r'snapdragon|\bmsm|\bsdm|\bsm\d|qualcomm|\bqcm|\bapq', c): return 'Qualcomm'
    if 'exynos' in c: return 'Exynos'
    if re.search(r'kirin|hi\d{4}|hisilicon', c): return 'Kirin'
    if re.search(r'unisoc|spreadtrum|tiger|\bsc\d|\bs\d{4}|\bums|\bt\d{3}|sprd', c): return 'Unisoc'
    if re.search(r'apple|\ba\d{1,2}\b', c): return 'Apple'
    return 'Other'


def brand(page, name):
    if page != 'other':
        return PAGE.get(page, page.capitalize())
    w = name.split()[0]
    return OTHER.get(w.lower(), w)


def scrape():
    main = get(SRC)
    slugs = sorted(set(re.findall(r'href="/supported-models/([a-z0-9-]+)"', main)))
    total = int(re.search(r'([\d,]+) Devices Searchable', main).group(1).replace(',', ''))
    m = re.search(r'(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* (\d{4})', re.sub(r'<[^>]+>', ' ', main))
    updated = f'{m.group(3)}-{MONTHS[m.group(2).lower()]:02d}-{int(m.group(1)):02d}' if m else None
    rows = OrderedDict()
    for slug in slugs:
        s = get(f'{SRC}/{slug}')
        exp = re.search(r'devices <span class="font-normal text-text-secondary">· <!-- -->(\d+)</span>', s)
        items = re.findall(r'<li><b>(.*?)</b><span>(.*?)</span>(?:<p>(.*?)</p>)?</li>', s, flags=re.S)
        if not exp or int(exp.group(1)) != len(items):
            sys.exit(f'ABORT: {slug} expected {exp and exp.group(1)} devices, parsed {len(items)} (page layout changed?)')
        for n, meta, fn in items:
            n, meta = clean(n), clean(meta)
            code, chip = meta.rsplit(' · ', 1) if ' · ' in meta else (meta, '')
            fns = [x.strip() for x in clean(fn or '').split(' · ') if x.strip()]
            key = (n, code.strip())
            if key in rows:
                rows[key]['functions'] += [f for f in fns if f not in rows[key]['functions']]
            else:
                rows[key] = {'brand': brand(slug, n), 'name': n, 'model_codes': code.strip(), 'chipset': chip.strip(),
                             'chipset_family': family(chip), 'functions': fns}
    parsed = len(rows)
    print(f'scraped {parsed} unique devices from {len(slugs)} brand pages (site says {total}), list updated {updated}')
    if parsed < total * 0.97:
        sys.exit('ABORT: scraped far fewer devices than the site reports')
    return list(rows.values()), updated


def db_rows(key):
    out, off = [], 0
    while True:
        q = urllib.parse.urlencode({'select': 'id,brand,name,model_codes,chipset,chipset_family,functions,active,source',
                                    'tool_key': f'eq.{TOOL}', 'source': f'eq.{SOURCE}', 'order': 'id', 'limit': 1000, 'offset': off})
        page = json.loads(get(f'{SB_URL}/rest/v1/finder_devices?{q}', {'apikey': key, 'Authorization': f'Bearer {key}'}))
        out += page
        if len(page) < 1000:
            return out
        off += 1000


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--apply', action='store_true', help='write the changes (needs SUPABASE_SERVICE_ROLE_KEY)')
    a = ap.parse_args()
    key = os.environ.get('SUPABASE_SERVICE_ROLE_KEY', '')
    if a.apply and not key:
        sys.exit('--apply needs SUPABASE_SERVICE_ROLE_KEY')
    fresh, updated = scrape()
    current = db_rows(key or ANON)
    if not a.apply and not key:
        print('(dry run with the public key: hidden rows are not visible, so "reactivate" cannot be detected)')
    if current and len(fresh) < len([r for r in current if r['active']]) * 0.8:
        sys.exit(f'ABORT: new list ({len(fresh)}) is much smaller than the current one; check the source page')
    cur = {(r['name'], r['model_codes']): r for r in current}
    fields = ('brand', 'chipset', 'chipset_family', 'functions')
    ins, upd, hide = [], [], []
    for f in fresh:
        c = cur.get((f['name'], f['model_codes']))
        if not c:
            ins.append(f)
        elif any(c[k] != f[k] for k in fields) or not c['active']:
            upd.append((c['id'], {**{k: f[k] for k in fields}, 'active': True}, c))
    keys = {(f['name'], f['model_codes']) for f in fresh}
    hide = [r for r in current if r['active'] and (r['name'], r['model_codes']) not in keys]
    print(f'new: {len(ins)}   changed: {len(upd)}   removed from list (will hide): {len(hide)}')
    for f in ins[:30]: print('  + ', f['name'], '|', f['model_codes'], '|', ', '.join(f['functions']))
    for i, d, c in upd[:30]: print('  ~ ', c['name'], '|', ', '.join(k for k in fields if c[k] != d[k]) or 'reactivate')
    for r in hide[:30]: print('  - ', r['name'], '|', r['model_codes'])
    if not a.apply:
        print('dry run: nothing written. Re-run with --apply to save.')
        return
    h = {'apikey': key, 'Authorization': f'Bearer {key}', 'Content-Type': 'application/json', 'Prefer': 'return=minimal'}
    for i in range(0, len(ins), 500):
        body = [{**f, 'tool_key': TOOL, 'source': SOURCE, 'source_updated': updated} for f in ins[i:i + 500]]
        get(f'{SB_URL}/rest/v1/finder_devices', h, json.dumps(body).encode(), 'POST')
    for i, d, _ in upd:
        get(f'{SB_URL}/rest/v1/finder_devices?id=eq.{i}', h, json.dumps({**d, 'source_updated': updated}).encode(), 'PATCH')
    for r in hide:
        get(f'{SB_URL}/rest/v1/finder_devices?id=eq.{r["id"]}', h, json.dumps({'active': False}).encode(), 'PATCH')
    print('applied.')


if __name__ == '__main__':
    main()
