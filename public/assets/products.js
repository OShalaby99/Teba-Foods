// Products pages: keeps the cards in step with the Back Office and runs the search box.
// - original products: stock status, names, removal, and the owner's cuts, packing and season
// - products the team added: added as cards in the same style
{
const grid = document.getElementById('grid');
const box = document.getElementById('psearch');
const none = document.getElementById('pnone');
const D = grid.dataset;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lang = document.documentElement.lang || 'en';
const nameOf = (p) => (lang === 'it' && p.name_it) || (lang === 'ar' && p.name_ar) || p.name_en;
const altOf = (p) => (lang === 'ar' ? p.name_en : p.name_ar) || '';
const stText = (p) => (window.tebaT ? window.tebaT(p.status === 'out' ? 'st.out' : 'st.available') : '');
const BAND = { fruits: 'var(--red)', vegetables: 'var(--green)', pulp: 'var(--yellow)' };
const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()) : []);

function specsHtml(p) {
  const prep = list(p.prep), pack = list(p.pack), season = typeof p.season === 'string' ? p.season.trim() : '';
  let h = '';
  if (prep.length) h += `<div><h3>${esc(D.lPrep)}</h3><div class="cuts">${prep.map((c) => `<span>${esc(c)}</span>`).join('')}</div></div>`;
  if (pack.length) h += `<div><h3>${esc(D.lPack)}</h3><ul>${pack.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></div>`;
  if (season) h += `<p><strong>${esc(D.lSeason)}</strong> ${esc(season)}</p>`;
  return h;
}
function fill(card, p) {
  const st = card.querySelector('.status');
  if (st) { st.textContent = stText(p); st.classList.toggle('out', p.status === 'out'); }
  const h = card.querySelector('h2'), n = nameOf(p);
  if (h && n && h.textContent !== n) h.textContent = n;
  const a = card.querySelector('.alt'), alt = altOf(p);
  if (a) { a.textContent = alt; a.hidden = !alt; }
  const sp = card.querySelector('.pc-specs'), html = specsHtml(p);
  sp.innerHTML = html; sp.hidden = !html;
  card.dataset.words = [p.name_en, p.name_it, p.name_ar, ...list(p.prep)].join(' ').toLowerCase();
}
function addedCard(p, i) {
  const el = document.createElement('article');
  el.className = 'pcard reveal added';
  el.dataset.pid = p.id; el.dataset.cat = p.cat; el.dataset.d = String((i % 3) * 90);
  el.style.setProperty('--band', BAND[p.cat] || 'var(--red)');
  const src = p.img || '/api/img/' + encodeURIComponent(p.id);
  const altLang = lang === 'ar' ? 'en' : 'ar';
  el.innerHTML = `<div class="pc-img"><img src="${esc(src)}" alt="${esc(nameOf(p))} – TEBA" loading="lazy"><span class="pc-ice" aria-hidden="true"></span><p class="status"></p></div>` +
    `<div class="pc-body"><h2></h2><p class="alt" lang="${altLang}" dir="${altLang === 'ar' ? 'rtl' : 'ltr'}"></p>` +
    `<a class="btn btn-red pc-quote" href="${esc(D.quote)}?product=${encodeURIComponent(p.name_en)}">${esc(D.lQuote)}</a><div class="pc-specs" hidden></div></div>`;
  fill(el, p);
  return el;
}

function counts(items) {
  const n = { all: items.length, fruits: 0, vegetables: 0, pulp: 0 };
  items.forEach((p) => { if (n[p.cat] !== undefined) n[p.cat]++; });
  document.querySelectorAll('.ptab').forEach((t) => { const c = t.querySelector('.n'); if (c && n[t.dataset.tab] !== undefined) c.textContent = String(n[t.dataset.tab]); });
}

function search() {
  const q = (box.value || '').trim().toLowerCase();
  let shown = 0;
  grid.querySelectorAll('.pcard').forEach((c) => {
    const ok = !q || (c.dataset.words || '').includes(q) || c.querySelector('h2').textContent.toLowerCase().includes(q);
    c.hidden = !ok; if (ok) shown++;
  });
  none.hidden = shown > 0;
  const pc = document.getElementById('pcount'); if (pc) pc.textContent = String(shown);
}
box.addEventListener('input', search);

fetch('/api/products')
  .then((r) => (r.ok ? r.json() : null))
  .then((d) => {
    if (!d || d.managed !== true || !Array.isArray(d.items)) return; // storage not reachable: keep the page as built
    const items = d.items;
    const byId = new Map(items.map((p) => [p.id, p]));
    const cat = D.cat;
    grid.querySelectorAll('.pcard[data-pid]').forEach((card) => {
      if (card.classList.contains('added')) return;
      const p = byId.get(card.dataset.pid);
      if (!p) card.remove(); else fill(card, p);
    });
    grid.querySelectorAll('.pcard.added').forEach((n) => n.remove());
    const hasCard = new Set([...grid.querySelectorAll('.pcard[data-pid]')].map((c) => c.dataset.pid));
    items.filter((p) => !hasCard.has(p.id) && (!cat || p.cat === cat)).forEach((p, i) => {
      const el = addedCard(p, i);
      grid.appendChild(el);
      if (window.tebaReveal) window.tebaReveal(el); else el.classList.add('in');
    });
    counts(items);
    search();
  })
  .catch(() => {});
}
