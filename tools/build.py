"""Builds every public page of tebafoods.com in English, Italian and Arabic.

Run from the repository root:  python3 tools/build.py && python3 tools/stamp.py
Text for all three languages lives in tools/strings.py.
"""
import os, html, json, sys, datetime
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from strings import S

OUT = os.path.join(os.path.dirname(HERE), 'public')
SITE = 'https://tebafoods.com'
LANGS = ['en', 'it', 'ar']
LOCALE = {'en': 'en_US', 'it': 'it_IT', 'ar': 'ar_EG'}
MAP = 'https://maps.app.goo.gl/G19PtxW7HAPF7esXA'
# Cloudflare Turnstile site key for the quote form (public). Leave empty to switch the bot check off.
TURNSTILE_SITEKEY = '0x4AAAAAAGf6fa8LFEsqWMus'

FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Playfair+Display:wght@900&display=swap" rel="stylesheet">'
WAVE = '<svg class="wave" viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0,0 H1440 V40 C1180,85 900,92 640,70 C420,52 200,48 0,70 Z" fill="#E1251B"/><path d="M0,70 C200,48 420,52 640,70 C900,92 1180,85 1440,40" fill="none" stroke="#F7D730" stroke-width="7"/></svg>'

L = 'en'  # language being built


def T(k): return S[k][LANGS.index(L)]
def X(tag, k, attrs=''): return f'<{tag}{attrs}>{T(k)}</{tag}>'
def P(u, lang=None):
    """Path for the current (or given) language: /fruits/ -> /it/fruits/."""
    lang = lang or L
    return u if lang == 'en' else '/' + lang + u
def esc(s): return html.escape(s, quote=True)
def plain(s): return html.unescape(s.replace('<br>', ' '))


NAV = [('/', 'nav.home', 'home'), ('/fruits/', 'nav.fruits', 'fruits'), ('/vegetables/', 'nav.vegetables', 'vegetables'),
       ('/frozen-pulp/', 'nav.pulp', 'pulp'), ('/certificates/', 'nav.certs', 'certs'), ('/#about', 'nav.about', 'about')]

BUSINESS = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': SITE + '/#business',
    'name': 'TEBA',
    'alternateName': ['طيبة', 'ثلاجة طيبة للخضار والفاكهة', 'TEBA Foods'],
    'description': 'Producer and supplier of frozen fruits, frozen vegetables and frozen fruit pulp in Egypt for over 20 years.',
    'url': SITE + '/',
    'logo': SITE + '/assets/img/teba-logo.png',
    'image': [SITE + '/assets/img/facility.jpg', SITE + '/assets/img/teba-banner.jpg'],
    'telephone': '+201032217921',
    'email': 'info@tebafoods.com',
    'address': {'@type': 'PostalAddress', 'streetAddress': 'Kilo 34, near Abid Mall, Cairo–Alexandria Agricultural Road, As Safaynah',
                'addressLocality': 'Toukh', 'addressRegion': 'Qalyubia', 'postalCode': '6441814', 'addressCountry': 'EG'},
    'geo': {'@type': 'GeoCoordinates', 'latitude': 30.3874843, 'longitude': 31.1928052},
    'hasMap': MAP,
    'openingHoursSpecification': [{'@type': 'OpeningHoursSpecification',
                                   'dayOfWeek': ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
                                   'opens': '08:00', 'closes': '16:00'}],
    'areaServed': 'EG',
    'knowsLanguage': ['ar', 'en', 'it'],
    'sameAs': ['https://www.facebook.com/profile.php?id=61596785476990'],
}


def ld(obj): return '<script type="application/ld+json">' + json.dumps(obj, ensure_ascii=False, separators=(',', ':')) + '</script>'


