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
  try { await api('/api/admin/logout', { method: 'POST' }); } catch {}
  $('#login-view').hidden = false;
  $('#u').value = ''; $('#p').value = '';
  $('#u').focus();
}
let ME = null;
const ROLE_NAME = { admin: 'Site Admin', owner: 'Owner', moderator: 'Moderator' };
const RANK = { moderator: 1, owner: 2, admin: 3 };
function showDash(me) {
  ME = me;
  $('#login-view').hidden = true;
  $('#dash-view').hidden = false;
  $('#logout').hidden = false;
  $('#who').textContent = me.username;
  $('#role').textContent = ROLE_NAME[me.role] || me.role;
  $('#role').className = 'role ' + me.role;
  $('#dash-title').textContent = (ROLE_NAME[me.role] || '') + ' dashboard';
  document.title = ($('#dash-title').textContent) + ' | TEBA';
  const owner = me.role === 'owner' || me.role === 'admin'; // full access
  $('#team-panel').hidden = !owner;
  $('#pw-form').hidden = !owner;
  $('#owner-grid').hidden = !owner;
  $('#list-panel').hidden = !owner;
  $('#showcase-grid').hidden = !owner;
  $('#prod-grid').classList.add('solo');
  loadQuotes();
  if (owner) { loadTeam().then(loadList); loadCerts(); loadClients(); }
}

$('#login-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const msg = $('#login-msg');
  say(msg, 'Signing in…', true);
  try {
    await api('/api/admin/login', { method: 'POST', body: { username: $('#u').value, password: $('#p').value } });
    $('#p').value = '';
    say(msg, '');
    showDash(await api('/api/admin/me'));
  } catch (e) { say(msg, e.message); }
});

$('#logout').addEventListener('click', async () => {
  try { await api('/api/admin/logout', { method: 'POST' }); } catch {}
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
    const { item } = await api('/api/admin/products', { method: 'POST', body: {
      cat, name_en: $('#name_en').value, name_it: $('#name_it').value, name_ar: $('#name_ar').value,
      status: document.querySelector('input[name=status]:checked').value, image: photoData,
    } });
    say(msg, `Added “${item.name_en}” to the ${CAT[cat]} page.`, true);
    ['#name_en', '#name_it', '#name_ar'].forEach((s) => ($(s).value = ''));
    photoData = null; $('#photo').value = ''; $('#preview').hidden = true; $('#drop-text').hidden = false;
    if (ME && ME.role === 'owner') loadList();
  } catch (e) { say(msg, e.message); }
  btn.disabled = false;
});

// ---- list of added products
let items = [], filter = 'all';
const PAGE = { fruits: '/fruits/', vegetables: '/vegetables/', pulp: '/frozen-pulp/' };
async function loadList() {
  try { items = (await api('/api/admin/products')).items || []; } catch { items = []; }
  renderList();
}
// "Site Admin" for the original catalogue and anything without a recorded author,
// "Owner" for products the owner added, otherwise "Moderator – <username>".
function addedBy(p) {
  if (!p.by) return 'Site Admin';
  const name = String(p.by).toLowerCase();
  const u = team.find((x) => x.username.toLowerCase() === name) || (ME && ME.username.toLowerCase() === name ? ME : null);
  if ((u && u.role === 'admin') || p.by === 'Admin') return 'Site Admin';
  if ((u && u.role === 'owner') || p.by === 'Owner') return 'Owner';
  return 'Moderator – ' + p.by;
}
function renderList() {
  const sorted = [...items].sort((a, b) => (b.created || 0) - (a.created || 0) || (a.order ?? 0) - (b.order ?? 0));
  document.querySelectorAll('#list .pcol').forEach((col) => {
    const shown = sorted.filter((p) => p.cat === col.dataset.cat);
    col.querySelector('.n').textContent = String(shown.length);
    col.querySelector('.plist').innerHTML = shown.length ? shown.map((p) => {
      const who = addedBy(p), cls = who === 'Site Admin' ? 'admin' : who === 'Owner' ? 'owner' : 'mod';
      const when = p.created ? ' · ' + esc(new Date(p.created).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })) : '';
      return `
      <li data-id="${esc(p.id)}">
        <img src="${esc(p.img || '/api/img/' + p.id)}" alt="">
        <div class="info"><div class="nm">${esc(p.name_en)}</div>
          <div class="by">Added by <strong class="by-${cls}">${esc(who)}</strong>${when}</div>
          <div class="meta"><span class="stock ${p.status === 'out' ? 'out' : ''}">${p.status === 'out' ? 'Out of stock' : 'Available'}</span> · <a href="${PAGE[p.cat]}" target="_blank" rel="noopener">View page</a></div></div>
        <div class="act"><button type="button" class="tog">${p.status === 'out' ? 'Mark available' : 'Mark out of stock'}</button><button type="button" class="del">Delete</button></div>
      </li>`;
    }).join('') : '<li class="none">No products yet.</li>';
  });
}
$('#list').addEventListener('click', async (e) => {
  const li = e.target.closest('li'); if (!li) return;
  const id = li.dataset.id, p = items.find((x) => x.id === id);
  if (e.target.classList.contains('tog')) {
    try { await api('/api/admin/products/' + id, { method: 'PATCH', body: { status: p.status === 'out' ? 'available' : 'out' } }); loadList(); } catch (err) { alertInline(li, err.message); }
  }
  if (e.target.classList.contains('del')) {
    if (!e.target.classList.contains('sure')) { e.target.classList.add('sure'); e.target.textContent = 'Tap again to delete'; setTimeout(() => { e.target.classList.remove('sure'); e.target.textContent = 'Delete'; }, 4000); return; }
    try { await api('/api/admin/products/' + id, { method: 'DELETE' }); loadList(); } catch (err) { alertInline(li, err.message); }
  }
});
function alertInline(li, text) { const m = li.querySelector('.meta'); m.textContent = text; m.style.color = 'var(--pom)'; }

