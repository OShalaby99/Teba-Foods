{
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CAT = { fruits: 'Fruits', vegetables: 'Vegetables', pulp: 'Pulp' };

async function api(path, opts = {}) {
  const res = await fetch(path, {
    credentials: 'same-origin',
    ...opts,
    headers: opts.body ? { 'content-type': 'application/json' } : {},
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  let data = {};
  try { data = await res.json(); } catch {}
  if (!res.ok) { const e = new Error(data.error || 'Something went wrong. Please try again.'); e.status = res.status; throw e; }
  return data;
}
const say = (el, text, ok = false) => { el.textContent = text; el.classList.toggle('ok', ok); };

// ---- views
// Always start signed out: any earlier sign-in is ended and the form is shown.
async function boot() {
  try { await api('/api/logout', { method: 'POST' }); } catch {}
  $('#login-view').hidden = false;
  $('#u').value = ''; $('#p').value = '';
  $('#u').focus();
}
function showDash(me) {
  $('#login-view').hidden = true;
  $('#dash-view').hidden = false;
  $('#logout').hidden = false;
  $('#who').textContent = me.username;
  $('#ph-cur').textContent = me.phone || 'not set';
  $('#reset-warn').hidden = !!me.resetReady;
  loadList();
  loadQuotes();
}

$('#login-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const msg = $('#login-msg');
  say(msg, 'Signing in…', true);
  try {
    await api('/api/login', { method: 'POST', body: { username: $('#u').value, password: $('#p').value } });
    $('#p').value = '';
    say(msg, '');
    showDash(await api('/api/me'));
  } catch (e) { say(msg, e.message); }
});

$('#logout').addEventListener('click', async () => {
  try { await api('/api/logout', { method: 'POST' }); } catch {}
  location.reload();
});

// ---- photo picking and resizing (keeps uploads small and fast)
let photoData = null;
function readPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) return reject(new Error('Choose a JPG, PNG or WebP photo.'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const max = 1400, s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.86));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That photo could not be opened.')); };
    img.src = url;
  });
}
async function takeFile(file) {
  try {
    photoData = await readPhoto(file);
    $('#preview').src = photoData; $('#preview').hidden = false; $('#drop-text').hidden = true;
    say($('#add-msg'), '');
  } catch (e) { photoData = null; say($('#add-msg'), e.message); }
}
$('#photo').addEventListener('change', (e) => takeFile(e.target.files[0]));
const drop = $('#drop');
['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, () => drop.classList.remove('over')));
drop.addEventListener('drop', (e) => { e.preventDefault(); takeFile(e.dataTransfer.files[0]); });

$('#add-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const msg = $('#add-msg'), btn = $('#add-btn');
  const cat = document.querySelector('input[name=cat]:checked').value;
  if (!$('#name_en').value.trim()) { say(msg, 'Enter the product name in English.'); $('#name_en').focus(); return; }
  if (!photoData) { say(msg, 'Add a photo of the product.'); return; }
  btn.disabled = true; say(msg, 'Uploading…', true);
  try {
    const { item } = await api('/api/products', { method: 'POST', body: {
      cat, name_en: $('#name_en').value, name_it: $('#name_it').value, name_ar: $('#name_ar').value,
      status: document.querySelector('input[name=status]:checked').value, image: photoData,
    } });
    say(msg, `Added “${item.name_en}” to the ${CAT[cat]} page.`, true);
    ['#name_en', '#name_it', '#name_ar'].forEach((s) => ($(s).value = ''));
    photoData = null; $('#photo').value = ''; $('#preview').hidden = true; $('#drop-text').hidden = false;
    loadList();
  } catch (e) { say(msg, e.message); }
  btn.disabled = false;
});