def head(tkey, dkey, path, extra_ld=()):
    title, desc = plain(T(tkey)), plain(T(dkey))
    alts = ''.join(f'<link rel="alternate" hreflang="{l}" href="{SITE}{P(path, l)}">' for l in LANGS)
    alts += f'<link rel="alternate" hreflang="x-default" href="{SITE}{path}">'
    lds = ''.join(ld(o) for o in extra_ld)
    return f'''<!DOCTYPE html>
<html lang="{L}" dir="{'rtl' if L == 'ar' else 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)}</title><meta name="description" content="{esc(desc)}">
<link rel="canonical" href="{SITE}{P(path)}">{alts}
<meta property="og:title" content="{esc(title)}"><meta property="og:description" content="{esc(desc)}"><meta property="og:url" content="{SITE}{P(path)}">
<meta property="og:image" content="{SITE}/assets/img/teba-banner.jpg"><meta property="og:type" content="website"><meta property="og:site_name" content="TEBA"><meta property="og:locale" content="{LOCALE[L]}">
<meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#E1251B">
<link rel="icon" href="/assets/img/favicon.png"><link rel="apple-touch-icon" href="/assets/img/favicon.png">{FONTS}<link rel="stylesheet" href="/assets/style.css"><script src="/assets/i18n.js"></script>{lds}</head><body>'''


def langbar(path):
    names = {'en': 'EN', 'it': 'IT', 'ar': 'عربي'}
    return '<nav class="lang" aria-label="Language">' + ''.join(
        f'<a href="{P(path, l)}" hreflang="{l}" lang="{l}"{" aria-current=\"true\"" if l == L else ""}>{names[l]}</a>' for l in LANGS) + '</nav>'


def header(active, path):
    links = ''.join(f'<a href="{P(u)}"{" class=\"active\" aria-current=\"page\"" if a == active else ""}>{T(k)}</a>' for u, k, a in NAV)
    return f'''<header class="site-header"><div class="brand"><a href="{P('/')}"><img src="/assets/img/teba-logo.png" alt="TEBA" width="700" height="613"></a><nav class="nav" aria-label="Main">{links}</nav></div>
<div class="head-right">{langbar(path)}<a class="btn btn-red header-cta" href="{P('/quote/')}"{' aria-current="page"' if active == 'quote' else ''}>{T('cta.quote')}</a></div></header>'''


def footer():
    return f'''<footer class="site-footer" id="contact"><div><img src="/assets/img/teba-logo.png" alt="TEBA" width="700" height="613" loading="lazy">{X('p', 'foot.tag')}</div>
<div>{X('h2', 'foot.visit', ' class="h4"')}<address>{T('foot.address')}</address><p><a href="{MAP}" target="_blank" rel="noopener">{T('foot.map')}</a></p></div>
<div>{X('h2', 'foot.contact', ' class="h4"')}<p><a href="tel:+201032217921"><bdo dir="ltr">+20 103 221 7921</bdo></a><br><a href="mailto:info@tebafoods.com"><bdo dir="ltr">info@tebafoods.com</bdo></a><br><a href="https://wa.me/201032217921" target="_blank" rel="noopener">{T('foot.wa')}</a> · <a href="https://www.facebook.com/profile.php?id=61596785476990" target="_blank" rel="noopener">{T('foot.fb')}</a></p></div>
<div>{X('h2', 'foot.hours', ' class="h4"')}{X('p', 'foot.days')}</div></footer>
<div class="copy"><span>{T('foot.copy').replace('{year}', '<span class="yr">' + str(datetime.date.today().year) + '</span>')}</span><span class="by">{T('foot.by')} <a href="https://theviralzonestudio.com" target="_blank" rel="noopener">TheViralZone</a></span></div>
<div class="chatfab" id="chatfab">
<div class="chatpanel" id="chatpanel" hidden role="dialog" aria-labelledby="chat-t"><p class="ct" id="chat-t">{T('chat.title')}</p>
<a class="ch ms" href="https://m.me/61596785476990" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2C6.4 2 2 6.1 2 11.4c0 2.9 1.4 5.4 3.6 7.1V22l3.3-1.8c1 .3 2 .4 3.1.4 5.6 0 10-4.1 10-9.4S17.6 2 12 2Zm1 12.6-2.5-2.7-5 2.7 5.5-5.8 2.6 2.7 4.9-2.7-5.5 5.8Z"/></svg>{T('chat.messenger')}</a>
<a class="ch wa" href="https://wa.me/201032217921" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a9.9 9.9 0 0 0-8.5 15l-1.4 5 5.1-1.3A10 10 0 1 0 12 2Zm5.8 14.1c-.2.7-1.4 1.3-2 1.4-.5.1-1.2.1-1.9-.1-.4-.1-1-.3-1.7-.7-3-1.3-5-4.3-5.1-4.5-.1-.2-1.2-1.6-1.2-3.1s.8-2.2 1.1-2.5c.3-.3.6-.4.8-.4h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.3.5-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.7-.1l.9-1.1c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.5.3.1.1.1.7-.2 1.5Z"/></svg>{T('chat.wa')}</a>
<p class="hrs">{T('chat.hours')}</p></div>
<button type="button" class="chatbtn" id="chatbtn" aria-expanded="false" aria-controls="chatpanel" data-open="{esc(T('chat.open'))}" data-close="{esc(T('chat.close'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm3 6.5a1.5 1.5 0 1 0 0 .01Zm5 0a1.5 1.5 0 1 0 0 .01Zm5 0a1.5 1.5 0 1 0 0 .01Z"/></svg><span>{T('chat.open')}</span></button></div>
<script src="/assets/site.js"></script></body></html>'''


