// Certificates and previous clients, managed in the Back Office.
// Sections stay hidden until there is something to show.
{
const me = document.getElementById('showcase-js');
const L = (me && me.dataset) || {};
const lang = document.documentElement.lang || 'en';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const titleOf = (c) => (lang === 'it' && c.title_it) || (lang === 'ar' && c.title_ar) || c.title_en;
const fmtDate = (d) => {
  try { return new Date(d + 'T00:00:00').toLocaleDateString(lang === 'ar' ? 'ar-EG' : lang === 'it' ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }); }
  catch { return d; }
};
const reveal = (el) => { if (window.tebaReveal) window.tebaReveal(el); else el.classList.add('in'); };

// ---- full-size certificate viewer
let dlg = null;
function viewer() {
  if (dlg) return dlg;
  dlg = document.createElement('dialog');
  dlg.className = 'certview';
  dlg.setAttribute('aria-labelledby', 'certview-t');
  dlg.innerHTML = `<div class="cv-bar"><h2 id="certview-t"></h2><button type="button" class="cv-close" aria-label="${esc(L.close)}">✕</button></div><div class="cv-body"><img alt=""></div><p class="cv-meta"></p>`;
  document.body.appendChild(dlg);
  dlg.querySelector('.cv-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  return dlg;
}
function openCert(c) {
  const d = viewer();
  d.querySelector('h2').textContent = titleOf(c);
  const img = d.querySelector('img');
  img.src = '/api/img/' + encodeURIComponent(c.id);
  img.alt = titleOf(c);
  d.querySelector('.cv-meta').innerHTML = metaHtml(c);
  if (d.showModal) d.showModal(); else d.setAttribute('open', '');
}
function metaHtml(c) {
  const parts = [];
  if (c.issuer) parts.push(`<span>${esc(L.issuer)} <strong>${esc(c.issuer)}</strong></span>`);
  if (c.number) parts.push(`<span>${esc(L.no)} <bdi>${esc(c.number)}</bdi></span>`);
  if (c.valid_until) parts.push(`<span>${esc(L.valid)} <strong>${esc(fmtDate(c.valid_until))}</strong></span>`);
  return parts.join('');
}

const logoUrl = (c) => '/api/img/' + encodeURIComponent(c.id) + '-logo?v=' + encodeURIComponent(String(c.logo));
const logoHtml = (c) => (c.logo ? `<img src="${logoUrl(c)}" alt="${esc(titleOf(c))}" loading="lazy">` : `<span class="wm">${esc(titleOf(c))}</span>`);

function renderCerts(certs) {
  document.querySelectorAll('[data-show="certs"]').forEach((sec) => {
    const limit = Number(sec.dataset.limit || 0);
    const list = limit ? certs.slice(0, limit) : certs;
    const empty = sec.querySelector('[data-empty]');
    if (!list.length) {
      if (sec.dataset.always) { sec.hidden = false; if (empty) empty.hidden = false; }
      return;
    }
    if (sec.dataset.mode === 'logos') {
      // Home page: certificate logos only; a click opens the full certificate.
      const box = sec.querySelector('.cert-logos');
      box.innerHTML = '';
      list.forEach((c, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'clogo reveal'; b.dataset.d = String(i * 80);
        b.setAttribute('aria-label', `${L.view}: ${titleOf(c)}`); b.title = titleOf(c);
        b.innerHTML = logoHtml(c);
        b.addEventListener('click', () => openCert(c));
        box.appendChild(b); reveal(b);
      });
      sec.hidden = false;
      return;
    }
    const grid = sec.querySelector('.cert-grid');
    grid.innerHTML = '';
    list.forEach((c, i) => {
      const card = document.createElement('article');
      card.className = 'cert reveal';
      card.dataset.d = String(i * 80);
      card.innerHTML = `<div class="cert-logo-box">${c.logo ? logoHtml(c) : `<img src="/api/img/${encodeURIComponent(c.id)}" alt="" loading="lazy">`}</div>
        <div class="cert-body"><h3>${esc(titleOf(c))}</h3><p class="cert-meta">${metaHtml(c)}</p><button type="button" class="cert-view">${esc(L.view)}</button></div>`;
      card.querySelector('.cert-view').addEventListener('click', () => openCert(c));
      grid.appendChild(card);
      reveal(card);
    });
    sec.hidden = false;
  });
}

function renderClients(clients) {
  if (!clients.length) return;
  document.querySelectorAll('[data-show="clients"]').forEach((sec) => {
    const box = sec.querySelector('.logos');
    box.innerHTML = clients.map((c) => {
      const inner = c.logo
        ? `<img src="/api/img/${encodeURIComponent(c.id)}" alt="${esc(c.name)}" loading="lazy">`
        : `<span class="wordmark">${esc(c.name)}</span>`;
      const title = esc(c.name + (c.country ? ' · ' + c.country : ''));
      return c.url
        ? `<a class="logo" href="${esc(c.url)}" target="_blank" rel="noopener nofollow" title="${title}">${inner}</a>`
        : `<span class="logo" title="${title}">${inner}</span>`;
    }).join('');
    sec.hidden = false;
    sec.querySelectorAll('.reveal').forEach(reveal);
  });
}

fetch('/api/showcase')
  .then((r) => (r.ok ? r.json() : { certs: [], clients: [] }))
  .then((d) => { renderCerts(d.certs || []); renderClients(d.clients || []); })
  .catch(() => renderCerts([]));
}
