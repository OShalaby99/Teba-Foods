{
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.12});
window.tebaReveal=el=>{el.style.transitionDelay=(el.dataset.d||0)+'ms';io.observe(el)};
document.querySelectorAll('.reveal').forEach(window.tebaReveal);
}
