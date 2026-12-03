/* Encuesta de servicio · nps.grupomasgestion.cl
 * Lee el código del link (?c=), pide a la planilla qué encuesta corresponde y envía la respuesta.
 * Las opciones de la pregunta 3 deben ser idénticas a OPCIONES en el Apps Script. */
(function () {
  'use strict';

  var LIKERT = ['Muy en desacuerdo', 'En desacuerdo', 'Ni de acuerdo ni en desacuerdo', 'De acuerdo', 'Muy de acuerdo'];

  var USTED = {
    etiqueta: 'Encuesta de servicio',
    titulo: '¿Cómo ha sido trabajar con {empresa}?',
    descripcion: 'Queremos conocer su experiencia con el servicio que entregamos. Son 4 preguntas (1 opcional) y toma menos de 2 minutos. Sus respuestas las revisa directamente el área de Experiencia de Servicio y nos ayudan a decidir qué mejorar primero.',
    q1: 'Pensando en los últimos meses, ¿qué tan probable es que recomiende a {empresa} a un colega de otra institución de salud?',
    q2_intro: '¿Qué tan de acuerdo está con esta afirmación?',
    q2: 'Cuando tengo una consulta o solicitud, el equipo de {empresa} la resuelve en un plazo razonable.',
    q3: 'Si pudiéramos mejorar una sola cosa, ¿cuál debería ser?',
    h3: 'Elija una. Aunque esté conforme, díganos qué priorizaría.',
    otro: 'Cuéntenos cuál (opcional)',
    q4: '¿Algo más que quiera contarnos?',
    h4: 'El motivo de su nota, una sugerencia, un reconocimiento a alguien del equipo o una situación que debamos conocer.',
    placeholder: 'Escriba aquí',
    contacto: 'Me gustaría que me contacten para conversar sobre mi respuesta.',
    error: 'Para enviar, responda las preguntas 1, 2 y 3.',
    enviar: 'Enviar respuestas',
    enviando: 'Enviando…',
    gracias_t: 'Gracias por su evaluación',
    gracias: 'Su respuesta fue registrada y será revisada por el área de Experiencia de Servicio.',
    gracias_contacto: 'Como aceptó ser contactado, lo haremos dentro de 2 días hábiles.',
    usada: 'Esta encuesta ya fue respondida con este enlace. Muchas gracias por su tiempo.',
    cerrada: 'El plazo para responder terminó. Muchas gracias por su interés.',
    fallo: 'No pudimos guardar su respuesta. Revise su conexión e inténtelo nuevamente en unos minutos.',
    opciones: [
      'Cobertura de turnos: que siempre llegue el personal comprometido',
      'Aviso oportuno de cambios, atrasos o reemplazos',
      'Preparación y actitud del personal enviado',
      'Rapidez de respuesta del ejecutivo ante solicitudes o problemas',
      'Reportes, prefacturas y facturas correctos y a tiempo',
      'Otro',
    ],
  };

  var TU = {
    etiqueta: 'Encuesta a equipos',
    titulo: '¿Cómo ha sido trabajar con {empresa}?',
    descripcion: 'Queremos saber cómo vives el día a día trabajando con nosotros: turnos, pagos y la atención que recibes. Son 4 preguntas (1 opcional) y toma menos de 2 minutos. Las respuestas se revisan en conjunto; tu coordinador no ve tu respuesta individual.',
    q1: 'Pensando en los últimos meses, ¿qué tan probable es que le recomiendes a un colega trabajar con {empresa}?',
    q2_intro: '¿Qué tan de acuerdo estás con esta afirmación?',
    q2: 'Cuando tengo una consulta o solicitud, el equipo de {empresa} la resuelve en un plazo razonable.',
    q3: 'Si pudiéramos mejorar una sola cosa, ¿cuál debería ser?',
    h3: 'Elige una. Aunque estés conforme, cuéntanos qué priorizarías.',
    otro: 'Cuéntanos cuál (opcional)',
    q4: '¿Algo más que quieras contarnos?',
    h4: 'El motivo de tu nota, una sugerencia, un reconocimiento a alguien del equipo o una situación que debamos conocer.',
    placeholder: 'Escribe aquí',
    contacto: 'Me gustaría que me contacten para conversar sobre mi respuesta.',
    error: 'Para enviar, responde las preguntas 1, 2 y 3.',
    enviar: 'Enviar respuestas',
    enviando: 'Enviando…',
    gracias_t: '¡Gracias por tu tiempo!',
    gracias: 'Tu respuesta quedó registrada. Las respuestas se revisan en conjunto y con ellas definiremos qué mejoramos primero.',
    gracias_contacto: 'Como pediste conversar, alguien del equipo te escribirá dentro de 2 días hábiles.',
    usada: 'Esta encuesta ya fue respondida con este enlace. Muchas gracias por tu tiempo.',
    cerrada: 'El plazo para responder terminó. Gracias por tu interés.',
    fallo: 'No pudimos guardar tu respuesta. Revisa tu conexión e inténtalo de nuevo en unos minutos.',
  };

  var TEXTOS = {
    'referentes': USTED,
    'prestadores-contrato': Object.assign({}, TU, { opciones: [
      'Pago de remuneraciones a tiempo',
      'Liquidación correcta, sin errores ni reliquidaciones',
      'Asignación y aviso de turnos y cambios',
      'Contrato, anexos y documentos a tiempo',
      'Respuesta del ejecutivo o coordinador de contacto',
      'Otro',
    ] }),
    'prestadores-honorarios': Object.assign({}, TU, {
      q1: 'Pensando en los últimos meses, ¿qué tan probable es que le recomiendes a un colega hacer turnos con {empresa}?',
      opciones: [
        'Pago de honorarios a tiempo',
        'Pago correcto, sin reenvíos ni reliquidaciones',
        'Emisión y gestión de boletas de honorarios',
        'Asignación y aviso de turnos y cambios',
        'Respuesta del ejecutivo o coordinador de contacto',
        'Otro',
      ],
    }),
  };

  var INVALIDO = 'Revise que haya abierto el enlace completo que llegó en su correo. Si el problema sigue, responda ese correo y le ayudamos.';
  var app = document.getElementById('app');
  var API = window.NPS_API || '';

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function empresaTexto(e) {
    var p = String(e || '').split('/').map(function (s) { return s.trim(); }).filter(Boolean);
    return p.length <= 1 ? (p[0] || '') : p.slice(0, -1).join(', ') + ' y ' + p[p.length - 1];
  }
  function conEmpresa(t, emp) {
    var o = {};
    Object.keys(t).forEach(function (k) { o[k] = typeof t[k] === 'string' ? t[k].split('{empresa}').join(emp) : t[k]; });
    return o;
  }
  function aviso(titulo, texto, tono) {
    app.className = 'aviso-wrap';
    document.body.className = 'pagina-aviso';
    app.innerHTML = '<div class="panel aviso aviso-' + (tono || 'neutro') + '"><h1>' + esc(titulo) + '</h1><p>' + esc(texto) + '</p></div>';
    document.title = titulo;
    window.scrollTo(0, 0);
  }

  var codigo = (new URLSearchParams(location.search).get('c') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (codigo.length !== 10) { aviso('Enlace no válido', INVALIDO); return; }
  if (!/^https:\/\//.test(API)) { aviso('Encuesta no disponible', 'La encuesta no está disponible en este momento. Inténtelo nuevamente más tarde.'); return; }
  var cFmt = codigo.slice(0, 5) + '-' + codigo.slice(5);

  // Consulta por POST con text/plain: Apps Script la responde sin bloqueo de CORS
  fetch(API, { method: 'POST', redirect: 'follow', body: JSON.stringify({ accion: 'info', c: cFmt }), headers: { 'Content-Type': 'text/plain;charset=utf-8' } })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      var t = TEXTOS[d.publico] || USTED;
      if (d.ok) return formulario(conEmpresa(t, empresaTexto(d.empresa)), empresaTexto(d.empresa));
      if (d.error === 'respondida') return aviso('Encuesta ya respondida', t.usada);
      if (d.error === 'cerrada') return aviso('La encuesta ya cerró', t.cerrada);
      aviso('Enlace no válido', INVALIDO);
    })
    .catch(function () { aviso('Encuesta no disponible', 'No pudimos cargar la encuesta. Revise su conexión e inténtelo nuevamente en unos minutos.'); });

  function formulario(t, emp) {
    document.title = t.titulo;
    var h = '';
    h += '<form class="form" id="f" novalidate>';
    h += '<div class="panel form-head"><span class="aud">' + esc(t.etiqueta) + ' · ' + esc(emp) + '</span>';
    h += '<h1>' + esc(t.titulo) + '</h1><p class="hint">' + esc(t.descripcion) + '</p>';
    h += '<p class="hint leyenda"><span class="req">*</span> Obligatoria</p></div>';
    h += '<div class="panel alerta" id="alerta" role="alert" hidden></div>';

    h += '<fieldset class="panel q" data-q="q1"><legend>1. ' + esc(t.q1) + ' <span class="req">*</span></legend><div class="scale">';
    for (var i = 0; i <= 10; i++) h += '<label><input type="radio" name="q1" value="' + i + '"><span>' + i + '</span></label>';
    h += '</div><div class="scale-ends"><span>0 · Nada probable</span><span>10 · Muy probable</span></div></fieldset>';

    h += '<fieldset class="panel q" data-q="q2"><legend>2. ' + esc(t.q2_intro) + ' <span class="req">*</span></legend>';
    h += '<p class="afirmacion">«' + esc(t.q2) + '»</p><div class="scale likert">';
    LIKERT.forEach(function (l, j) { h += '<label><input type="radio" name="q2" value="' + (j + 1) + '"><span>' + esc(l) + '</span></label>'; });
    h += '</div></fieldset>';

    h += '<fieldset class="panel q" data-q="q3"><legend>3. ' + esc(t.q3) + ' <span class="req">*</span></legend>';
    h += '<p class="hint">' + esc(t.h3) + '</p><div class="opts">';
    t.opciones.forEach(function (o) { h += '<label><input type="radio" name="q3" value="' + esc(o) + '"> ' + esc(o) + '</label>'; });
    h += '</div><input type="text" name="otro" id="otro" maxlength="300" class="otro" hidden placeholder="' + esc(t.otro) + '" aria-label="' + esc(t.otro) + '"></fieldset>';

    h += '<div class="panel q"><label class="qt" for="q4">4. ' + esc(t.q4) + ' <span class="opc">(opcional)</span></label>';
    h += '<p class="hint">' + esc(t.h4) + '</p><textarea id="q4" name="q4" maxlength="2000" placeholder="' + esc(t.placeholder) + '"></textarea></div>';

    h += '<div class="panel q"><div class="opts"><label><input type="checkbox" name="contacto" value="1"> ' + esc(t.contacto) + '</label></div></div>';
    h += '<div class="form-foot"><span class="err" id="err" role="alert"></span><button class="btn" type="submit" id="enviar">' + esc(t.enviar) + '</button></div>';
    h += '</form>';
    app.className = 'form-wrap';
    app.innerHTML = h;

    var f = document.getElementById('f'), otro = document.getElementById('otro'), err = document.getElementById('err');
    var boton = document.getElementById('enviar'), alerta = document.getElementById('alerta');
    var marcado = function (n) { return f.querySelector('input[name=' + n + ']:checked'); };
    f.addEventListener('change', function (e) {
      var s = marcado('q3'); otro.hidden = !(s && s.value === 'Otro');
      var p = e.target.closest('.panel'); if (p) p.classList.remove('falta');
      if (!['q1', 'q2', 'q3'].some(function (n) { return !marcado(n); })) err.textContent = '';
    });
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      alerta.hidden = true;
      var faltan = ['q1', 'q2', 'q3'].filter(function (n) { return !marcado(n); });
      if (faltan.length) {
        err.textContent = t.error;
        faltan.forEach(function (n) { f.querySelector('[data-q=' + n + ']').classList.add('falta'); });
        f.querySelector('[data-q=' + faltan[0] + ']').scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      var datos = {
        c: cFmt, q1: Number(marcado('q1').value), q2: Number(marcado('q2').value), q3: marcado('q3').value,
        otro: otro.value, q4: f.q4.value, contacto: f.contacto.checked,
      };
      boton.disabled = true; boton.textContent = t.enviando;
      // text/plain evita la consulta previa (CORS) que Apps Script no responde
      fetch(API, { method: 'POST', redirect: 'follow', body: JSON.stringify(datos), headers: { 'Content-Type': 'text/plain;charset=utf-8' } })
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (d.ok) return aviso(t.gracias_t, t.gracias + (datos.contacto ? ' ' + t.gracias_contacto : ''), 'ok');
          if (d.error === 'respondida') return aviso('Encuesta ya respondida', t.usada);
          if (d.error === 'cerrada') return aviso('La encuesta ya cerró', t.cerrada);
          if (d.error === 'invalido') return aviso('Enlace no válido', INVALIDO);
          throw new Error(d.error || 'error');
        })
        .catch(function () {
          boton.disabled = false; boton.textContent = t.enviar;
          alerta.textContent = t.fallo; alerta.hidden = false;
          alerta.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
    });
  }
})();
