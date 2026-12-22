// editar-aqui-1 (22-dic-2026): botón «Editar esta página» en el sitio público, sólo en el navegador de quien
// administra. El panel deja la marca `cv-edita` (nucleo.js) a quien tiene permiso de editar y la quita al salir.
// El botón no da permiso de nada: abre el editor del panel, que pide la sesión y las reglas de la base.
(function () {
  try { if (localStorage.getItem('cv-edita') !== '1') return; } catch (e) { return; }
  if (/[?&]edit=1/.test(location.search) || window.top !== window) return;
  var pagina = location.pathname.split('/').pop() || 'index.html';
  var destino;
  if (pagina === 'recomendados.html') destino = 'interno/recomendados.html';
  else if (/^(index|la-casa|recuerdos|opiniones|como-llegar|alquiler-[a-z-]+)\.html$/.test(pagina)) destino = 'interno/editar.html?p=' + pagina;
  else return;
  var a = document.createElement('a');
  a.textContent = '✏️ Editar esta página';
  a.href = './' + destino;
  a.setAttribute('style', 'position:fixed;left:14px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:9999;'
    + 'background:#22432f;color:#fff;padding:11px 16px;border-radius:999px;font:600 14px system-ui,sans-serif;'
    + 'text-decoration:none;box-shadow:0 4px 14px rgba(0,0,0,.3)');
  // La parte que se está mirando (las pestañas de «La casa») viaja con el enlace, para abrir ahí mismo.
  a.addEventListener('click', function () {
    var parte = location.hash.replace(/[^#A-Za-z0-9_-]/g, '');
    if (parte && destino.indexOf('editar.html?p=') !== -1) a.href = './' + destino + parte;
  });
  document.body.appendChild(a);
})();