def card(img, k, status=None, band='var(--red)', ratio='1', subk=None, href=None, d=0, heading='h3', pid=None):
    st = ''
    if status is not None:
        st = X('p', 'st.available', ' class="status"') if status else X('p', 'st.out', ' class="status out"')
    sb = X('p', subk) if subk else ''
    alt = esc(f'{plain(T(k))} – TEBA')
    inner = f'<img src="/assets/img/{img}" alt="{alt}" loading="lazy" decoding="async" style="--ratio:{ratio}"><div class="body">{X(heading, k)}{sb}{st}</div>'
    if href: inner = f'<a href="{href}">{inner}</a>'
    pa = f' data-pid="{pid}"' if pid else ''
    return f'<article class="card reveal"{pa} data-d="{d}" style="--band:{band}">{inner}</article>'


def write(path, s):
    p = os.path.join(OUT, path); os.makedirs(os.path.dirname(p), exist_ok=True)
    open(p, 'w').write(s)


def out(path):  # '/fruits/' -> 'it/fruits/index.html'
    return (P(path).lstrip('/') + 'index.html')


R = 'var(--red)'; G = 'var(--green)'; Y = 'var(--yellow)'
PAGES = [  # path, active, prefix, prev, next, products, cat, band, cols, ratio, note
    ('/fruits/', 'fruits', 'fr', ('/', 'nav.home'), ('/vegetables/', 'nav.vegetables'),
     [('strawberries.jpg', 'p.strawberries'), ('mango-slices.jpg', 'p.mangoslices'), ('peeled-mango.jpg', 'p.peeledmango'),
      ('whole-mango.jpg', 'p.wholemango'), ('apricots.jpg', 'p.apricots'), ('figs.jpg', 'p.figs')], 'fruits', R, 'g3', '1', 'note.view'),
    ('/vegetables/', 'vegetables', 'vg', ('/fruits/', 'nav.fruits'), ('/frozen-pulp/', 'nav.pulp'),
     [('mixed-vegetables.jpg', 'p.mixedveg'), ('green-peas.jpg', 'p.peas'), ('okra.jpg', 'p.okra'), ('artichoke-bottoms.jpg', 'p.artichoke')],
     'vegetables', G, 'g4', '1', 'note.view'),
    ('/frozen-pulp/', 'pulp', 'pp', ('/vegetables/', 'nav.vegetables'), ('/', 'nav.home'),
     [('mango-pulp.jpg', 'p.mangopulp'), ('strawberry-pulp.jpg', 'p.strawpulp'), ('guava-pulp.jpg', 'p.guavapulp'),
      ('apricot-pulp.jpg', 'p.apricotpulp'), ('fig-pulp.jpg', 'p.figpulp'), ('peach-pulp.jpg', 'p.peachpulp')], 'pulp', Y, 'g4', '4/3', 'note.view2'),
]