// ---- list of added products
let items = [], filter = 'all';
const PAGE = { fruits: '/fruits/', vegetables: '/vegetables/', pulp: '/frozen-pulp/' };
async function loadList() {
  try { items = (await api('/api/products')).items || []; } catch { items = []; }
  renderList();
}
function renderList() {
  const shown = items.filter((p) => filter === 'all' || p.cat === filter).sort((a, b) => b.created - a.created);
  $('#empty').hidden = shown.length > 0;
  $('#list').innerHTML = shown.map((p) => `
    <li data-id="${esc(p.id)}">
      <img src="/api/img/${esc(p.id)}" alt="">
      <div><div class="nm">${esc(p.name_en)}</div>
        <div class="meta"><span class="tag ${esc(p.cat)}">${esc(CAT[p.cat])}</span>${p.status === 'out' ? 'Out of stock' : 'Available'} · <a href="${PAGE[p.cat]}" target="_blank" rel="noopener">View page</a></div></div>
      <div class="act"><button type="button" class="tog">${p.status === 'out' ? 'Mark available' : 'Mark out of stock'}</button><button type="button" class="del">Delete</button></div>
    </li>`).join('');
}
document.querySelectorAll('.filters button').forEach((b) => b.addEventListener('click', () => {
  filter = b.dataset.f;
  document.querySelectorAll('.filters button').forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
  renderList();
}));
$('#list').addEventListener('click', async (e) => {
  const li = e.target.closest('li'); if (!li) return;
  const id = li.dataset.id, p = items.find((x) => x.id === id);
  if (e.target.classList.contains('tog')) {
    try { await api('/api/products/' + id, { method: 'PATCH', body: { status: p.status === 'out' ? 'available' : 'out' } }); loadList(); } catch (err) { alertInline(li, err.message); }
  }
  if (e.target.classList.contains('del')) {
    if (!e.target.classList.contains('sure')) { e.target.classList.add('sure'); e.target.textContent = 'Tap again to delete'; setTimeout(() => { e.target.classList.remove('sure'); e.target.textContent = 'Delete'; }, 4000); return; }
    try { await api('/api/products/' + id, { method: 'DELETE' }); loadList(); } catch (err) { alertInline(li, err.message); }
  }
});
function alertInline(li, text) { const m = li.querySelector('.meta'); m.textContent = text; m.style.color = 'var(--pom)'; }

// ---- account
$('#pw-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const msg = $('#pw-msg');
  try {
    await api('/api/account/password', { method: 'POST', body: { current: $('#pw-cur').value, next: $('#pw-new').value } });
    $('#pw-cur').value = $('#pw-new').value = '';
    say(msg, 'Password updated. Other devices have been signed out.', true);
  } catch (e) { say(msg, e.message); }
});
$('#ph-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const msg = $('#ph-msg');
  try {
    const r = await api('/api/account/phone', { method: 'POST', body: { phone: $('#ph').value, password: $('#ph-pw').value } });
    $('#ph-cur').textContent = r.phone; $('#ph').value = $('#ph-pw').value = '';
    say(msg, 'Recovery number saved.', true);
  } catch (e) { say(msg, e.message); }
});

// ---- quote requests from the website form
let quotes = [];
async function loadQuotes() {
  try { quotes = (await api('/api/quotes')).items || []; } catch { quotes = []; }
  renderQuotes();
}
function renderQuotes() {
  $('#q-count').textContent = quotes.length ? String(quotes.length) : '';
  $('#q-empty').hidden = quotes.length > 0;
  const wa = (p) => 'https://wa.me/' + String(p).replace(/[^\d]/g, '').replace(/^0+/, '');
  $('#q-list').innerHTML = quotes.map((q) => `
    <li data-id="${esc(q.id)}">
      <div class="who">${esc(q.name)}${q.company ? ` <small>· ${esc(q.company)}</small>` : ''}</div>
      <div class="when">${esc(new Date(q.created).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }))}</div>
      <div class="contact"><a href="tel:${esc(q.phone)}" dir="ltr">${esc(q.phone)}</a><a href="mailto:${esc(q.email)}" dir="ltr">${esc(q.email)}</a></div>
      ${q.interest && q.interest.length ? `<div class="tags">${q.interest.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
      <p class="qmsg">${esc(q.message)}</p>
      <p class="mailst ${q.mail ? (q.mail.ok ? 'ok' : 'bad') : ''}">${q.mail ? (q.mail.ok ? 'Emailed to info@tebafoods.com' : 'Email not sent: ' + esc(q.mail.message)) : 'Email status unknown'}</p>
      <div class="act"><a href="mailto:${esc(q.email)}?subject=${encodeURIComponent('Your quote request – TEBA')}">Reply by email</a><a href="${esc(wa(q.phone))}" target="_blank" rel="noopener">WhatsApp</a><button type="button" class="del">Delete</button></div>
    </li>`).join('');
}
$('#q-list').addEventListener('click', async (e) => {
  if (!e.target.classList.contains('del')) return;
  const li = e.target.closest('li');
  if (!e.target.classList.contains('sure')) { e.target.classList.add('sure'); e.target.textContent = 'Tap again to delete'; setTimeout(() => { e.target.classList.remove('sure'); e.target.textContent = 'Delete'; }, 4000); return; }
  try { await api('/api/quotes/' + li.dataset.id, { method: 'DELETE' }); loadQuotes(); } catch (err) { li.querySelector(".qmsg").textContent = err.message; }
});

boot();
window.addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
}