// ---- account
$('#pw-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const msg = $('#pw-msg');
  try {
    await api('/api/admin/account/password', { method: 'POST', body: { current: $('#pw-cur').value, next: $('#pw-new').value } });
    $('#pw-cur').value = $('#pw-new').value = '';
    say(msg, 'Password updated. Other devices have been signed out.', true);
  } catch (e) { say(msg, e.message); }
});

// ---- quote requests from the website form
let quotes = [];
async function loadQuotes() {
  try { quotes = (await api('/api/admin/quotes')).items || []; } catch { quotes = []; }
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
  try { await api('/api/admin/quotes/' + li.dataset.id, { method: 'DELETE' }); loadQuotes(); } catch (err) { li.querySelector(".qmsg").textContent = err.message; }
});

// ---- team (owner only)
let team = [];
async function loadTeam() {
  try { team = (await api('/api/admin/users')).items || []; } catch { team = []; }
  $('#team').innerHTML = team
    .slice().sort((a, b) => (RANK[b.role] || 0) - (RANK[a.role] || 0))
    .map((u) => {
      const self = ME && u.username === ME.username;
      const canEdit = !self && ME && (RANK[ME.role] || 0) > (RANK[u.role] || 0);
      const acts = self ? '<div class="small">You</div>'
        : canEdit ? `<div class="act"><button type="button" class="reset">New password</button>${u.role === 'moderator' ? '<button type="button" class="del">Remove</button>' : ''}</div>`
        : '<div class="small">Protected</div>';
      return `
    <li data-u="${esc(u.username)}"><div><strong>${esc(u.username)}</strong> <span class="role ${esc(u.role)}">${esc(ROLE_NAME[u.role] || u.role)}</span></div>
    ${acts}
    ${canEdit ? `<form class="newpw" hidden><label>New password for ${esc(u.username)}</label><input type="text" autocomplete="off" minlength="8"><button class="btn btn-yellow btn-sm" type="submit">Save</button><p class="msg" role="alert"></p></form>` : ''}</li>`;
    }).join('');
}
$('#team').addEventListener('click', async (e) => {
  const li = e.target.closest('li'); if (!li) return;
  const name = li.dataset.u;
  if (e.target.classList.contains('reset')) { const f = li.querySelector('.newpw'); f.hidden = !f.hidden; if (!f.hidden) f.querySelector('input').focus(); }
  if (e.target.classList.contains('del')) {
    if (!e.target.classList.contains('sure')) { e.target.classList.add('sure'); e.target.textContent = 'Tap again to remove'; setTimeout(() => { e.target.classList.remove('sure'); e.target.textContent = 'Remove'; }, 4000); return; }
    try { await api('/api/admin/users/' + encodeURIComponent(name), { method: 'DELETE' }); loadTeam(); } catch (err) { alert(err.message); }
  }
});
$('#team').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, li = f.closest('li'), msg = f.querySelector('.msg');
  try {
    await api('/api/admin/users/' + encodeURIComponent(li.dataset.u), { method: 'PATCH', body: { password: f.querySelector('input').value } });
    say(msg, 'Saved. Give them the new password; they have been signed out.', true); f.querySelector('input').value = '';
  } catch (err) { say(msg, err.message); }
});
$('#team-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const msg = $('#t-msg');
  try {
    const { item } = await api('/api/admin/users', { method: 'POST', body: { username: $('#t-user').value, password: $('#t-pass').value } });
    say(msg, `Added ${item.username}. Send them the address tebafoods.com/admin, their username and password, and add their email to the Cloudflare Access list.`, true);
    $('#t-user').value = ''; $('#t-pass').value = '';
    loadTeam();
  } catch (e) { say(msg, e.message); }
});