def build_home():
    site_ld = {'@context': 'https://schema.org', '@type': 'WebSite', '@id': SITE + '/#website', 'name': 'TEBA', 'alternateName': 'طيبة',
               'url': SITE + '/', 'inLanguage': L, 'publisher': {'@id': SITE + '/#business'}}
    h = head('home.title', 'home.desc', '/', (BUSINESS, site_ld)) + header('home', '/') + f"""
<main><section class="hero"><div class="reveal">
{X('p', 'home.eyebrow', ' class="eyebrow"')}
{X('h1', 'home.h1', ' class="serif"')}
{X('p', 'home.lead')}
<div class="btns"><a class="btn btn-yellow" href="#products">{T('home.explore')}</a><a class="btn btn-outline" href="#contact">{T('home.sales')}</a></div>
</div><div class="hero-img reveal" data-d="150"><img src="/assets/img/teba-banner.jpg" alt="{esc(plain(T('cat.veg')) + ' · ' + plain(T('cat.fruit')) + ' – TEBA')}" fetchpriority="high"></div></section>
{WAVE}
<section class="trust"><div class="grid g4">
<div class="item reveal"><p class="big serif">20+</p>{X('p', 'trust.years')}</div>
<div class="item reveal" data-d="100"><p class="ico" aria-hidden="true">✅</p>{X('p', 'trust.check')}</div>
<div class="item reveal" data-d="200"><p class="ico" aria-hidden="true">❄️</p>{X('p', 'trust.cold')}</div>
<div class="item reveal" data-d="300"><p class="ico" aria-hidden="true">🤝</p>{X('p', 'trust.partners')}</div>
</div></section>
{clients_band()}
<section class="section" id="products">{X('p', 'home.range', ' class="eyebrow" style="color:var(--green)"')}{X('h2', 'home.cats', ' class="serif reveal"')}
<div class="grid g3">
{card('mixed-vegetables.jpg', 'cat.veg', band=G, ratio='4/3', subk='cat.veg.sub', href=P('/vegetables/'))}
{card('strawberries.jpg', 'cat.fruit', band=R, ratio='4/3', subk='cat.fruit.sub', href=P('/fruits/'), d=120)}
{card('mango-pulp.jpg', 'cat.pulp', band=Y, ratio='4/3', subk='cat.pulp.sub', href=P('/frozen-pulp/'), d=240)}
</div></section>
<section class="section story" id="about" style="padding-top:10px">
<div class="reveal"><img src="/assets/img/facility.jpg" alt="{esc(plain(T('story.h2')))} – TEBA" loading="lazy" decoding="async"></div>
<div class="reveal" data-d="150">{X('p', 'story.eyebrow', ' class="eyebrow" style="color:var(--red)"')}
{X('h2', 'story.h2', ' class="serif"')}
{X('p', 'story.p1')}
{X('p', 'story.p2')}</div>
</section>
<section class="section why"><div class="reveal">{X('p', 'why.eyebrow', ' class="eyebrow"')}
{X('h2', 'why.h2', ' class="serif" style="margin-bottom:16px"')}
{X('p', 'why.p', ' style="font-size:18px"')}</div>
<div class="grid why-grid">
<div class="box reveal">{X('h3', 'why.b1')}{X('p', 'why.b1p')}</div>
<div class="box reveal" data-d="100">{X('h3', 'why.b2')}{X('p', 'why.b2p')}</div>
<div class="box reveal" data-d="200">{X('h3', 'why.b3')}{X('p', 'why.b3p')}</div>
<div class="box reveal" data-d="300">{X('h3', 'why.b4')}{X('p', 'why.b4p')}</div>
</div></section>
{certs_strip()}
<section class="section loc" id="location"><div class="reveal">{X('p', 'loc.eyebrow', ' class="eyebrow" style="color:var(--green)"')}{X('h2', 'loc.h2', ' class="serif"')}{X('p', 'loc.p')}
<div class="btns"><a class="btn btn-red" href="{MAP}" target="_blank" rel="noopener">{T('foot.map')}</a><a class="btn btn-outline-dark" href="tel:+201032217921">{T('loc.call')}</a></div></div>
<div class="map reveal" data-d="150"><iframe title="{esc(plain(T('loc.h2')))}" src="https://www.google.com/maps?q=30.3874843,31.1928052&amp;z=15&amp;hl={L}&amp;output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade"></iframe></div></section>
<section class="section"><div class="cta reveal"><div>{X('h2', 'cta.h2', ' class="serif"')}
{X('p', 'cta.p')}</div>
<div class="btns"><a class="btn btn-yellow" href="{P('/quote/')}">{T('cta.quote')}</a><a class="btn btn-white" href="https://wa.me/201032217921" target="_blank" rel="noopener">{T('cta.wa')}</a></div></div></section></main>
{SHOWCASE_JS()}""" + footer()
    write(out('/'), h)


