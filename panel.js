/* Tablero NPS · lee la planilla «NPS - Respuestas» a través del web app (accion: panel, con clave). */
(function () {
  'use strict';
  var API = window.NPS_API || '';
  var raiz = document.getElementById('tablero');
  var tip = document.getElementById('tip');
  var datos = null, clave = '', filtro = { empresa: '', segmento: '' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function guardarClave(v) { try { v ? sessionStorage.setItem('npsClave', v) : sessionStorage.removeItem('npsClave'); } catch (e) { /* sin almacenamiento */ } }
  function leerClave() { try { return sessionStorage.getItem('npsClave') || ''; } catch (e) { return ''; } }

  function pedir(c) {
    return fetch(API, { method: 'POST', redirect: 'follow', body: JSON.stringify({ accion: 'panel', clave: c }), headers: { 'Content-Type': 'text/plain;charset=utf-8' } })
      .then(function (r) { return r.json(); });
  }

  // ---------- Ingreso ----------
  var fLogin = document.getElementById('fLogin');
  function mostrarError(m) { document.getElementById('errLogin').textContent = m; }
  fLogin.addEventListener('submit', function (e) {
    e.preventDefault();
    entrar(document.getElementById('clave').value.trim());
  });
  function entrar(c) {
    var b = document.getElementById('entrar');
    if (b) { b.disabled = true; b.textContent = 'Cargando…'; }
    pedir(c).then(function (d) {
      if (d.ok) { clave = c; guardarClave(c); datos = d; pintar(); return; }
      guardarClave('');
      if (b) { b.disabled = false; b.textContent = 'Entrar'; }
      mostrarError(d.error === 'bloqueado' ? 'Demasiados intentos. Espera 10 minutos.' : 'Clave incorrecta.');
    }).catch(function () {
      if (b) { b.disabled = false; b.textContent = 'Entrar'; }
      mostrarError('No se pudo conectar con la planilla. Inténtalo de nuevo.');
    });
  }
  if (!/^https:\/\//.test(API)) mostrarError('Falta configurar config.js.');
  else if (leerClave()) entrar(leerClave());

  // ---------- Cálculos ----------
  function nps(rs) {
    var n = rs.length, p = 0, d = 0;
    rs.forEach(function (r) { if (r.nota >= 9) p++; else if (r.nota <= 6) d++; });
    return { n: n, p: p, d: d, neu: n - p - d, v: n ? Math.round((p - d) * 100 / n) : null };
  }
  function pct(a, b) { return b ? Math.round(a * 100 / b) : 0; }
  function firma(v) { return v == null ? '—' : v > 0 ? '+' + v : v < 0 ? '−' + Math.abs(v) : '0'; }
  function filtrar(lista) {
    return lista.filter(function (x) { return (!filtro.empresa || x.empresa === filtro.empresa) && (!filtro.segmento || x.segmento === filtro.segmento); });
  }
  function valores(lista, k) { return Array.from(new Set(lista.map(function (x) { return x[k] || '(sin dato)'; }))).sort(); }
  function agrupar(inv, resp, k) {
    return valores(inv, k).map(function (g) {
      var i = inv.filter(function (x) { return (x[k] || '(sin dato)') === g; });
      var r = resp.filter(function (x) { return (x[k] || '(sin dato)') === g; });
      return { g: g, inv: i.length, env: i.filter(function (x) { return x.invitacion; }).length, s: nps(r) };
    });
  }

  // ---------- Piezas ----------
  function barraNps(s) {
    if (!s.n) return '<div class="hb-track"></div>';
    return '<div class="hb-track"><div class="hb-stack">' +
      (s.d ? '<i style="background:var(--det);width:' + pct(s.d, s.n) + '%" data-tip="Detractores (0 a 6): ' + s.d + ' · ' + pct(s.d, s.n) + '%"></i>' : '') +
      (s.neu ? '<i style="background:var(--neu);width:' + pct(s.neu, s.n) + '%" data-tip="Neutros (7 y 8): ' + s.neu + ' · ' + pct(s.neu, s.n) + '%"></i>' : '') +
      (s.p ? '<i style="background:var(--prom);width:' + pct(s.p, s.n) + '%" data-tip="Promotores (9 y 10): ' + s.p + ' · ' + pct(s.p, s.n) + '%"></i>' : '') +
      '</div></div>';
  }
  var LEYENDA = '<div class="ley"><span style="--c:var(--det)">Detractores (0–6)</span><span style="--c:var(--neu)">Neutros (7–8)</span><span style="--c:var(--prom)">Promotores (9–10)</span></div>';

  function bloqueNps(titulo, filas) {
    filas = filas.filter(function (f) { return f.inv; }).sort(function (a, b) { return (b.s.n ? b.s.v : -999) - (a.s.n ? a.s.v : -999); });
    var h = '<div class="panel"><h2>' + esc(titulo) + '</h2><p class="hint">Composición de las respuestas y NPS de cada grupo. Con menos de 5 respuestas el NPS aún no es confiable.</p><div class="hb">';
    filas.forEach(function (f) {
      h += '<div class="hb-row"><div class="hb-lab">' + esc(f.g) + '</div>' + barraNps(f.s) +
        '<div class="hb-val' + (f.s.n < 5 ? ' muted' : '') + '"><b>' + firma(f.s.v) + '</b> <small>n=' + f.s.n + '</small></div></div>';
    });
    return h + '</div>' + LEYENDA + '</div>';
  }

  function bloqueTasa(filas, meta) {
    var h = '<div class="panel"><h2>Tasa de respuesta por empresa</h2><p class="hint">Respuestas sobre invitaciones. La línea punteada es la meta de ' + meta + '%.</p><div class="hb">';
    filas.filter(function (f) { return f.inv; }).forEach(function (f) {
      var t = pct(f.s.n, f.inv);
      h += '<div class="hb-row"><div class="hb-lab">' + esc(f.g) + '</div><div class="hb-track">' +
        '<div class="hb-bar" style="width:' + Math.max(t, 0.5) + '%" data-tip="' + esc(f.g) + ': ' + f.s.n + ' respuestas de ' + f.inv + ' invitaciones (' + f.env + ' con correo enviado)"></div>' +
        '<div class="hb-meta" style="left:' + meta + '%"></div></div><div class="hb-val"><b>' + t + '%</b> <small>' + f.s.n + '/' + f.inv + '</small></div></div>';
    });
    return h + '</div></div>';
  }

  function bloqueDias(resp, inv) {
    var cuenta = {};
    resp.forEach(function (r) { var d = String(r.fecha).slice(0, 10); if (d) cuenta[d] = (cuenta[d] || 0) + 1; });
    var envios = inv.map(function (x) { return x.invitacion; }).filter(Boolean).sort();
    var desde = envios[0] || Object.keys(cuenta).sort()[0];
    if (!desde) return '<div class="panel"><h2>Respuestas por día</h2><p class="vacio">Todavía no hay respuestas.</p></div>';
    var dias = [], d = new Date(desde + 'T12:00:00'), hoy = new Date();
    while (d <= hoy && dias.length < 60) { dias.push(d.toISOString().slice(0, 10)); d.setDate(d.getDate() + 1); }
    var max = Math.max.apply(null, dias.map(function (x) { return cuenta[x] || 0; }).concat([1]));
    var rec = {}; inv.forEach(function (x) { if (x.recordatorio) rec[x.recordatorio] = (rec[x.recordatorio] || 0) + 1; });
    var h = '<div class="panel"><h2>Respuestas por día</h2><p class="hint">Desde el primer envío. Pasa el cursor por una barra para ver el detalle.</p><div class="cols">';
    dias.forEach(function (x) {
      var n = cuenta[x] || 0;
      h += '<div data-tip="' + x.slice(8, 10) + '-' + x.slice(5, 7) + ': ' + n + ' respuesta' + (n === 1 ? '' : 's') + (rec[x] ? ' · ' + rec[x] + ' recordatorios enviados' : '') + '"><i style="height:' + (n / max * 100) + '%"></i></div>';
    });
    h += '</div><div class="cols-x">';
    dias.forEach(function (x, i) { h += '<span>' + (i % Math.ceil(dias.length / 10) === 0 ? x.slice(8, 10) + '/' + x.slice(5, 7) : '') + '</span>'; });
    return h + '</div></div>';
  }

  function bloqueMejorar(resp) {
    var c = {};
    resp.forEach(function (r) { if (r.mejorar) c[r.mejorar] = (c[r.mejorar] || 0) + 1; });
    var ks = Object.keys(c).sort(function (a, b) { return c[b] - c[a]; });
    var h = '<div class="panel"><h2>¿Qué mejorar primero? (pregunta 3)</h2><p class="hint">Una opción por respuesta, ordenadas de mayor a menor.</p>';
    if (!ks.length) return h + '<p class="vacio">Todavía no hay respuestas.</p></div>';
    var max = c[ks[0]];
    h += '<div class="hb">';
    ks.forEach(function (k) {
      h += '<div class="hb-row"><div class="hb-lab">' + esc(k) + '</div><div class="hb-track"><div class="hb-bar" style="width:' + (c[k] / max * 100) + '%" data-tip="' + esc(k) + ': ' + c[k] + '"></div></div>' +
        '<div class="hb-val"><b>' + c[k] + '</b> <small>' + pct(c[k], resp.length) + '%</small></div></div>';
    });
    return h + '</div></div>';
  }

  function score(n) { return '<span class="score ' + (n >= 9 ? 'p' : n >= 7 ? 'n' : 'd') + '">' + n + '</span>'; }
  function fecha(f) { return esc(String(f).slice(8, 10) + '-' + String(f).slice(5, 7) + ' ' + String(f).slice(11, 16)); }

  function bloqueDetractores(resp) {
    var det = resp.filter(function (r) { return r.nota <= 6; }).sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)); });
    var h = '<div class="panel"><h2>Detractores: derivar al ejecutivo dentro de 48 horas</h2><p class="hint">Notas de 0 a 6, la más reciente primero. El nombre aparece solo si la persona pidió contacto.</p>';
    if (!det.length) return h + '<p class="vacio">Sin detractores por ahora.</p></div>';
    h += '<div class="tablewrap"><table><tr><th>Fecha</th><th class="num">Nota</th><th>Empresa · recinto</th><th>Comentario</th><th>Qué mejorar</th><th>Derivar a</th><th>Contacto</th></tr>';
    det.forEach(function (r, i) {
      if (i === 15) h += '</table><details><summary>Ver los otros ' + (det.length - 15) + '</summary><table>';
      h += '<tr><td class="small">' + fecha(r.fecha) + '</td><td class="num">' + score(r.nota) + '</td><td>' + esc(r.empresa) + '<br><span class="small">' + esc(r.recinto) + '</span></td>' +
        '<td class="txt">' + (esc(r.comentario) || '<span class="small">—</span>') + '</td><td class="small">' + esc(r.mejorar === 'Otro' ? 'Otro: ' + r.mejorar_otro : r.mejorar) + '</td>' +
        '<td class="small">' + esc([r.ejecutivo, r.coordinador].filter(Boolean).join(' / ') || '(sin ejecutivo)') + '</td>' +
        '<td class="small">' + (r.contacto ? esc(r.nombre) + '<br>' + esc(r.correo) : 'No pidió') + '</td></tr>';
    });
    return h + '</table>' + (det.length > 15 ? '</details>' : '') + '</div></div>';
  }

  function bloqueComentarios(resp) {
    var cs = resp.filter(function (r) { return r.nota > 6 && (r.comentario || r.contacto); }).sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)); });
    var h = '<div class="panel"><h2>Comentarios y contactos de neutros y promotores</h2><p class="hint">Notas de 7 a 10 con comentario o que pidieron contacto.</p>';
    if (!cs.length) return h + '<p class="vacio">Sin comentarios por ahora.</p></div>';
    h += '<div class="tablewrap"><table><tr><th>Fecha</th><th class="num">Nota</th><th>Empresa</th><th>Comentario</th><th>Contacto</th></tr>';
    cs.forEach(function (r, i) {
      if (i === 15) h += '</table><details><summary>Ver los otros ' + (cs.length - 15) + '</summary><table>';
      h += '<tr><td class="small">' + fecha(r.fecha) + '</td><td class="num">' + score(r.nota) + '</td><td>' + esc(r.empresa) + '</td><td class="txt">' + (esc(r.comentario) || '<span class="small">—</span>') + '</td>' +
        '<td class="small">' + (r.contacto ? esc(r.nombre) + '<br>' + esc(r.correo) : '—') + '</td></tr>';
    });
    return h + '</table>' + (cs.length > 15 ? '</details>' : '') + '</div></div>';
  }

  function tablaGrupo(titulo, filas) {
    var h = '<details class="panel"><summary>' + esc(titulo) + '</summary><div class="tablewrap" style="margin-top:10px"><table><tr><th></th><th class="num">Invitaciones</th><th class="num">Respuestas</th><th class="num">Tasa</th><th class="num">NPS</th><th class="num">Prom.</th><th class="num">Neu.</th><th class="num">Det.</th></tr>';
    filas.forEach(function (f) {
      h += '<tr><td>' + esc(f.g) + '</td><td class="num">' + f.inv + '</td><td class="num">' + f.s.n + '</td><td class="num">' + pct(f.s.n, f.inv) + '%</td><td class="num">' + firma(f.s.v) + '</td><td class="num">' + f.s.p + '</td><td class="num">' + f.s.neu + '</td><td class="num">' + f.s.d + '</td></tr>';
    });
    return h + '</table></div></details>';
  }

  function selector(id, etiqueta, opciones, actual) {
    return '<label>' + etiqueta + ' <select id="' + id + '"><option value="">Todas</option>' +
      opciones.map(function (o) { return '<option' + (o === actual ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select></label>';
  }

  // ---------- Pintar ----------
  function pintar() {
    var inv = filtrar(datos.invitados), resp = filtrar(datos.respuestas);
    var t = nps(resp), meta = datos.meta || 50;
    var env = inv.filter(function (x) { return x.invitacion; }).length;
    var rec = inv.filter(function (x) { return x.recordatorio; }).length;
    var respondidos = inv.filter(function (x) { return x.respondio; }).length;
    var pend = inv.filter(function (x) { return x.invitacion && !x.respondio; }).length;
    var at = resp.filter(function (r) { return r.atencion; });
    var atOk = at.filter(function (r) { return r.atencion >= 4; }).length;
    var tasa = pct(respondidos, inv.length);

    var h = '<div class="tb-top"><div><h1>Tablero NPS · Referentes</h1><p class="sub">Datos de la planilla al ' + esc(datos.actualizado) + '</p></div>' +
      '<div class="acciones"><button class="btn ghost sm" id="recargar">Actualizar</button><button class="btn ghost sm" id="salir">Salir</button></div></div>';
    h += '<div class="filtros">' + selector('fEmpresa', 'Empresa', valores(datos.invitados, 'empresa'), filtro.empresa) +
      selector('fSegmento', 'Tipo de referente', valores(datos.invitados, 'segmento'), filtro.segmento) + '</div>';

    h += '<div class="kpis">';
    h += '<div class="panel kpi"><div class="eyebrow">Tasa de respuesta</div><div class="v">' + tasa + '%</div>' +
      '<div class="meter" data-tip="' + respondidos + ' de ' + inv.length + ' invitaciones respondidas · meta ' + meta + '%"><i style="width:' + Math.min(tasa, 100) + '%"></i><b style="left:' + meta + '%"></b></div>' +
      '<div class="meter-leyenda"><span>' + respondidos + ' de ' + inv.length + '</span><span>meta ' + meta + '%</span></div></div>';
    h += '<div class="panel kpi"><div class="eyebrow">NPS</div><div class="v">' + firma(t.v) + '</div>' +
      (t.n ? '<div class="stack">' +
        (t.d ? '<i style="background:var(--det);flex:' + t.d + '" data-tip="Detractores: ' + t.d + ' (' + pct(t.d, t.n) + '%)"></i>' : '') +
        (t.neu ? '<i style="background:var(--neu);flex:' + t.neu + '" data-tip="Neutros: ' + t.neu + ' (' + pct(t.neu, t.n) + '%)"></i>' : '') +
        (t.p ? '<i style="background:var(--prom);flex:' + t.p + '" data-tip="Promotores: ' + t.p + ' (' + pct(t.p, t.n) + '%)"></i>' : '') + '</div>' : '') +
      '<div class="d">' + t.p + ' promotores · ' + t.neu + ' neutros · ' + t.d + ' detractores</div></div>';
    h += '<div class="panel kpi"><div class="eyebrow">Envíos</div><div class="v">' + env + '<span class="muted" style="font-size:18px"> / ' + inv.length + '</span></div>' +
      '<div class="d">invitaciones enviadas · ' + rec + ' recordatorios · <b>' + pend + '</b> pendientes de responder</div></div>';
    h += '<div class="panel kpi"><div class="eyebrow">Atención (pregunta 2)</div><div class="v">' + (at.length ? pct(atOk, at.length) + '%' : '—') + '</div>' +
      '<div class="d">de acuerdo o muy de acuerdo en que el equipo resuelve en un plazo razonable</div></div>';
    h += '</div>';

    var porEmp = agrupar(inv, resp, 'empresa'), porSeg = agrupar(inv, resp, 'segmento');
    h += '<div class="grid2">' + bloqueNps(filtro.empresa ? 'NPS por tipo de referente' : 'NPS por empresa', filtro.empresa ? porSeg : porEmp) + bloqueTasa(porEmp, meta) + '</div>';
    h += '<div class="grid2">' + bloqueDias(resp, inv) + bloqueMejorar(resp) + '</div>';
    h += bloqueDetractores(resp);
    h += bloqueComentarios(resp);
    h += tablaGrupo('NPS por ejecutivo', agrupar(inv, resp, 'ejecutivo'));
    h += tablaGrupo('NPS por recinto', agrupar(inv, resp, 'recinto'));
    raiz.innerHTML = h;

    document.getElementById('fEmpresa').addEventListener('change', function (e) { filtro.empresa = e.target.value; pintar(); });
    document.getElementById('fSegmento').addEventListener('change', function (e) { filtro.segmento = e.target.value; pintar(); });
    document.getElementById('recargar').addEventListener('click', function (e) {
      e.target.disabled = true; e.target.textContent = 'Actualizando…';
      pedir(clave).then(function (d) { if (d.ok) { datos = d; } pintar(); }).catch(function () { pintar(); });
    });
    document.getElementById('salir').addEventListener('click', function () { guardarClave(''); location.reload(); });
  }

  // ---------- Tooltip ----------
  document.addEventListener('mouseover', function (e) {
    var el = e.target.closest && e.target.closest('[data-tip]');
    if (!el) { tip.hidden = true; return; }
    tip.textContent = el.getAttribute('data-tip'); tip.hidden = false;
  });
  document.addEventListener('mousemove', function (e) {
    if (tip.hidden) return;
    var x = Math.min(e.clientX + 14, window.innerWidth - tip.offsetWidth - 8);
    tip.style.left = x + 'px'; tip.style.top = (e.clientY + 16) + 'px';
  });
})();
