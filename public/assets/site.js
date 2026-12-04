{
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.12});
window.tebaReveal=el=>{el.style.transitionDelay=(el.dataset.d||0)+'ms';io.observe(el)};
document.querySelectorAll('.reveal').forEach(window.tebaReveal);
}
{
const btn = document.getElementById('chatbtn'), panel = document.getElementById('chatpanel');
if (btn && panel) {
  const label = btn.querySelector('span');
  const set = (open) => {
    panel.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    label.textContent = open ? btn.dataset.close : btn.dataset.open;
    btn.classList.toggle('open', open);
  };
  btn.addEventListener('click', () => set(panel.hidden));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { set(false); btn.focus(); } });
  document.addEventListener('click', (e) => { if (!panel.hidden && !e.target.closest('#chatfab')) set(false); });
}
}
{
// Keep the copyright year current without rebuilding the site.
const y = String(new Date().getFullYear());
document.querySelectorAll('.copy .yr').forEach((el) => { if (el.textContent !== y) el.textContent = y; });
}