def build_page(path, active, pre, prev, nxt, prods, cat, band, cols, ratio, note):
    crumbs = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': 1, 'name': plain(T('nav.home')), 'item': SITE + P('/')},
        {'@type': 'ListItem', 'position': 2, 'name': plain(T(pre + '.h1')), 'item': SITE + P(path)}]}
    items = {'@context': 'https://schema.org', '@type': 'ItemList', 'name': plain(T(pre + '.h1')), 'itemListElement': [
        {'@type': 'ListItem', 'position': i + 1, 'item': {'@type': 'Product', 'name': plain(T(k)), 'image': SITE + '/assets/img/' + f,
                                                           'brand': {'@type': 'Brand', 'name': 'TEBA'}, 'countryOfOrigin': 'EG'}}
        for i, (f, k) in enumerate(prods)]}
    cards = ''.join(card(f, k, True, band, ratio, d=i * 80, heading='h2', pid='b-' + k.split('.', 1)[1]) for i, (f, k) in enumerate(prods))
    pager = (f'<a class="btn btn-outline btn-sm" href="{P(prev[0])}"><span class="arr" aria-hidden="true">←</span> {T(prev[1])}</a>'
             f'<a class="btn btn-yellow btn-sm" href="{P(nxt[0])}">{T(nxt[1])} <span class="arr" aria-hidden="true">→</span></a>')
    s = head(pre + '.title', pre + '.desc', path, (crumbs,)) + header(active, path) + f"""
<main><section class="page-hero"><nav class="pager" aria-label="Pages">{pager}</nav>
{X('p', pre + '.eyebrow', ' class="eyebrow"')}{X('h1', pre + '.h1', ' class="serif"')}{X('p', pre + '.sub')}</section>{WAVE}
<section class="section"><div class="grid {cols}" id="grid" data-cat="{cat}" data-band="{band}" data-ratio="{ratio}">{cards}</div>{X('p', note, ' class="note"')}</section></main>
<script src="/assets/products.js" defer></script>""" + footer()
    write(out(path), s)


def clients_band(extra_cls=''):
    """'Trusted by' logo band. Hidden until the Back Office has at least one client."""
    return f"""<section class="section clients {extra_cls}" data-show="clients" hidden><div class="clients-head reveal">{X('p', 'cl.eyebrow', ' class="eyebrow" style="color:var(--red)"')}{X('h2', 'cl.h2', ' class="serif"')}{X('p', 'cl.sub')}</div><div class="logos"></div></section>"""


def certs_strip():
    """Home page: latest certificates, hidden until one is published."""
    return f"""<section class="section certs-home" data-show="certs" data-limit="4" hidden><div class="certs-head reveal"><div>{X('p', 'hc.eyebrow', ' class="eyebrow" style="color:var(--green)"')}{X('h2', 'hc.h2', ' class="serif"')}</div><a class="btn btn-outline-dark btn-sm" href="{P('/certificates/')}">{T('hc.all')} <span class="arr" aria-hidden="true">→</span></a></div><div class="cert-grid"></div></section>"""