// ---- shared: pick an image, resize it in the browser
function pickImage(file, { max = 1400, keepPng = false, quality = 0.86 } = {}) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\/(jpeg|png|webp)$/.test(file.type)) return reject(new Error('Choose a JPG, PNG or WebP image.'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      const g = c.getContext('2d');
      const png = keepPng && file.type !== 'image/jpeg';
      if (!png) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That image could not be opened.')); };
    img.src = url;
  });
}
function dropZone(zoneSel, opts, msgSel) {
  const zone = $(zoneSel), input = zone.querySelector('input'), prev = zone.querySelector('img'), text = zone.querySelector('span');
  const state = { data: null };
  const take = async (f) => {
    try { state.data = await pickImage(f, opts); prev.src = state.data; prev.hidden = false; text.hidden = true; say($(msgSel), ''); }
    catch (e) { state.data = null; say($(msgSel), e.message); }
  };
  input.addEventListener('change', () => take(input.files[0]));
  ['dragenter', 'dragover'].forEach((t) => zone.addEventListener(t, (e) => { e.preventDefault(); zone.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((t) => zone.addEventListener(t, () => zone.classList.remove('over')));
  zone.addEventListener('drop', (e) => { e.preventDefault(); take(e.dataTransfer.files[0]); });
  state.clear = () => { state.data = null; input.value = ''; prev.hidden = true; text.hidden = false; };
  return state;
}
const tapTwice = (btn, label, again) => {
  if (btn.classList.contains('sure')) return true;
  btn.classList.add('sure'); btn.textContent = again;
  setTimeout(() => { btn.classList.remove('sure'); btn.textContent = label; }, 4000);
  return false;
};

// ---- certificates
const certImg = dropZone('#c-drop', { max: 2000, quality: 0.88 }, '#c-msg');
let certs = [];
async function loadCerts() {
  try { certs = (await api('/api/admin/certs')).items || []; } catch { certs = []; }
  const today = new Date().toISOString().slice(0, 10);
  $('#cert-list').innerHTML = certs.length ? certs.slice().sort((a, b) => b.created - a.created).map((c) => {
    const expired = c.valid_until && c.valid_until < today;
    const st = c.visible === false ? ['hidden', 'Hidden'] : expired ? ['expired', 'Expired'] : ['live', 'On the website'];
    return `<li data-id="${esc(c.id)}"><img src="/api/img/${esc(c.id)}" alt="">
      <div><div class="nm">${esc(c.title_en)}</div>
      <div class="meta">${c.issuer ? esc(c.issuer) + ' · ' : ''}${c.valid_until ? 'Valid until ' + esc(c.valid_until) : 'No expiry date'}</div>
      <span class="chip ${st[0]}">${st[1]}</span></div>
      <div class="act"><button type="button" class="vis">${c.visible === false ? 'Show' : 'Hide'}</button><button type="button" class="del">Delete</button></div></li>`;
  }).join('') : '<li class="none">No certificates yet.</li>';
}
$('#cert-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const msg = $('#c-msg');
  if (!$('#c-title').value.trim()) { say(msg, 'Enter the certificate name in English.'); return; }
  if (!certImg.data) { say(msg, 'Add a photo or scan of the certificate.'); return; }
  const btn = ev.target.querySelector('button[type=submit]'); btn.disabled = true; say(msg, 'Uploading…', true);
  try {
    await api('/api/admin/certs', { method: 'POST', body: {
      title_en: $('#c-title').value, title_it: $('#c-title-it').value, title_ar: $('#c-title-ar').value,
      issuer: $('#c-issuer').value, number: $('#c-number').value, valid_until: $('#c-valid').value, image: certImg.data,
    } });
    ['#c-title', '#c-title-it', '#c-title-ar', '#c-issuer', '#c-number', '#c-valid'].forEach((s) => ($(s).value = ''));
    certImg.clear(); say(msg, 'Published. It is now on the Certificates page.', true); loadCerts();
  } catch (e) { say(msg, e.message); }
  btn.disabled = false;
});
$('#cert-list').addEventListener('click', async (e) => {
  const li = e.target.closest('li[data-id]'); if (!li) return;
  const c = certs.find((x) => x.id === li.dataset.id);
  try {
    if (e.target.classList.contains('vis')) { await api('/api/admin/certs/' + c.id, { method: 'PATCH', body: { visible: c.visible === false } }); loadCerts(); }
    if (e.target.classList.contains('del') && tapTwice(e.target, 'Delete', 'Tap again to delete')) { await api('/api/admin/certs/' + c.id, { method: 'DELETE' }); loadCerts(); }
  } catch (err) { say($('#c-msg'), err.message); }
});

// ---- previous clients
const logoImg = dropZone('#k-drop', { max: 600, keepPng: true }, '#k-msg');
let clients = [];
async function loadClients() {
  try { clients = (await api('/api/admin/clients')).items || []; } catch { clients = []; }
  $('#client-list').innerHTML = clients.length ? clients.map((c, i) => `<li data-id="${esc(c.id)}">
      ${c.logo ? `<img class="lg" src="/api/img/${esc(c.id)}" alt="">` : `<span class="lg wm">${esc(c.name)}</span>`}
      <div><div class="nm">${esc(c.name)}</div><div class="meta">${[c.country, c.url].filter(Boolean).map(esc).join(' · ') || '&nbsp;'}</div>
      <span class="chip ${c.visible === false ? 'hidden' : 'live'}">${c.visible === false ? 'Hidden' : 'On the website'}</span></div>
      <div class="act"><button type="button" class="up" aria-label="Move up" ${i === 0 ? 'disabled' : ''}>↑</button><button type="button" class="down" aria-label="Move down" ${i === clients.length - 1 ? 'disabled' : ''}>↓</button><button type="button" class="vis">${c.visible === false ? 'Show' : 'Hide'}</button><button type="button" class="del">Delete</button></div></li>`).join('')
    : '<li class="none">No clients yet. The "Trusted by" band stays hidden until you add one.</li>';
}
$('#client-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const msg = $('#k-msg');
  if (!$('#k-name').value.trim()) { say(msg, 'Enter the client name.'); return; }
  const btn = ev.target.querySelector('button[type=submit]'); btn.disabled = true; say(msg, 'Saving…', true);
  try {
    await api('/api/admin/clients', { method: 'POST', body: { name: $('#k-name').value, country: $('#k-country').value, url: $('#k-url').value, logo: logoImg.data } });
    ['#k-name', '#k-country', '#k-url'].forEach((s) => ($(s).value = ''));
    logoImg.clear(); say(msg, 'Added. It now shows in the "Trusted by" band.', true); loadClients();
  } catch (e) { say(msg, e.message); }
  btn.disabled = false;
});
$('#client-list').addEventListener('click', async (e) => {
  const li = e.target.closest('li[data-id]'); if (!li) return;
  const c = clients.find((x) => x.id === li.dataset.id);
  try {
    if (e.target.classList.contains('up') || e.target.classList.contains('down')) { await api('/api/admin/clients/' + c.id, { method: 'PATCH', body: { move: e.target.classList.contains('up') ? 'up' : 'down' } }); loadClients(); }
    if (e.target.classList.contains('vis')) { await api('/api/admin/clients/' + c.id, { method: 'PATCH', body: { visible: c.visible === false } }); loadClients(); }
    if (e.target.classList.contains('del') && tapTwice(e.target, 'Delete', 'Tap again to delete')) { await api('/api/admin/clients/' + c.id, { method: 'DELETE' }); loadClients(); }
  } catch (err) { say($('#k-msg'), err.message); }
});

boot();
window.addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
}
