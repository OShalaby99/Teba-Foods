// Loads products the owner added in the admin page and shows them after the built-in ones.
{
const grid = document.getElementById('grid');
let items = [];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nameOf = p => {
  const l = window.tebaLang ? window.tebaLang() : 'en';
  return (l === 'it' && p.name_it) || (l === 'ar' && p.name_ar) || p.name_en;
};
const render = () => {
  grid.querySelectorAll('.card.added').forEach(n => n.remove());
  const band = grid.dataset.band, ratio = grid.dataset.ratio;
  items.forEach((p, i) => {
    const el = document.createElement('article');
    el.className = 'card added reveal';
    el.dataset.d = String(i * 80);
    el.style.setProperty('--band', band);
    const stKey = p.status === 'out' ? 'st.out' : 'st.available';
    el.innerHTML = `<img src="/api/img/${encodeURIComponent(p.id)}" alt="${esc(nameOf(p))}" loading="lazy" style="--ratio:${esc(ratio)}">` +
      `<div class="body"><h3>${esc(nameOf(p))}</h3><p class="status${p.status === 'out' ? ' out' : ''}">${esc(window.tebaT ? window.tebaT(stKey) : '')}</p></div>`;
    grid.appendChild(el);
    if (window.tebaReveal) window.tebaReveal(el); else el.classList.add('in');
  });
};
fetch('/api/products?cat=' + encodeURIComponent(grid.dataset.cat))
  .then(r => r.ok ? r.json() : { items: [] })
  .then(d => { items = Array.isArray(d.items) ? d.items : []; render(); })
  .catch(() => {});
document.addEventListener('tebalang', render);
}
