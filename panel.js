/* Tablero NPS · el tablero de la maqueta, leyendo en vivo la planilla «NPS - Respuestas» (accion: panel, con clave). */
(function () {
  'use strict';
  var API = window.NPS_API || '';
  var raiz = document.getElementById('tablero');
  var toastEl = document.getElementById('toast');
  var datos = null, clave = '', aud = '', empresa = '', wordSel = null;

  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var pct = function (a, b) { return b ? Math.round(a * 100 / b) : 0; };
  var sgn = function (v) { return v == null ? '—' : v > 0 ? '+' + v : v < 0 ? '−' + Math.abs(v) : '0'; };
  var nps = function (rs) { if (!rs.length) return null; var p = 0, d = 0; rs.forEach(function (r) { if (r.nota >= 9) p++; else if (r.nota <= 6) d++; }); return Math.round((p - d) * 100 / rs.length); };
  var MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var DIA = 864e5;
  var esFecha = function (s) { return /^\d{4}-\d{2}-\d{2}/.test(String(s || '')); };
  var aMs = function (s) { return Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)); };
  var hoyStr = function () { var d = new Date(Date.now() - 3 * 3600e3); return d.toISOString().slice(0, 10); };
  function toast(m) { toastEl.textContent = m; toastEl.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { toastEl.hidden = true; }, 3200); }
  function guardarClave(v) { try { v ? sessionStorage.setItem('npsClave', v) : sessionStorage.removeItem('npsClave'); } catch (e) { /* sin almacenamiento */ } }
  function leerClave() { try { return sessionStorage.getItem('npsClave') || ''; } catch (e) { return ''; } }
  function llamar(o) {
    return fetch(API, { method: 'POST', redirect: 'follow', body: JSON.stringify(o), headers: { 'Content-Type': 'text/plain;charset=utf-8' } }).then(function (r) { return r.json(); });
  }

  var AUD = {
    'referentes': { nombre: 'Referentes', who: 'Referente', meta: 50 },
    'prestadores-contrato': { nombre: 'Prestadores · contrato', who: 'Prestador', meta: 30 },
    'prestadores-honorarios': { nombre: 'Prestadores · honorarios', who: 'Prestador', meta: 30 },
  };

  // ---------- Ingreso ----------
  function errLogin(m) { var e = document.getElementById('errLogin'); if (e) e.textContent = m; }
  document.getElementById('fLogin').addEventListener('submit', function (e) { e.preventDefault(); entrar(document.getElementById('clave').value.trim()); });
  function entrar(c) {
    var b = document.getElementById('entrar');
    if (b) { b.disabled = true; b.textContent = 'Cargando…'; }
    llamar({ accion: 'panel', clave: c }).then(function (d) {
      if (d.ok) { clave = c; guardarClave(c); datos = d; armar(); return; }
      guardarClave(''); if (b) { b.disabled = false; b.textContent = 'Entrar'; }
      errLogin(d.error === 'bloqueado' ? 'Demasiados intentos. Espera 10 minutos.' : 'Clave incorrecta.');
    }).catch(function () { if (b) { b.disabled = false; b.textContent = 'Entrar'; } errLogin('No se pudo conectar con la planilla. Inténtalo de nuevo.'); });
  }
  if (!/^https:\/\//.test(API)) errLogin('Falta configurar config.js.');
  else if (leerClave()) entrar(leerClave());

  // ---------- Estructura (una vez) ----------
  function armar() {
    raiz.innerHTML =
      '<header class="top"><div><h1>Encuesta NPS · Tablero de seguimiento</h1><p class="sub" id="sub"></p></div>' +
      '<div class="toolbar"><span class="badge">En vivo · planilla NPS - Respuestas</span><button class="btn ghost sm" id="recargar" type="button">Actualizar</button><button class="btn ghost sm" id="salir" type="button">Salir</button></div></header>' +
      '<div class="dash">' +
      '<div class="toolbar"><div class="left"><span class="eyebrow" id="ap-lbl" hidden>Público</span><div class="seg" role="group" aria-labelledby="ap-lbl" id="audSeg" hidden></div>' +
      '<label for="fEmp" class="eyebrow">Empresa</label><select id="fEmp"><option value="">Todas</option></select></div><div class="wave" id="waveLbl"></div></div>' +
      '<div class="kpis" id="kpis"></div>' +
      '<div class="grid2"><div class="panel chart"><h2>Respuestas por día y tasa acumulada</h2><p class="hint" id="hint-daily"></p><div id="daily"></div>' +
      '<div class="legend"><span><i class="dot" style="background:var(--accent)"></i>Respuestas del día</span><span><i class="dot" style="background:var(--ink)"></i>Tasa acumulada</span><span><i class="dot" style="background:var(--warn)"></i>Recordatorio</span></div></div>' +
      '<div class="panel chart"><h2>Distribución de notas (pregunta 1)</h2><p class="hint">Cantidad de respuestas por nota de 0 a 10.</p><div id="hist"></div>' +
      '<div class="legend"><span><i class="dot" style="background:var(--bad)"></i>Detractores 0–6</span><span><i class="dot" style="background:var(--neutral)"></i>Neutros 7–8</span><span><i class="dot" style="background:var(--good)"></i>Promotores 9–10</span></div></div></div>' +
      '<div class="panel"><div class="toolbar" style="margin-bottom:12px"><div><h2>Avance por ejecutivo</h2><p class="hint" style="margin:0" id="hint-cart"></p></div><span class="small" id="pendLbl"></span></div><div class="tablewrap"><table id="tCart"></table></div></div>' +
      '<div class="grid2"><div class="panel"><h2>Detractores por contactar</h2><p class="hint">Notas de 0 a 6. Los contacta el ejecutivo en 48 horas hábiles; al hacerlo, márcalos como gestionados. El nombre aparece solo si la persona pidió contacto.</p><div class="tablewrap"><table id="tAlert"></table></div></div>' +
      '<div class="panel"><h2>¿Qué mejorar primero? (pregunta 3)</h2><p class="hint">Porcentaje de respuestas por opción.</p><div class="hbars" id="p4"></div>' +
      '<h2 style="margin-top:22px">Atención percibida (pregunta 2)</h2><p class="hint" style="margin-bottom:6px">Están de acuerdo o muy de acuerdo en que el equipo resuelve sus consultas en un plazo razonable.</p><div id="p3"></div></div></div>' +
      '<div class="panel"><h2>Comentarios recientes (pregunta 4)</h2><p class="hint">Motivo de la nota, sugerencias y reconocimientos.</p><div class="com-grid"><div>' +
      '<div class="wcloud" id="wcloud" aria-label="Palabras más mencionadas en los comentarios"></div>' +
      '<div class="legend"><span><i class="dot" style="background:var(--bad)"></i>Más usada por detractores</span><span><i class="dot" style="background:var(--neutral)"></i>Mixta o neutra</span><span><i class="dot" style="background:var(--good)"></i>Más usada por promotores</span></div>' +
      '<p class="hint" style="margin:6px 0 0">El tamaño indica en cuántos comentarios aparece la palabra. Toca una para ver solo esos comentarios.</p></div>' +
      '<div><div class="wfilter" id="wfilter" hidden></div><ul class="comments" id="comments"></ul></div></div></div>' +
      '</div>';
    document.getElementById('fEmp').addEventListener('change', function (e) { empresa = e.target.value; render(); });
    document.getElementById('audSeg').addEventListener('click', function (e) { var b = e.target.closest('[data-aud]'); if (b) { aud = b.dataset.aud; render(); } });
    document.getElementById('wcloud').addEventListener('click', function (e) { var b = e.target.closest('[data-w]'); if (!b) return; wordSel = wordSel === b.dataset.w ? null : b.dataset.w; render(); });
    document.getElementById('wfilter').addEventListener('click', function (e) { if (e.target.id === 'wclear') { wordSel = null; render(); } });
    document.getElementById('tAlert').addEventListener('click', marcar);
    document.getElementById('recargar').addEventListener('click', function (e) {
      var b = e.target; b.disabled = true; b.textContent = 'Actualizando…';
      llamar({ accion: 'panel', clave: clave }).then(function (d) { if (d.ok) datos = d; render(); toast('Datos actualizados.'); })
        .catch(function () { toast('No se pudo actualizar. Revisa tu conexión.'); })
        .then(function () { b.disabled = false; b.textContent = 'Actualizar'; });
    });
    document.getElementById('salir').addEventListener('click', function () { guardarClave(''); location.reload(); });
    render();
  }

  function marcar(e) {
    var b = e.target.closest('[data-g]'); if (!b) return;
    b.disabled = true;
    llamar({ accion: 'gestionar', clave: clave, codigo: b.dataset.g }).then(function (d) {
      if (!d.ok) throw new Error(d.error);
      datos.respuestas.forEach(function (r) { if (r.codigo === b.dataset.g) r.gestionado = d.gestionado; });
      render(); toast('Detractor marcado como gestionado.');
    }).catch(function () { b.disabled = false; toast('No se pudo marcar. Inténtalo de nuevo.'); });
  }

  // ---------- Palabras ----------
  var STOP = new Set('a al algo algun alguna algunas alguno algunos ante antes aqui asi aun aunque bien cada casi como con contra cual cuando de del desde donde dos el ella ellas ellos en entre era eran eres es esa esas ese eso esos esta estaba estado estamos estan estar estas este esto estos fue fueron ha habia han hasta hay hace hacen hacer la las le les lo los mas me mi mis mucho muchos muy nada ni no nos nosotros nunca o otra otras otro otros para pero poco por porque que quien se sea ser si sido siempre sin sobre solo son su sus tambien tan tanto te tengo tiene tienen todo todos tu tus un una uno unos vez veces y ya yo dijo dicen general tuve mismo misma mismos mismas fuera alguien nadie'.split(' '));
  var fold = function (w) { return w.normalize('NFD').replace(/[̀-ͯ]/g, ''); };
  var tokens = function (t) { return (String(t).toLowerCase().match(/[\p{L}]+/gu) || []).filter(function (w) { return (w.length >= 4 || w === 'tens') && !STOP.has(fold(w)); }); };
  var keyOf = function (w) { var f = fold(w); if (f.length < 5) return f; if (/[lnrdzj]es$/.test(f)) return f.slice(0, -2); if (f.endsWith('s')) return f.slice(0, -1); return f; };

  // ---------- Pintar ----------
  function render() {
    try { pintar(); } catch (err) {
      console.error(err);
      toast('No se pudo dibujar parte del tablero: ' + err.message);
    }
  }

  function pintar() {
    var publicos = Array.from(new Set(datos.invitados.map(function (x) { return x.publico || 'referentes'; })));
    if (!aud || publicos.indexOf(aud) < 0) aud = publicos[0] || 'referentes';
    var A = AUD[aud] || AUD.referentes;
    var seg = document.getElementById('audSeg');
    seg.hidden = document.getElementById('ap-lbl').hidden = publicos.length < 2;
    seg.innerHTML = publicos.map(function (p) { return '<button type="button" data-aud="' + p + '" aria-pressed="' + (p === aud) + '">' + esc((AUD[p] || {}).nombre || p) + '</button>'; }).join('');

    var delP = function (x) { return (x.publico || 'referentes') === aud; };
    var emps = Array.from(new Set(datos.invitados.filter(delP).map(function (x) { return x.empresa; }))).sort();
    var fEmp = document.getElementById('fEmp');
    if (emps.indexOf(empresa) < 0) empresa = '';
    fEmp.innerHTML = '<option value="">Todas</option>' + emps.map(function (e) { return '<option' + (e === empresa ? ' selected' : '') + '>' + esc(e) + '</option>'; }).join('');

    var base = datos.invitados.filter(function (x) { return delP(x) && (!empresa || x.empresa === empresa); });
    var resp = datos.respuestas.filter(function (r) { return (r.publico || 'referentes') === aud && (!empresa || r.empresa === empresa); });
    resp.forEach(function (r) { r.dia = String(r.fecha).slice(0, 10); });
    var deliv = base.filter(function (x) { return x.invitacion; });
    var hoy = hoyStr();

    // Ola: desde el primer envío hasta el cierre (o 21 días)
    var inicios = datos.invitados.map(function (x) { return x.invitacion; }).concat(resp.map(function (r) { return r.dia; })).filter(esFecha).sort();
    var ini = inicios[0] || hoy;
    var fin = esFecha(datos.cierre) && datos.cierre >= ini ? datos.cierre : new Date(aMs(ini) + 20 * DIA).toISOString().slice(0, 10);
    var WAVE = Math.max(1, Math.round((aMs(fin) - aMs(ini)) / DIA) + 1);
    var TODAY = Math.min(WAVE - 1, Math.max(0, Math.round((aMs(hoy) - aMs(ini)) / DIA)));
    var fmt = function (d) { var x = new Date(aMs(ini) + d * DIA); return x.getUTCDate() + ' ' + MES[x.getUTCMonth()]; };
    var idx = function (s) { return Math.round((aMs(s) - aMs(ini)) / DIA); };
    document.getElementById('sub').textContent = 'Datos de la planilla al ' + datos.actualizado + '.';
    document.getElementById('waveLbl').innerHTML = 'Ola 1 · baseline · <b>' + fmt(0) + ' – ' + fmt(WAVE - 1) + '</b> · hoy: <b>' + fmt(TODAY) + ' (día ' + (TODAY + 1) + ')</b>';

    var rate = pct(resp.length, deliv.length || base.length);
    var pro = resp.filter(function (r) { return r.nota >= 9; }).length, det = resp.filter(function (r) { return r.nota <= 6; }).length, neu = resp.length - pro - det;
    var N = nps(resp);
    var hoyN = resp.filter(function (r) { return r.dia === hoy; }).length;
    var abiertos = resp.filter(function (r) { return r.nota <= 6 && !r.gestionado; });
    var vencidos = abiertos.filter(function (r) { return idx(hoy) - idx(r.dia) > 2; }).length;
    var nState = N === null ? '' : N > 0 ? '<span class="pill good">Sobre meta</span>' : '<span class="pill bad">Bajo meta (&gt; 0)</span>';

    document.getElementById('kpis').innerHTML =
      '<div class="panel kpi"><div class="eyebrow">Invitaciones enviadas</div><div class="v">' + deliv.length + '</div><div class="d">de ' + base.length + ' en la base · ' + (base.length - deliv.length) + ' por enviar</div></div>' +
      '<div class="panel kpi"><div class="eyebrow">Tasa de respuesta</div><div class="v">' + rate + '%</div><div class="d">' + resp.length + ' respuestas · ' + hoyN + ' hoy · meta ' + A.meta + '%</div><div class="meter" aria-hidden="true"><i style="width:' + Math.min(rate, 100) + '%"></i><b style="left:' + A.meta + '%"></b></div></div>' +
      '<div class="panel kpi"><div class="eyebrow">NPS acumulado</div><div class="v">' + sgn(N) + '</div><div class="d">' + nState + ' · n = ' + resp.length + '</div>' +
      '<div class="stack" aria-hidden="true"><i style="flex:' + det + ';background:var(--bad)"></i><i style="flex:' + neu + ';background:var(--neutral)"></i><i style="flex:' + pro + ';background:var(--good)"></i></div>' +
      '<div class="legend"><span>' + pct(det, resp.length) + '% det.</span><span>' + pct(neu, resp.length) + '% neu.</span><span>' + pct(pro, resp.length) + '% prom.</span></div></div>' +
      '<div class="panel kpi"><div class="eyebrow">Detractores abiertos</div><div class="v">' + abiertos.length + '</div><div class="d">' + (vencidos ? '<span class="pill bad">' + vencidos + ' con más de 48 h</span>' : '<span class="pill good">Todos dentro de plazo</span>') + '</div></div>';

    // Gráfico diario
    var W = 640, H = 230, L = 34, R = 40, T = 14, B = 30, iw = W - L - R, ih = H - T - B, bw = iw / WAVE;
    var counts = Array.from({ length: WAVE }, function (_, d) { return resp.filter(function (r) { return idx(r.dia) === d; }).length; });
    var maxC = Math.max(4, Math.ceil(Math.max.apply(null, counts) / 4) * 4);
    var recDias = {}; base.forEach(function (x) { if (x.recordatorio) recDias[idx(x.recordatorio)] = (recDias[idx(x.recordatorio)] || 0) + 1; });
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Respuestas por día y tasa acumulada">', cum = 0, pts = [];
    for (var g = 0; g <= 4; g++) { var y = T + ih - ih * g / 4; svg += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" stroke="var(--line)"/><text x="' + (L - 6) + '" y="' + (y + 3) + '" text-anchor="end">' + (maxC * g / 4) + '</text><text x="' + (W - R + 6) + '" y="' + (y + 3) + '">' + (25 * g) + '%</text>'; }
    var y50 = T + ih - ih * A.meta / 100;
    svg += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y50 + '" y2="' + y50 + '" stroke="var(--ink)" stroke-dasharray="3 4" opacity=".5"/><text x="' + (W - R - 4) + '" y="' + (y50 - 5) + '" text-anchor="end">meta ' + A.meta + '%</text>';
    Object.keys(recDias).forEach(function (d) { d = +d; if (d < 0 || d >= WAVE) return; var x = L + bw * d + bw / 2; svg += '<line x1="' + x + '" x2="' + x + '" y1="' + T + '" y2="' + (T + ih) + '" stroke="var(--warn)" stroke-dasharray="2 3"><title>' + fmt(d) + ': ' + recDias[d] + ' recordatorios enviados</title></line>'; });
    var den = Math.max(1, deliv.length || base.length);
    counts.forEach(function (c, d) {
      var x = L + bw * d + 2, h = ih * c / maxC;
      if (d <= TODAY) { svg += '<rect x="' + x + '" y="' + (T + ih - h) + '" width="' + Math.max(bw - 4, 1) + '" height="' + h + '" rx="2" fill="var(--accent)" opacity="' + (d === TODAY ? 1 : 0.7) + '"><title>' + fmt(d) + ': ' + c + ' respuesta' + (c === 1 ? '' : 's') + '</title></rect>'; cum += c; pts.push([L + bw * d + bw / 2, T + ih - ih * Math.min(1, cum / den)]); }
      else svg += '<rect x="' + x + '" y="' + (T + ih - 3) + '" width="' + Math.max(bw - 4, 1) + '" height="3" fill="var(--line)"/>';
      if (d % Math.max(1, Math.ceil(WAVE / 7)) === 0 || d === TODAY) svg += '<text x="' + (L + bw * d + bw / 2) + '" y="' + (H - 10) + '" text-anchor="middle"' + (d === TODAY ? ' style="fill:var(--ink);font-weight:600"' : '') + '>' + fmt(d) + '</text>';
    });
    if (pts.length) {
      svg += '<polyline points="' + pts.map(function (p) { return p.join(','); }).join(' ') + '" fill="none" stroke="var(--ink)" stroke-width="2"/>';
      var lp = pts[pts.length - 1]; svg += '<circle cx="' + lp[0] + '" cy="' + lp[1] + '" r="4" fill="var(--ink)"/><text x="' + (lp[0] + 7) + '" y="' + (lp[1] - 6) + '" style="fill:var(--ink);font-weight:600">' + rate + '%</text>';
    }
    document.getElementById('daily').innerHTML = svg + '</svg>';
    document.getElementById('hint-daily').textContent = 'Las barras son respuestas del día; la línea es la tasa de respuesta acumulada contra la meta de ' + A.meta + '%.';

    // Histograma
    var hc = Array.from({ length: 11 }, function (_, i) { return resp.filter(function (r) { return r.nota === i; }).length; }), hm = Math.max.apply(null, [2].concat(hc));
    var HW = 400, HH = 230, hl = 10, hr = 10, ht = 18, hb = 24, hbw = (HW - hl - hr) / 11, hih = HH - ht - hb;
    var hs = '<svg viewBox="0 0 ' + HW + ' ' + HH + '" role="img" aria-label="Distribución de notas de 0 a 10">';
    hc.forEach(function (c, i) {
      var h = hih * c / hm, x = hl + hbw * i + 3, col = i <= 6 ? 'var(--bad)' : i <= 8 ? 'var(--neutral)' : 'var(--good)';
      hs += '<rect x="' + x + '" y="' + (ht + hih - h) + '" width="' + (hbw - 6) + '" height="' + Math.max(h, 1) + '" rx="2" fill="' + col + '"><title>Nota ' + i + ': ' + c + '</title></rect><text x="' + (x + (hbw - 6) / 2) + '" y="' + (ht + hih - h - 4) + '" text-anchor="middle">' + (c || '') + '</text><text x="' + (x + (hbw - 6) / 2) + '" y="' + (HH - 8) + '" text-anchor="middle" style="fill:var(--ink)">' + i + '</text>';
    });
    document.getElementById('hist').innerHTML = hs + '</svg>';

    // Avance por ejecutivo
    var ejes = Array.from(new Set(base.map(function (x) { return x.ejecutivo || '(sin ejecutivo)'; })));
    var rows = ejes.map(function (c) {
      var b = base.filter(function (x) { return (x.ejecutivo || '(sin ejecutivo)') === c; });
      var dv = b.filter(function (x) { return x.invitacion; });
      var r = resp.filter(function (x) { return (x.ejecutivo || '(sin ejecutivo)') === c; });
      return { c: c, emp: Array.from(new Set(b.map(function (x) { return x.empresa; }))).join(', '), inv: dv.length || b.length, r: r.length, rate: pct(r.length, dv.length || b.length), nps: nps(r) };
    }).sort(function (a, b) { return a.rate - b.rate; });
    document.getElementById('hint-cart').textContent = 'Ordenado de menor a mayor tasa de respuesta. Una cartera tiene muestra suficiente con ' + A.meta + '% de respuesta y al menos 3 respuestas.';
    document.getElementById('tCart').innerHTML = '<tr><th>Ejecutivo</th>' + (empresa ? '' : '<th>Empresa</th>') + '<th class="num">Enviadas</th><th class="num">Respondidas</th><th class="num">Tasa</th><th class="num">NPS</th><th>Muestra</th></tr>' +
      rows.map(function (x) {
        var ok = x.rate >= A.meta && x.r >= 3, falt = Math.max(Math.ceil(x.inv * A.meta / 100) - x.r, 3 - x.r);
        return '<tr><td>' + esc(x.c) + '</td>' + (empresa ? '' : '<td class="small">' + esc(x.emp) + '</td>') + '<td class="num">' + x.inv + '</td><td class="num">' + x.r + '</td>' +
          '<td class="num"><div class="bar-inline"><i style="width:' + (x.rate * 0.6) + 'px"></i>' + x.rate + '%</div></td>' +
          '<td class="num" style="color:' + (x.nps === null ? 'var(--muted)' : x.nps > 0 ? 'var(--good)' : 'var(--bad)') + '">' + sgn(x.nps) + '</td>' +
          '<td>' + (ok ? '<span class="pill good">Suficiente</span>' : '<span class="pill warn">Faltan ' + falt + '</span>') + '</td></tr>';
      }).join('');
    document.getElementById('pendLbl').textContent = (deliv.length - resp.length) + ' pendientes de responder · los recordatorios salen desde la planilla';

    // Detractores
    var al = resp.filter(function (r) { return r.nota <= 6; }).sort(function (a, b) { return ((a.gestionado ? 1 : 0) - (b.gestionado ? 1 : 0)) || String(a.fecha).localeCompare(String(b.fecha)); });
    document.getElementById('tAlert').innerHTML = '<tr><th>' + A.who + '</th><th>Recinto · ejecutivo</th><th class="num">Nota</th><th>Estado</th><th></th></tr>' +
      (al.length ? al.slice(0, 10).map(function (r) {
        var age = idx(hoy) - idx(r.dia);
        var st = r.gestionado ? '<span class="pill good">Gestionado</span>' : age > 2 ? '<span class="pill bad">Vencido · ' + age + ' días</span>' : '<span class="pill warn">Abierto · ' + (age === 0 ? 'hoy' : age + ' d') + '</span>';
        return '<tr><td>' + (r.contacto ? esc(r.nombre) + '<br><span class="small">' + esc(r.correo) + '</span>' : '<span class="small">' + esc(r.codigo) + ' · no pidió contacto</span>') + '</td>' +
          '<td>' + esc(r.recinto) + '<br><span class="small">' + esc(r.empresa) + ' · ' + esc(r.ejecutivo || 'sin ejecutivo') + '</span></td><td class="num">' + r.nota + '</td><td>' + st + '</td>' +
          '<td>' + (r.gestionado ? '' : '<button class="btn ghost sm" data-g="' + esc(r.codigo) + '" type="button">Marcar</button>') + '</td></tr>';
      }).join('') : '<tr><td colspan="5" class="small">Sin detractores en este filtro.</td></tr>') +
      (al.length > 10 ? '<tr><td colspan="5" class="small">y ' + (al.length - 10) + ' más (ver pestaña «Resumen» de la planilla)</td></tr>' : '');

    // Pregunta 3 y pregunta 2
    var ops = {};
    resp.forEach(function (r) { if (r.mejorar) ops[r.mejorar] = (ops[r.mejorar] || 0) + 1; });
    document.getElementById('p4').innerHTML = Object.keys(ops).map(function (o) { return { o: o, v: pct(ops[o], resp.length) }; }).sort(function (a, b) { return b.v - a.v; })
      .map(function (x) { return '<div class="hbar"><span>' + esc(x.o) + '</span><span class="num-f">' + x.v + '%</span><div class="track"><i style="width:' + x.v + '%"></i></div></div>'; }).join('') || '<p class="small" style="margin:0">Aún no hay respuestas.</p>';
    var at = resp.filter(function (r) { return r.atencion; }), ag = pct(at.filter(function (r) { return r.atencion >= 4; }).length, at.length);
    document.getElementById('p3').innerHTML = '<div class="hbar"><span>De acuerdo o muy de acuerdo</span><span class="num-f">' + ag + '%</span><div class="track"><i style="width:' + ag + '%"></i></div></div>';

    // Nube de palabras
    var withText = resp.filter(function (r) { return r.comentario || (r.mejorar === 'Otro' && r.mejorar_otro); });
    var texto = function (r) { return (r.comentario || '') + ' ' + (r.mejorar_otro || ''); };
    var stats = {};
    withText.forEach(function (r) {
      var seen = new Map();
      tokens(texto(r)).forEach(function (w) { var k = keyOf(w); if (!seen.has(k)) seen.set(k, w); });
      seen.forEach(function (w, k) { var st = stats[k] || (stats[k] = { n: 0, sum: 0, forms: {} }); st.n++; st.sum += r.nota; st.forms[w] = (st.forms[w] || 0) + 1; });
    });
    var label = function (k) { return Object.entries(stats[k].forms).sort(function (a, b) { return b[1] - a[1]; })[0][0]; };
    var top = Object.entries(stats).filter(function (e) { return e[1].n >= (withText.length >= 20 ? 2 : 1); }).sort(function (a, b) { return b[1].n - a[1].n || a[0].localeCompare(b[0]); }).slice(0, 32);
    if (wordSel && !stats[wordSel]) wordSel = null;
    var maxN = top.length ? top[0][1].n : 1, minN = top.length ? top[top.length - 1][1].n : 1;
    var arr = []; top.forEach(function (t, i) { if (i % 2) arr.push(t); else arr.unshift(t); });
    document.getElementById('wcloud').innerHTML = arr.length ? arr.map(function (e) {
      var w = e[0], v = e[1], avg = v.sum / v.n, cls = avg <= 6.5 ? 'w-d' : avg >= 8.5 ? 'w-p' : 'w-n';
      var size = maxN === minN ? 20 : 13 + 23 * Math.sqrt((v.n - minN) / (maxN - minN));
      return '<button type="button" class="' + cls + '" style="font-size:' + size.toFixed(1) + 'px" data-w="' + esc(w) + '" aria-pressed="' + (w === wordSel) + '" title="' + v.n + ' comentario' + (v.n === 1 ? '' : 's') + ' · nota promedio ' + avg.toFixed(1) + '">' + esc(label(w)) + '</button>';
    }).join('') : '<span class="small">Aún no hay comentarios para analizar.</span>';
    var wf = document.getElementById('wfilter');
    wf.hidden = !wordSel;
    if (wordSel) wf.innerHTML = 'Comentarios que mencionan <strong style="color:var(--ink)">«' + esc(label(wordSel)) + '»</strong> · ' + stats[wordSel].n + ' <button type="button" id="wclear">Quitar filtro</button>';

    // Comentarios
    var hlw = function (t) { var e = esc(t); if (!wordSel) return e; return e.replace(/\p{L}+/gu, function (m) { return keyOf(m.toLowerCase()) === wordSel ? '<mark>' + m + '</mark>' : m; }); };
    var cm = withText.filter(function (r) { return !wordSel || tokens(texto(r)).map(keyOf).indexOf(wordSel) >= 0; })
      .sort(function (a, b) { return String(b.fecha).localeCompare(String(a.fecha)); }).slice(0, wordSel ? 15 : 8);
    document.getElementById('comments').innerHTML = cm.map(function (r) {
      return '<li><span class="score ' + (r.nota <= 6 ? 'd' : r.nota <= 8 ? 'n' : 'p') + '">' + r.nota + '</span><div>' +
        (r.comentario ? '<p>' + hlw(r.comentario) + '</p>' : '') +
        (r.mejorar === 'Otro' && r.mejorar_otro ? '<p style="color:var(--muted)"><span class="pill warn" style="margin-right:6px">Otro</span>' + hlw(r.mejorar_otro) + '</p>' : '') +
        '<small>' + esc(r.recinto) + ' · ' + esc(r.empresa) + ' · ' + fmt(idx(r.dia)) + ', ' + esc(String(r.fecha).slice(11, 16)) + ' · ' + esc(r.mejorar) + '</small></div></li>';
    }).join('') || '<li class="small">Aún no hay comentarios.</li>';
  }
})();