SHOWCASE_DATA = lambda: ' '.join(f'data-{a}="{esc(T(k))}"' for a, k in [('issuer', 'certs.issuer'), ('no', 'certs.no'), ('valid', 'certs.valid'), ('view', 'certs.view'), ('close', 'certs.close')])
SHOWCASE_JS = lambda: f'<script src="/assets/showcase.js" defer {SHOWCASE_DATA()} id="showcase-js"></script>'


def build_certs():
    crumbs = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': 1, 'name': plain(T('nav.home')), 'item': SITE + P('/')},
        {'@type': 'ListItem', 'position': 2, 'name': plain(T('certs.h1')), 'item': SITE + P('/certificates/')}]}
    s = head('certs.title', 'certs.desc', '/certificates/', (crumbs,)) + header('certs', '/certificates/') + f"""
<main><section class="page-hero">{X('p', 'certs.eyebrow', ' class="eyebrow"')}{X('h1', 'certs.h1', ' class="serif"')}{X('p', 'certs.sub')}</section>{WAVE}
<section class="section certs-page" data-show="certs" data-always="1"><div class="cert-grid"></div>
<p class="certs-empty" data-empty hidden>{T('certs.empty')}</p>
<div class="certs-ask"><p>{T('certs.ask')}</p><div class="btns"><a class="btn btn-red" href="{P('/quote/')}">{T('cta.quote')}</a><a class="btn btn-outline-dark" href="https://wa.me/201032217921" target="_blank" rel="noopener">{T('cta.wa')}</a></div></div></section>
{clients_band('on-cream')}</main>
{SHOWCASE_JS()}""" + footer()
    write(out('/certificates/'), s)


