// Keeps the catalogue page in step with the Back Office:
// - original products: stock status, names, or removal by the owner
// - products the team added: shown after the original ones
{
const grid = document.getElementById('grid');
let items = [], managed = false;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lang = () => (window.tebaLang ? window.tebaLang() : 'en');
const nameOf = (p) => (lang() === 'it' && p.name_it) || (lang() === 'ar' && p.name_ar) || p.name_en;
const stText = (p) => (window.tebaT ? window.tebaT(p.status === 'out' ? 'st.out' : 'st.available') : '');

function render() {
  if (!managed) return; // storage not reachable: leave the page exactly as built
  const byId = new Map(items.map((p) => [p.id, p]));

  // Original products built into the page.
  grid.querySelectorAll('.card[data-pid]').forEach((card) => {
    const p = byId.get(card.dataset.pid);
    if (!p) { card.remove(); return; } // removed by the owner
    const st = card.querySelector('.status');
    if (st) { st.textContent = stText(p); st.classList.toggle('out', p.status === 'out'); }
    const h = card.querySelector('h2, h3');
    const n = nameOf(p);
    if (h && n && h.textContent !== n) h.textContent = n;
  });

  // Products the team added.
  grid.querySelectorAll('.card.added').forEach((n) => n.remove());
  const band = grid.dataset.band, ratio = grid.dataset.ratio;
  items.filter((p) => !p.builtin).forEach((p, i) => {
    const el = document.createElement('article');
    el.className = 'card added reveal';
    el.dataset.d = String(i * 80);
    el.style.setProperty('--band', band);
    const src = p.img || '/api/img/' + encodeURIComponent(p.id);
    el.innerHTML = `<img src="${esc(src)}" alt="${esc(nameOf(p))} – TEBA" loading="lazy" style="--ratio:${esc(ratio)}">` +
      `<div class="body"><h2>${esc(nameOf(p))}</h2><p class="status${p.status === 'out' ? ' out' : ''}">${esc(stText(p))}</p></div>`;
    grid.appendChild(el);
    if (window.tebaReveal) window.tebaReveal(el); else el.classList.add('in');
  });
}

fetch('/api/products?cat=' + encodeURIComponent(grid.dataset.cat))
  .then((r) => (r.ok ? r.json() : { items: [] }))
  .then((d) => { managed = d.managed === true; items = Array.isArray(d.items) ? d.items : []; render(); })
  .catch(() => {});
}
