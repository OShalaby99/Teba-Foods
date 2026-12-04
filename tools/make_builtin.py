"""Writes lib/builtin.js: the original catalogue products, taken from tools/build.py and tools/strings.py.

Only needed if the original products change. Note: the Back Office copies these products into
storage once; after that, names and stock are managed in the Back Office, not here.
Run from the repository root:  python3 tools/make_builtin.py
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from strings import S

src = open(os.path.join(HERE, 'build.py')).read()
ns = {}
exec(src[src.index("R = 'var(--red)'"):src.index('def build_home')], ns)
items = []
for page in ns['PAGES']:
    prods, cat = page[5], page[6]
    for f, k in prods:
        items.append({'id': 'b-' + k.split('.', 1)[1], 'cat': cat, 'name_en': S[k][0], 'name_it': S[k][1], 'name_ar': S[k][2], 'img': '/assets/img/' + f})
out = ("// The original catalogue products that are built into the website pages.\n"
       "// They are added to the product list once, so the owner can manage them like any other product.\n"
       "export const BUILTIN = " + json.dumps(items, ensure_ascii=False, indent=1) + ";\n")
open(os.path.join(os.path.dirname(HERE), 'lib', 'builtin.js'), 'w').write(out)
print(len(items), 'products written to lib/builtin.js')
