# Adds ?v=<content hash> to every /assets/*.js and *.css link, so browsers fetch new versions right away.
import hashlib, os, re, glob
PUB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public')
def h(name):
    return hashlib.sha256(open(os.path.join(PUB, 'assets', name), 'rb').read()).hexdigest()[:10]
for f in glob.glob(PUB + '/**/*.html', recursive=True):
    s = open(f).read()
    s2 = re.sub(r'/assets/([\w.-]+\.(?:js|css))(\?v=[0-9a-f]+)?', lambda m: f'/assets/{m.group(1)}?v={h(m.group(1))}', s)
    if s2 != s: open(f, 'w').write(s2)
print('stamped')
