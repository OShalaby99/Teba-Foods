window.I18N={"st.available":["● Available","● Disponibile","● متوفر"],"st.out":["● Out of stock","● Esaurito","● غير متوفر"]};
// Each language has its own pages (/, /it/, /ar/), so the language comes from the page itself.
(function(){
  var LANGS=['en','it','ar'];
  var cur=document.documentElement.lang||'en';
  if(LANGS.indexOf(cur)<0)cur='en';
  window.tebaLang=function(){return cur};
  window.tebaT=function(k){var v=window.I18N[k];return v?v[LANGS.indexOf(cur)]:''};
})();