def build_quote():
    crumbs = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': 1, 'name': plain(T('nav.home')), 'item': SITE + P('/')},
        {'@type': 'ListItem', 'position': 2, 'name': plain(T('q.h1')), 'item': SITE + P('/quote/')}]}
    opt = f'<span class="opt">{T("q.optional")}</span>'
    chips = ''.join(f'<label><input type="checkbox" name="interest" value="{v}"><span>{T(k)}</span></label>'
                    for v, k in [('Fruits', 'nav.fruits'), ('Vegetables', 'nav.vegetables'), ('Frozen pulp', 'nav.pulp'), ('Other', 'q.other')])
    msgs = ' '.join(f'data-{a}="{esc(T(k))}"' for a, k in [('req', 'q.req'), ('bademail', 'q.bademail'), ('badphone', 'q.badphone'),
                                                          ('sending', 'q.sending'), ('err', 'q.err'), ('bot', 'q.bot')])
    s = head('q.title', 'q.desc', '/quote/', (crumbs,)) + header('quote', '/quote/') + f"""
<main><section class="page-hero">{X('p', 'q.eyebrow', ' class="eyebrow"')}{X('h1', 'q.h1', ' class="serif"')}{X('p', 'q.sub')}</section>{WAVE}
<section class="section quote-wrap">
<form id="qform" class="qform" novalidate {msgs} data-lang="{L}">
  <div class="row2">
    <div class="f"><label for="q-name">{T('q.name')}</label><input id="q-name" name="name" autocomplete="name" maxlength="100" required><p class="err" aria-live="polite"></p></div>
    <div class="f"><label for="q-company">{T('q.company')} {opt}</label><input id="q-company" name="company" autocomplete="organization" maxlength="120"></div>
  </div>
  <div class="row2">
    <div class="f"><label for="q-phone">{T('q.phone')}</label><input id="q-phone" name="phone" type="tel" dir="ltr" autocomplete="tel" maxlength="30" placeholder="+20 100 123 4567" required aria-describedby="q-phone-hint"><p class="hint" id="q-phone-hint">{T('q.phone.hint')}</p><p class="err" aria-live="polite"></p></div>
    <div class="f"><label for="q-email">{T('q.email')}</label><input id="q-email" name="email" type="email" dir="ltr" autocomplete="email" maxlength="150" required><p class="err" aria-live="polite"></p></div>
  </div>
  <fieldset class="f"><legend>{T('q.interest')} {opt}</legend><div class="chips">{chips}</div></fieldset>
  <div class="f"><label for="q-msg">{T('q.msg')}</label><textarea id="q-msg" name="message" rows="6" maxlength="3000" placeholder="{esc(T('q.msg.ph'))}" required></textarea><p class="err" aria-live="polite"></p></div>
  <div class="hp" aria-hidden="true"><label>Leave empty<input name="_honey" tabindex="-1" autocomplete="off"></label></div>{f'<div class="ts" id="q-ts" data-sitekey="{TURNSTILE_SITEKEY}"></div>' if TURNSTILE_SITEKEY else ''}
  <p class="form-err" role="alert"></p>
  <button class="btn btn-red" type="submit">{T('q.send')}</button>
  <p class="small">{T('q.privacy')}</p>
</form>
<div class="qdone" id="qdone" hidden tabindex="-1"><p class="big" aria-hidden="true">✅</p>{X('h2', 'q.ok.h', ' class="serif"')}<p>{T('q.ok.p')} <a href="tel:+201032217921"><bdo dir="ltr">+20 103 221 7921</bdo></a>.</p><button class="btn btn-outline-dark" type="button" id="qagain">{T('q.again')}</button></div>
<aside class="qside">{X('h2', 'q.side.h', ' class="h3"')}{X('p', 'q.side.p')}
<p><a class="btn btn-white-ol" href="tel:+201032217921"><bdo dir="ltr">+20 103 221 7921</bdo></a></p>
<p><a class="btn btn-wa" href="https://wa.me/201032217921" target="_blank" rel="noopener">{T('cta.wa')}</a></p>
<p><a href="mailto:info@tebafoods.com"><bdo dir="ltr">info@tebafoods.com</bdo></a></p></aside>
</section>
{clients_band('on-cream')}</main>
{SHOWCASE_JS()}{'<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script>' if TURNSTILE_SITEKEY else ''}<script src="/assets/quote.js" defer></script>""" + footer()
    write(out('/quote/'), s)


for L in LANGS:
    build_home()
    build_quote()
    build_certs()
    for pg in PAGES:
        build_page(*pg)

L = 'en'
write('404.html', head('nf.title', 'nf.desc', '/').replace('<link rel="canonical" href="https://tebafoods.com/">', '<meta name="robots" content="noindex">', 1)
      + header('', '/') + f'<main><section class="page-hero">{X("h1", "nf.h1", " class=\"serif\"")}{X("p", "nf.p")}<p style="margin-top:20px"><a class="btn btn-yellow" href="/">{T("nf.back")}</a></p></section></main>' + WAVE + '<div style="height:60px"></div>' + footer())

# sitemap with language alternates
paths = ['/'] + [p[0] for p in PAGES] + ['/certificates/', '/quote/']
urls = []
for path in paths:
    for l in LANGS:
        alts = ''.join(f'<xhtml:link rel="alternate" hreflang="{a}" href="{SITE}{P(path, a)}"/>' for a in LANGS)
        alts += f'<xhtml:link rel="alternate" hreflang="x-default" href="{SITE}{path}"/>'
        urls.append(f'  <url><loc>{SITE}{P(path, l)}</loc>{alts}</url>')
write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' + '\n'.join(urls) + '\n</urlset>\n')

# small i18n helper used by products.js (status labels for owner-added products)
keep = {k: list(v) for k, v in S.items() if k.startswith('st.')}
write('assets/i18n.js', 'window.I18N=' + json.dumps(keep, ensure_ascii=False, separators=(',', ':')) + ';\n' + open(os.path.join(HERE, 'i18n_logic.js')).read())
print('built', len(urls), 'urls')
