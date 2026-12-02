// Quote request form: saves the request on the site (owner area) and emails it to info@tebafoods.com.
{
const form = document.getElementById('qform');
const done = document.getElementById('qdone');
const btn = form.querySelector('button[type=submit]');
const btnText = btn.textContent;
const D = form.dataset;
const MAIL_TO = 'https://formsubmit.co/ajax/info@tebafoods.com';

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

  // Start both at the same time. keepalive lets the email finish even if the visitor leaves the page.
  // The email is sent as a plain form post (no CORS preflight), which is quicker.
  const mail = new URLSearchParams({
    _subject: `New quote request from ${data.name}${data.company ? ' (' + data.company + ')' : ''}`,
    _replyto: data.email,
    _template: 'table',
    _captcha: 'false',
    Name: data.name,
    Company: data.company || '-',
    Phone: data.phone,
    Email: data.email,
    'Interested in': data.interest.join(', ') || '-',
    Message: data.message,
    'Website language': data.lang,
  });
  const mailing = fetch(MAIL_TO, { method: 'POST', headers: { accept: 'application/json' }, body: mail, keepalive: true })
    .then((r) => r.ok).catch(() => false);
  const saving = fetch('/api/quote', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data), keepalive: true })
    .then((r) => r.ok).catch(() => false);

  // Show "thank you" as soon as the request is saved on the site; only wait for the email if saving failed.
  let ok = await saving;
  if (!ok) ok = await mailing;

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
