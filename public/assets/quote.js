// Quote request form: saves the request on the site (owner area) and emails it to info@tebafoods.com via Web3Forms.
{
const form = document.getElementById('qform');
const done = document.getElementById('qdone');
const btn = form.querySelector('button[type=submit]');
const btnText = btn.textContent;
const D = form.dataset;
const MAIL_TO = 'https://api.web3forms.com/submit';
const MAIL_KEY = 'ddf46c97-d7ee-44d5-accf-43cef149383d'; // Web3Forms access key: public by design, only sends to info@tebafoods.com

const field = (name) => form.elements[name];
const setErr = (input, msg) => {
  const box = input.closest('.f').querySelector('.err');
  if (box) box.textContent = msg || '';
  input.setAttribute('aria-invalid', msg ? 'true' : 'false');
};

function validate() {
  let first = null;
  const check = (name, test, msg) => {
    const el = field(name);
    const ok = test(el.value.trim());
    setErr(el, ok ? '' : msg);
    if (!ok && !first) first = el;
  };
  check('name', (v) => v.length > 1, D.req);
  check('phone', (v) => /^\+?[\d\s()-]{7,20}$/.test(v), D.badphone);
  check('email', (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), D.bademail);
  check('message', (v) => v.length > 2, D.req);
  if (first) first.focus();
  return !first;
}

['name', 'phone', 'email', 'message'].forEach((n) => field(n).addEventListener('input', () => setErr(field(n), '')));

form.addEventListener('submit', async (ev) => {
  ev.preventDefault();
  form.querySelector('.form-err').textContent = '';
  if (!validate()) return;
  if (field('_honey').value) return; // bots

  const data = {
    name: field('name').value.trim(),
    company: field('company').value.trim(),
    phone: field('phone').value.trim(),
    email: field('email').value.trim(),
    interest: [...form.querySelectorAll('input[name=interest]:checked')].map((c) => c.value),
    message: field('message').value.trim(),
    lang: D.lang,
  };
  btn.disabled = true; btn.textContent = D.sending;

  // Start both at the same time; show "thank you" as soon as the request is saved on the site.
  const mailing = fetch(MAIL_TO, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      access_key: MAIL_KEY,
      subject: `New quote request from ${data.name}${data.company ? ' (' + data.company + ')' : ''}`,
      from_name: 'TEBA website',
      replyto: data.email,
      name: data.name,
      email: data.email,
      company: data.company || '-',
      phone: data.phone,
      'interested in': data.interest.join(', ') || '-',
      message: data.message,
      'website language': data.lang,
      botcheck: false,
    }),
  })
    .then(async (r) => {
      let body = {};
      try { body = await r.json(); } catch {}
      const ok = r.ok && (body.success === true || String(body.success) === 'true');
      return { ok, message: body.message || `HTTP ${r.status}` };
    })
    .catch((e) => ({ ok: false, message: 'Could not reach the email service: ' + (e && e.message ? e.message : 'network error') }));

  const saving = fetch('/api/quote', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) })
    .then(async (r) => (r.ok ? (await r.json()).id || 'saved' : null)).catch(() => null);

  // Report what the email service answered, so the owner area can show it next to the request.
  Promise.all([saving, mailing]).then(([id, m]) => {
    if (window.console) console.info('[TEBA quote] email result:', m);
    if (id && id !== 'saved') {
      fetch('/api/quote-mail', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id, ok: m.ok, message: m.message }) }).catch(() => {});
    }
  });

  let ok = !!(await saving);
  if (!ok) ok = (await mailing).ok;

  btn.disabled = false; btn.textContent = btnText;
  if (ok) {
    form.reset();
    form.hidden = true;
    done.hidden = false;
    done.focus();
    window.scrollTo({ top: done.getBoundingClientRect().top + window.scrollY - 120, behavior: 'smooth' });
  } else {
    form.querySelector('.form-err').textContent = D.err;
  }
});

document.getElementById('qagain').addEventListener('click', () => {
  done.hidden = true; form.hidden = false; field('name').focus();
});
}
