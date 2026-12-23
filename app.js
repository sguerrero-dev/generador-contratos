{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pesos = n => Math.round(n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

// ---------- Números en letras ----------
const UNI = 'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'.split(' ');
const DEC = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const CEN = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];
const apoc = s => s.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un');
function letras(n) {
  n = Math.round(n);
  if (n < 30) return UNI[n];
  if (n < 100) return DEC[n / 10 | 0] + (n % 10 ? ' y ' + UNI[n % 10] : '');
  if (n === 100) return 'cien';
  if (n < 1000) return CEN[n / 100 | 0] + (n % 100 ? ' ' + letras(n % 100) : '');
  if (n < 1e6) { const m = Math.floor(n / 1000), r = n % 1000; return (m === 1 ? 'mil' : apoc(letras(m)) + ' mil') + (r ? ' ' + letras(r) : ''); }
  const m = Math.floor(n / 1e6), r = n % 1e6;
  return (m === 1 ? 'un millón' : apoc(letras(m)) + ' millones') + (r ? ' ' + letras(r) : '');
}
const enPesos = n => (apoc(letras(n)) + (n >= 1e6 && n % 1e6 === 0 ? ' de' : '') + (Math.round(n) === 1 ? ' peso' : ' pesos')).toUpperCase();
const cant = s => { const n = aNum(s); return n == null ? '' : apoc(letras(n)); };
const pctLetras = s => { const n = aNum(s); if (n == null) return ''; const [a, b] = String(n).split('.'); return letras(+a) + (b ? ' coma ' + letras(+b) : ''); };
const ORD = ['', 'segundo', 'tercer', 'cuarto', 'quinto', 'sexto', 'séptimo', 'octavo'];

// ---------- Campos ----------
// [id, etiqueta, valor inicial, ancho completo, solo para]
const GRUPOS = [
  ['Cliente', [['cliente', 'Nombre o razón social', '', 1], ['nit', 'NIT', '', 0, 'empresa'], ['repLegal', 'Representante legal', '', 0, 'empresa'], ['cc', 'Cédula'], ['ccDe', 'Expedida en'], ['tDoc', 'Tipo de documento', 'Cédula de ciudadanía', 1], ['domicilio', 'Domicilio (ciudad y departamento)', '', 1], ['tel', 'Teléfono'], ['correo', 'Correo electrónico']]],
  ['Dónde se instala', [['dirInst', 'Dirección de instalación', '', 1], ['ciudadInst', 'Ciudad de instalación'], ['nSistemas', 'Cantidad de sistemas', '1'], ['dirNotif', 'Dirección para notificaciones (vacía = la de instalación)', '', 1], ['ciudadNotif', 'Ciudad para notificaciones (vacía = el domicilio)', '', 1]]],
  ['Oferta y equipos', [['numCot', 'Cotización No.'], ['fechaCot', 'Fecha de la cotización'], ['kwp', 'Potencia (kWp)'], ['gen', 'Generación promedio (kWh-mes)'], ['nPaneles', 'Paneles'], ['wPanel', 'Potencia del panel (W)'], ['marcaPanel', 'Marca de paneles', 'ZN-SHINE - GL o Trina Solar o JA Solar', 1], ['inversores', 'Inversores', '', 1], ['marcaInv', 'Marca del inversor', 'GoodWe'], ['marcaEstr', 'Marca de la estructura', 'STAK']]],
  ['Plazos (días calendario)', [['dDis', 'Diseño', '15'], ['dPro', 'Procura', '15'], ['dIns', 'Instalación', '15'], ['dPru', 'Pruebas y puesta en servicio', '8']]],
  ['Garantías (años)', [['garPan', 'Paneles, fabricación', '12'], ['garGen', 'Paneles, producción', '30'], ['garInv', 'Inversores', '10'], ['garMat', 'Materiales e instalación', '2'], ['garEst', 'Estructura', '10']]],
];
const SALVA = [['salvaRep', 'Representante legal', 'Marjorie Katherine Jiménez Guerra', 1], ['salvaCC', 'Cédula (número y ciudad)', '', 1], ['salvaDir', 'Dirección', 'Calle 96 # 46-99 Oficina 103', 1], ['salvaTel', 'Teléfono', '(605) 3114351788'], ['salvaCorreo', 'Correo', 'mkjimenez@salva-energy.com']];
const ETQ = {}; [...GRUPOS.flatMap(g => g[1]), ...SALVA].forEach(c => { ETQ[c[0]] = c[1].replace(/ \(vac.*/, ''); });
ETQ.numCon = 'Contrato No.'; ETQ.bateria = 'Descripción de las baterías'; ETQ.salvaCC = 'Cédula del representante de Salva'; ETQ.salvaTel = 'Teléfono de Salva'; ETQ.cc = 'Cédula del cliente'; ETQ.ccDe = 'Ciudad de expedición de la cédula';
const HITOS = ['a la firma del presente Contrato con la debida presentación de las pólizas', 'con la llegada de paneles', 'con la llegada de inversores', 'con la puesta en servicio'];

const nuevo = () => {
  const v = {}; for (const [, cs] of GRUPOS) for (const c of cs) v[c[0]] = c[2] || '';
  v.bateria = ''; v.numCon = '';
  return { v, reg: { auto: true, usado: false, id: null, deOferta: false }, tipo: 'natural', bat: false, iva: true, filas: [], total: null, pagos: [['35', HITOS[0]], ['25', HITOS[1]], ['20', HITOS[2]], ['20', HITOS[3]]].map(([pct, h]) => ({ pct, h })), ed: {}, del: {}, extra: {}, cert: null, ced: null, of: null, archivo: '' };
};
let E = nuevo(), S = {}, undo = [];
for (const c of SALVA) S[c[0]] = c[2] || '';
try { Object.assign(S, JSON.parse(localStorage.getItem('contratos-salva') || '{}')); } catch (e) {}
const val = k => (k in S ? S[k] : E.v[k] || '').trim();

const esCC = () => !val('tDoc') || /ciudadan/i.test(val('tDoc'));

// ---------- Cálculos ----------
function totales() {
  const s = { a: E.filas.reduce((t, f) => t + (f.a || 0), 0), c: E.filas.reduce((t, f) => t + (f.c || 0), 0) };
  return E.total && Math.abs(E.total.a - s.a) <= 5 && Math.abs(E.total.c - s.c) <= 5 ? E.total : s; // la oferta puede diferir $1 por redondeo
}
const precio = () => { const t = totales(); return E.iva ? t.c : t.a; };
const sumaPct = () => Math.round(E.pagos.reduce((t, p) => t + (aNum(p.pct) || 0), 0) * 100) / 100;
function montos() { // el último pago ajusta el redondeo para que la suma dé exacta
  const T = precio(), m = E.pagos.map(p => Math.round(T * (aNum(p.pct) || 0) / 100));
  if (m.length && sumaPct() === 100) m[m.length - 1] = T - m.slice(0, -1).reduce((a, b) => a + b, 0);
  return m;
}
// dato -> { t: texto, c: campo que lo alimenta }
function dato(k) {
  let m;
  if (m = k.match(/^p(\d+)\.(\w+)$/)) {
    const i = +m[1], p = E.pagos[i], x = montos()[i], f = 'pago' + i;
    return { ord: { t: i ? `Un ${ORD[i] || (i + 1) + '.º'} pago por el` : 'Un anticipo del' }, pl: { t: pctLetras(p.pct), c: f }, pct: { t: p.pct, c: f }, let: { t: x ? enPesos(x) : '', c: 'tabla' }, val: { t: x ? pesos(x) : '', c: 'tabla' }, h: { t: p.h, c: f } }[m[2]];
  }
  if (k.endsWith('#')) return { t: val(k.slice(0, -1)), c: k.slice(0, -1), d: 1 };
  if (/^d(Dis|Pro|Ins|Pru)$/.test(k)) return { t: cant(val(k)), c: k };
  if (m = k.match(/^(gar\w+)L$/)) return { t: cant(val(m[1])), c: m[1] };
  const P = totales();
  switch (k) {
    case 'CLIENTE': return { t: val('cliente').toUpperCase(), c: 'cliente', d: 1 };
    case 'razonSocial': return { t: E.tipo === 'empresa' ? ' (RAZÓN SOCIAL)' : '', o: 1 };
    case 'nSist': { const n = aNum(val('nSistemas')) || 1; return { t: n === 1 ? 'un Sistema' : apoc(letras(n)) + ' Sistemas', c: 'nSistemas' }; }
    case 'dirNotif': return { t: val(k) || val('dirInst'), c: val(k) ? k : 'dirInst' };
    case 'ciudadNotif': return { t: val(k) || val('domicilio'), c: val(k) ? k : 'domicilio' };
    case 'totalLetras': return { t: precio() ? enPesos(precio()) + ' MONEDA LEGAL COLOMBIANA' : '', c: 'tabla' };
    case 'total': return { t: precio() ? pesos(precio()) : '', c: 'tabla' };
    case 'iva': return { t: P.c - P.a > 0 ? pesos(P.c - P.a) : '', c: 'tabla' };
    case 'ivaIncl': return { t: E.iva ? ' IVA incluido' : '', o: 1 };
    case 'tDocCorto': return { t: esCC() ? 'CC' : val('tDoc'), o: 1 };
    case 'tDocLargo': return { t: esCC() ? 'Cédula' : val('tDoc'), o: 1 };
    case 'garMatU': return { t: aNum(val('garMat')) === 1 ? 'año' : 'años', c: 'garMat' };
    case 'pagoPrevio': { const n = E.pagos.length; return { t: n > 2 ? ORD[n - 2] + ' pago' : 'anticipo', c: 'pago' + Math.max(n - 2, 0) }; }
  }
  return { t: val(k), c: k, d: 1 }; // d: se puede escribir directo desde el contrato
}
const nombreCampo = c => !c ? 'dato' : c === 'tabla' ? 'Tabla de precios' : /^pago/.test(c) ? `Pago ${+c.slice(4) + 1}` : ETQ[c] || c;

// ---------- Bloques del contrato ----------
const partir = t => { const r = []; t.split('**').forEach((s, i) => s.split(/(\{\{[^}]+\}\})/).forEach(x => { if (x) r.push(x.startsWith('{{') ? { k: x.slice(2, -2), b: i % 2 } : { t: x, b: i % 2 }); })); return r; };
const BASE = PLANTILLA.map(b => b.t == null ? b : { ...b, r: partir(b.t) });
const pagoTxt = i => `{{p${i}.ord}} {{p${i}.pl}} por ciento ({{p${i}.pct}}%) del precio{{ivaIncl}}, equivalente a la suma de {{p${i}.let}} MONEDA LEGAL ($ {{p${i}.val}} M/L), {{p${i}.h}}.`;
function bloques() {
  const out = [], hay = { natural: E.tipo === 'natural', empresa: E.tipo === 'empresa', bateria: E.bat, iva: E.iva };
  const pon = b => {
    if (!E.del[b.id]) out.push(E.ed[b.id] ? { ...b, r: E.ed[b.id] } : b);
    for (const x of E.extra[b.id] || []) pon({ ...x, r: [] });
  };
  for (const b of BASE) {
    if (b.if && !hay[b.if]) continue;
    if (b.k === 'pagos') E.pagos.forEach((_, i) => pon({ id: 'pago' + i, k: 'vin', m: '•', r: partir(pagoTxt(i)) }));
    else pon(b);
  }
  return out;
}
const htmlRuns = r => r.map(x => {
  let h;
  if (x.k) { const d = dato(x.k); if (!d || (d.o && !d.t)) return ''; const s = d.t || `[${nombreCampo(d.c)}]`; h = `<span class="k${d.t ? '' : ' falta'}" data-k="${esc(x.k)}" data-s="${esc(s)}">${esc(s)}</span>`; }
  else h = esc(x.t);
  return x.b ? `<b>${h}</b>` : h;
}).join('') || '';
function tabla() {
  const t = totales(), f = v => '$ ' + pesos(v);
  return { cab: E.iva ? ['Descripción', 'Valor antes de IVA', 'Valor IVA incluido'] : ['Descripción', 'Valor'], filas: E.filas.map(x => E.iva ? [x.d, f(x.a), f(x.c)] : [x.d, f(x.a)]), tot: E.iva ? ['Total general', f(t.a), f(t.c)] : ['Total general', f(t.a)] };
}
function firmas(vacio) {
  const o = (k, e) => val(k) || (vacio ?? `[${e || ETQ[k]}]`), cc = `${esCC() ? 'C.C.' : val('tDoc')} No. ${o('cc')} de ${o('ccDe')}`, N = o('cliente').toUpperCase();
  return [E.tipo === 'empresa' ? [N, o('repLegal').toUpperCase(), cc, 'REPRESENTANTE LEGAL'] : [N, N, cc], ['SALVA ENERGY S.A.S.', val('salvaRep').toUpperCase(), 'C.C. No. ' + o('salvaCC'), 'REPRESENTANTE LEGAL']];
}
let activo = null; // párrafo que se está escribiendo: no se redibuja
function pintar() {
  const H = $('hoja'), viejos = new Map([...H.children].map(e => [e.dataset.id, e])), orden = [];
  for (const b of bloques()) {
    let e = viejos.get(b.id); viejos.delete(b.id);
    if (!e) { e = document.createElement('div'); e.dataset.id = b.id; }
    orden.push(e);
    if (b.k === 'tabla') { const t = tabla(); e.innerHTML = `<table data-c="tabla" title="Se edita en el formulario"><tr>${t.cab.map(x => `<th>${x}</th>`).join('')}</tr>${t.filas.map(f => `<tr>${f.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}<tr>${t.tot.map(x => `<th>${x}</th>`).join('')}</tr></table>`; continue; }
    if (b.k === 'firmas') { e.className = 'fir'; e.innerHTML = firmas().map(f => `<div><b>${esc(f[0])}</b><hr><b>${esc(f[1])}</b>\n${esc(f.slice(2).join('\n'))}</div>`).join(''); continue; }
    if (!e.firstChild) {
      e.className = 'b ' + b.k;
      e.innerHTML = `${b.m ? `<span class="m">${esc(b.m)}</span>` : ''}<div class="ed" contenteditable="true" spellcheck="false" role="textbox" aria-label="Párrafo del contrato"></div><span class="ac"><button data-a="mas">+ Párrafo debajo</button><button class="x" data-a="quitar">Quitar</button></span>`;
    }
    const ed = e.querySelector('.ed'), h = htmlRuns(b.r);
    if (ed !== activo && ed._h !== h) { ed.innerHTML = h; ed._h = h; }
  }
  viejos.forEach(e => e.remove());
  orden.forEach((e, i) => { if (H.children[i] !== e) H.insertBefore(e, H.children[i] || null); });
  avisos(); guardar();
}

// ---------- Edición sobre el contrato ----------
const foto = () => JSON.stringify([E.ed, E.del, E.extra]);
const marca = f => { if (undo.at(-1) !== f) undo.push(f); if (undo.length > 60) undo.shift(); $('bUndo').disabled = false; };
function leer(ed) {
  const r = [], sub = [];
  const add = x => { const u = r.at(-1); if (u && !u.k && !x.k && !!u.b === !!x.b) u.t += x.t; else r.push(x); };
  const neg = n => +getComputedStyle(n).fontWeight >= 600 ? 1 : 0;
  (function ir(n) {
    for (const c of n.childNodes) {
      if (c.nodeType === 3) { if (c.data) add({ t: c.data, b: neg(n) }); }
      else if (c.nodeName === 'BR') add({ t: '\n', b: 0 });
      else if (c.dataset?.k) {
        const t = c.textContent, d = dato(c.dataset.k); if (!t) continue;
        if (t === c.dataset.s) add({ k: c.dataset.k, b: neg(c) });
        else if (d?.d) { sub.push([d.c, t.replace(/\s+/g, ' ')]); c.dataset.s = t; c.classList.remove('falta'); add({ k: c.dataset.k, b: neg(c) }); }
        else { c.removeAttribute('data-k'); c.className = ''; add({ t, b: neg(c) }); }
      } else ir(c);
    }
  })(ed);
  const u = r.at(-1); if (u && u.t) { u.t = u.t.replace(/\n+$/, ''); if (!u.t) r.pop(); }
  return { r, sub };
}
const H = $('hoja');
let antes = '';
H.addEventListener('focusin', e => { const ed = e.target.closest('.ed'); if (ed) { activo = ed; antes = foto(); } });
H.addEventListener('focusout', e => { if (e.target === activo) { activo._h = null; activo = null; setTimeout(() => { if (!activo || true) pintar(); }, 0); } });
H.addEventListener('input', e => {
  const ed = e.target.closest('.ed'); if (!ed) return;
  const id = ed.closest('.b').dataset.id, { r, sub } = leer(ed), b = bloques().find(x => x.id === id);
  if (JSON.stringify(r.map(x => [x.k || x.t, !!x.b])) !== JSON.stringify((b?.r || []).map(x => [x.k || x.t, !!x.b]))) { marca(antes); E.ed[id] = r; }
  for (const [c, t] of sub) poner(c, t);
  pintar();
});
H.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.closest('.ed')) { e.preventDefault(); document.execCommand('insertLineBreak'); } });
H.addEventListener('paste', e => { if (!e.target.closest('.ed')) return; e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/\s*\n\s*/g, ' ')); });
H.addEventListener('drop', e => e.preventDefault());
H.addEventListener('mousedown', e => { if (e.target.closest('.ac')) e.preventDefault(); });
H.addEventListener('click', e => {
  const a = e.target.closest('[data-a]');
  if (a) {
    const el = a.closest('.b'), id = el.dataset.id; activo = null; marca(foto());
    if (a.dataset.a === 'quitar') { E.del[id] = 1; pintar(); $('m3').className = 'msg'; $('m3').textContent = 'Párrafo quitado. Usa "Deshacer cambio de texto" para recuperarlo.'; }
    else { const n = 'x' + Date.now().toString(36); (E.extra[id] ||= []).unshift({ id: n, k: el.classList.contains('datos') ? 'datos' : 'par' }); pintar(); H.querySelector(`[data-id="${n}"] .ed`).focus(); }
    return;
  }
  const f = e.target.closest('.falta');
  if (f) { const g = getSelection(), r = document.createRange(); r.selectNodeContents(f); g.removeAllRanges(); g.addRange(r); }
  if (e.target.closest('table')) ir('tabla');
});
$('bUndo').onclick = () => { const f = undo.pop(); if (f) { [E.ed, E.del, E.extra] = JSON.parse(f); activo = null; H.querySelectorAll('.ed').forEach(x => { x._h = null; }); pintar(); } $('bUndo').disabled = !undo.length; $('m3').textContent = ''; };

// ---------- Formulario ----------
const campo = ([k, l, , w]) => `<label class="f${w ? ' w2' : ''}" data-f="${k}">${esc(l)}<input class="t" id="c-${k}" data-k="${k}" autocomplete="off"></label>`;
$('campos').innerHTML = GRUPOS.map(([g, cs], i) => `<fieldset><legend>${g}</legend>${i ? '' : '<div class="ops"><label><input type="radio" name="tipo" value="natural"> Persona natural</label><label><input type="radio" name="tipo" value="empresa"> Empresa</label></div>'}<div class="grid">${cs.map(campo).join('')}</div></fieldset>${i === 2 ? '<fieldset><legend>Baterías</legend><div class="ops"><label><input type="checkbox" id="bat"> El contrato incluye baterías</label></div><div class="grid" id="batD">' + campo(['bateria', 'Cantidad, marca y capacidad', '', 1]) + '</div></fieldset><fieldset id="fs-tabla"><legend>Precio</legend><div class="ops"><label><input type="checkbox" id="iva"> Con IVA</label></div><div id="filas"></div><button class="btn sec" id="masF" type="button">Agregar ítem</button><div id="tots"></div></fieldset><fieldset><legend>Forma de pago</legend><div id="pagos"></div><button class="btn sec" id="masP" type="button">Agregar pago</button><p class="msg" id="mp"></p></fieldset>' : ''}`).join('')
  + `<fieldset><legend>Salva Energy</legend><p class="hint">Salen por defecto en todos los contratos.</p><div class="grid">${SALVA.map(campo).join('')}</div><button class="btn sec" id="salvaT" type="button" style="margin-top:12px">Guardar para todo el equipo</button><p class="msg" id="salvaM" role="status"></p></fieldset>`;
function poner(k, t) { if (k in S) { S[k] = t; try { localStorage.setItem('contratos-salva', JSON.stringify(S)); } catch (e) {} } else E.v[k] = t; const i = $('c-' + k); if (i && i !== document.activeElement) i.value = t; }
function listas() {
  $('filas').innerHTML = `<div class="fila v cab"><span>Descripción</span><span>${E.iva ? 'Antes de IVA' : 'Valor'}</span><span>${E.iva ? 'Con IVA' : ''}</span><span></span></div>` + E.filas.map((f, i) => `<div class="fila v"><input class="t" id="fd${i}" data-i="${i}" data-q="d" aria-label="Descripción" value="${esc(f.d)}"><input class="t n" id="fa${i}" data-i="${i}" data-q="a" inputmode="numeric" aria-label="Valor antes de IVA" value="${pesos(f.a)}"><input class="t n" id="fc${i}" data-i="${i}" data-q="c" inputmode="numeric" aria-label="Valor con IVA" value="${pesos(f.c)}" ${E.iva ? '' : 'disabled'}><button class="quita" type="button" data-i="${i}" aria-label="Quitar ítem">×</button></div>`).join('');
  $('pagos').innerHTML = E.pagos.map((p, i) => `<div class="fila p"><input class="t n" id="c-pago${i}" data-i="${i}" data-q="pct" inputmode="decimal" aria-label="Porcentaje" value="${esc(p.pct)}"><input class="t" id="ph${i}" data-i="${i}" data-q="h" aria-label="Cuándo se paga" value="${esc(p.h)}"><button class="quita" type="button" data-i="${i}" aria-label="Quitar pago">×</button></div>`).join('');
}
function resumen() {
  const t = totales(), r = (a, b) => `<div class="tot"><span>${a}</span><span>$ ${pesos(b)}</span></div>`;
  $('tots').innerHTML = E.iva ? r('Total antes de IVA', t.a) + r('IVA', t.c - t.a) + r('Total con IVA', t.c) : r('Total', t.a);
  $('mp').className = 'msg' + (sumaPct() === 100 ? ' ok' : ' err'); $('mp').textContent = sumaPct() === 100 ? 'Suman 100%: ' + montos().map(x => '$ ' + pesos(x)).join(' · ') : `Los porcentajes suman ${String(sumaPct()).replace('.', ',')}%, deben sumar 100%.`;
}
function form() {
  $('c-numCon').value = E.v.numCon; document.querySelectorAll('#campos [data-k]').forEach(i => { i.value = i.dataset.k in S ? S[i.dataset.k] : E.v[i.dataset.k] || ''; });
  opciones(); listas(); resumen();
}
function opciones() {
  document.querySelectorAll('[name=tipo]').forEach(r => { r.checked = r.value === E.tipo; });
  $('bat').checked = E.bat; $('batD').hidden = !E.bat; $('iva').checked = E.iva;
  document.querySelector('[data-f=nit]').hidden = document.querySelector('[data-f=repLegal]').hidden = E.tipo !== 'empresa';
  document.querySelector('[data-f=cc]').firstChild.data = E.tipo === 'empresa' ? 'Cédula del representante' : 'Cédula';
}
$('campos').addEventListener('input', e => {
  const i = e.target, d = i.dataset;
  if (d.k) poner(d.k, i.value);
  else if (d.q === 'pct' || d.q === 'h') E.pagos[d.i][d.q] = i.value.trim();
  else if (d.q) { E.filas[d.i][d.q] = d.q === 'd' ? i.value : aNum(i.value) || 0; if (d.q !== 'd') E.total = null; }
  else return;
  resumen(); pintar();
});
$('campos').addEventListener('change', e => {
  const i = e.target;
  if (i.name === 'tipo') E.tipo = i.value; else if (i.id === 'bat') E.bat = i.checked; else if (i.id === 'iva') { E.iva = i.checked; listas(); }
  else { if (i.dataset.q === 'a' || i.dataset.q === 'c') i.value = pesos(aNum(i.value)); return; }
  opciones(); resumen(); pintar();
});
// al quitar o agregar pagos, los textos editados a mano de esos párrafos se sueltan para no quedar cruzados
const soltarPagos = () => { for (const k of Object.keys(E.ed)) if (/^pago\d/.test(k)) delete E.ed[k]; for (const k of Object.keys(E.del)) if (/^pago\d/.test(k)) delete E.del[k]; };
$('campos').addEventListener('click', e => {
  const q = e.target.closest('.quita');
  if (q) { if (q.closest('#pagos')) { if (E.pagos.length < 2) return; E.pagos.splice(q.dataset.i, 1); soltarPagos(); } else { E.filas.splice(q.dataset.i, 1); E.total = null; } }
  else if (e.target.id === 'masF') { E.filas.push({ d: '', a: 0, c: 0 }); E.total = null; }
  else if (e.target.id === 'masP') { if (E.pagos.length > 7) return; E.pagos.push({ pct: '0', h: '' }); soltarPagos(); }
  else return;
  listas(); resumen(); pintar();
});
function ir(c) { const i = c === 'tabla' ? $('fa0') || $('masF') : $('c-' + c); if (i) { i.scrollIntoView({ block: 'center' }); i.focus(); } }

// ---------- Avisos ----------
const DIAS = { dDis: '15', dPro: '15', dIns: '15', dPru: '8' }; // tiempos de entrega estándar
function faltantes() {
  const f = new Set();
  for (const b of bloques()) for (const x of b.r || []) if (x.k) { const d = dato(x.k); if (d && !d.t && !d.o) f.add(d.c); }
  return [...f];
}
function avisos() {
  const A = [], o = E.of, t = totales();
  if (o) {
    if (o.leidoMal.length) A.push('No encontré en la oferta: ' + o.leidoMal.join(', ') + '. Complétalo a mano.');
    const otros = Object.keys(DIAS).filter(k => o.dias?.[k] && o.dias[k] !== DIAS[k] && val(k) === o.dias[k]);
    if (otros.length) A.push('Plazos distintos a los estándar (15, 15, 15 y 8 días), tomados de la oferta: ' + otros.map(k => `${ETQ[k].toLowerCase()} ${o.dias[k]}`).join(', ') + `. <button data-ir="${otros[0]}">Revisar</button>`);
    if (o.garMat && o.garMat !== val('garMat')) A.push(`Garantía de materiales e instalación: la oferta dice ${o.garMat} ${o.garMat === '1' ? 'año' : 'años'} y el contrato ${val('garMat') || '—'}. <button data-ir="garMat">Revisar</button>`);
    if (o.upme && !E.del[(BASE.find(b => /ante la UPME:/.test(b.t || '')) || {}).id]) A.push(`La oferta cobra el trámite UPME aparte ($ ${pesos(o.upme)}), pero el contrato lo incluye en el alcance sin sumarlo al precio. Si no va, quita ese párrafo del punto 7.`);
    if (o.total && (Math.abs(o.total.a - t.a) > 5 || Math.abs(o.total.c - t.c) > 5)) A.push(`El total ya no coincide con el de la oferta ($ ${pesos(o.total.c)}).`);
  }
  if (sumaPct() !== 100) A.push('Los pagos no suman 100%.');
  $('avisos').innerHTML = A.map(x => `<li>${x}</li>`).join(''); $('avisos').hidden = !A.length;
}
$('avisos').addEventListener('click', e => { if (e.target.dataset.ir) ir(e.target.dataset.ir); });

// ---------- Carga de la oferta ----------
async function cargar(f) {
  const m = $('m1'); m.className = 'msg'; m.textContent = 'Leyendo ' + f.name + '…';
  try {
    if (!/\.(pdf|docx)$/i.test(f.name)) throw new Error('debe ser PDF o Word .docx');
    const ce = await leerCertificado(f).catch(() => null);
    if (ce) { m.textContent = ''; return ponerCert(ce, f.name); }
    const o = await leerOferta(f), previo = E.of ? null : E.cert, cedula = E.of ? null : E.ced; // un certificado subido antes que la oferta se conserva
    if (!o.filas?.length && !o.numCot && !o.kwp) throw new Error('no parece una oferta de Salva Energy');
    E = nuevo(); undo = []; $('bUndo').disabled = true; activo = null; H.replaceChildren(); $('m3').textContent = '';
    for (const k of Object.keys(E.v)) if (o[k]) E.v[k] = o[k];
    if (o.lugar) E.v.dirInst = o.lugar;
    if (/\b(S\.?\s?A\.?\s?S|S\.?\s?A|LTDA|E\.?S\.?P|S\.? ?en ?C|FUNDACI[OÓ]N|CONJUNTO|EDIFICIO|HOTEL|COLEGIO)\b\.?/i.test(o.cliente || '')) E.tipo = 'empresa';
    if (o.filas) { E.filas = o.filas; E.total = o.total; E.iva = o.conIVA; }
    E.bat = o.conBat; 
    if (o.pagos.length) E.pagos = o.pagos.map((p, i) => ({ pct: p.pct, h: o.pagos.length === 4 ? HITOS[i] : i ? p.h.charAt(0).toLowerCase() + p.h.slice(1) : HITOS[0] }));
    const req = { cliente: 'el cliente', numCot: 'el número de cotización', fechaCot: 'la fecha', kwp: 'la potencia', nPaneles: 'los paneles', inversores: 'los inversores', gen: 'la generación' };
    const mal = Object.keys(req).filter(k => !o[k]).map(k => req[k]); if (!o.filas?.length) mal.push('la tabla de precios'); if (!o.pagos.length) mal.push('la forma de pago');
    E.of = { leidoMal: mal, garMat: o.garMatOferta, upme: o.upme, total: o.total, dias: Object.fromEntries(Object.keys(DIAS).map(k => [k, o[k]])) }; E.archivo = f.name;
    if (SE.es(E.v.numCot)) { E.v.numCon = E.v.numCot.toUpperCase(); E.reg = { auto: false, usado: false, id: null, deOferta: true }; }
    $('dropT').textContent = f.name; $('dropCT').textContent = 'Certificado de Cámara de Comercio'; $('mc').innerHTML = '';
    if (previo) aplicarCert(previo, previo.rep);
    if (cedula) { E.ced = cedula; aplicarCed(); } else { $('dropIT').textContent = 'Arrastra aquí la cédula'; $('mi').innerHTML = ''; }
    form(); pintar(); numerar();
    m.className = 'msg ok'; m.textContent = `Oferta leída. Faltan ${faltantes().length} datos que no vienen en ella: ` + faltantes().map(nombreCampo).join(', ').toLowerCase() + '.';
  } catch (err) { m.className = 'msg err'; m.textContent = 'No pude leer ese archivo: ' + (err.message || err) + '.'; }
}
// ---------- Certificado de Cámara de Comercio ----------
let cambios = [];
function aplicarCert(c, i = 0) {
  const r = c.reps[i], pon = (k, t) => { if (!t) return; const a = E.v[k].trim(); if (a && plano(a) !== plano(t)) cambios.push([k, a]); E.v[k] = t; };
  cambios = []; c.rep = i; E.cert = c; E.tipo = 'empresa';
  pon('cliente', c.cliente); pon('nit', c.nit); pon('domicilio', c.domicilio); pon('dirNotif', c.dirNotif); pon('ciudadNotif', c.ciudadNotif); pon('tel', c.tel); pon('correo', c.correo);
  if (r) { if (E.v.cc.replace(/\D/g, '') !== r.cc.replace(/\D/g, '')) E.v.ccDe = ''; pon('repLegal', r.nombre); pon('cc', r.cc); if (!r.ext) E.v.tDoc = 'Cédula de ciudadanía'; } // otra cédula: la ciudad de expedición anterior ya no sirve
  verCert();
}
function verCert() {
  const c = E.cert, m = $('mc'); if (!c) { m.innerHTML = ''; return; }
  $('dropCT').textContent = c.archivo; const r = c.reps[c.rep], P = [], no = [];
  for (const [k, t] of [['nit', c.nit], ['domicilio', c.domicilio], ['dirNotif', c.dirNotif], ['tel', c.tel], ['correo', c.correo]]) if (!t) no.push(ETQ[k].toLowerCase());
  if (!r) no.push('el representante legal y su cédula');
  if (no.length) P.push('No encontré en el certificado: ' + esc(no.join(', ')) + '. Complétalo a mano.');
  if (cambios.length) P.push('Reemplacé lo que había: ' + cambios.map(([k, a]) => `${esc(ETQ[k].toLowerCase())} (antes «${esc(a)}»)`).join(', ') + '.');
  if (r) P.push((r.volteado ? `El certificado trae primero los apellidos; lo puse como <b>${esc(r.nombre)}</b>. Revisa que esté bien.` : r.dudoso ? `Revisa el orden del nombre <b>${esc(r.nombre)}</b>: este certificado suele traer primero los apellidos.` : `Firma <b>${esc(r.nombre)}</b> (${esc(r.cargo.toLowerCase())}).`) + (r.ext ? ' Se identifica con un documento distinto a la cédula de ciudadanía; ajusta el texto del contrato.' : ''));
  if (r?.supl) P.push('Está firmando el suplente: revisa en el certificado cuándo puede actuar.');
  if (c.limite) P.push('El certificado menciona autorización de la asamblea, la junta o los socios. Revisa si el representante la necesita para firmar este contrato.');
  if (c.liquidacion) P.push('Ojo: el certificado indica que la empresa está disuelta o en liquidación.');
  if (c.edad > 30) P.push(`El certificado es del ${c.expedido}, hace ${c.edad} días. Conviene pedir uno reciente.`);
  const B = c.reps.map((x, i) => i === c.rep ? '' : `<button type="button" data-rep="${i}">Que firme ${esc(x.nombre)} (${esc(x.cargo.toLowerCase())})</button>`).filter(Boolean);
  if (c.direccion && plano(val('dirInst')) !== plano(c.direccion)) B.push(`<button type="button" data-inst>Instalar en ${esc(c.direccion)}, ${esc(c.ciudad)}</button>`);
  m.innerHTML = '<p class="msg ok" style="margin:0">Datos de la empresa llenados.</p><ul>' + P.map(x => `<li>${x}</li>`).join('') + '</ul>' + B.map(b => `<div>${b}</div>`).join('');
}
function ponerCert(c, nombre, i = 0) { c.archivo = nombre; activo = null; aplicarCert(c, i); form(); pintar(); const f = faltantes().filter(k => E.of || ['cliente', 'nit', 'repLegal', 'cc', 'ccDe', 'domicilio', 'tel', 'correo', 'dirInst', 'ciudadInst'].includes(k)); $('mc').insertAdjacentHTML('beforeend', f.length ? `<p>Falta por llenar: ${f.map(k => `<button type="button" data-ir="${k}">${esc(nombreCampo(k))}</button>`).join(', ')}.</p>` : ''); }
async function cargarCert(f) {
  const m = $('mc'); m.textContent = 'Leyendo ' + f.name + '…';
  try { const c = await leerCertificado(f); if (!c) throw new Error('no parece un certificado de existencia y representación legal en PDF'); ponerCert(c, f.name); }
  catch (e) { m.innerHTML = `<p class="msg err" style="margin:0">No pude leer ese archivo: ${esc(e.message || e)}.</p>`; }
}
$('mc').addEventListener('click', e => {
  const d = e.target.dataset, c = E.cert; if (d.ir) return ir(d.ir); if (!c) return;
  if (d.rep) ponerCert(c, c.archivo, +d.rep);
  else if ('inst' in d) { E.v.dirInst = c.direccion; E.v.ciudadInst = c.ciudad; form(); pintar(); verCert(); }
});
$('fc').addEventListener('change', e => { if (e.target.files[0]) cargarCert(e.target.files[0]); e.target.value = ''; });
const dc = $('dropC');
dc.addEventListener('dragover', e => { e.preventDefault(); dc.classList.add('over'); });
dc.addEventListener('dragleave', () => dc.classList.remove('over'));
dc.addEventListener('drop', e => { e.preventDefault(); dc.classList.remove('over'); if (e.dataTransfer.files[0]) cargarCert(e.dataTransfer.files[0]); });
// ---------- Cédula o documento de identidad ----------
const TDOC = { CC: 'Cédula de ciudadanía', 'C.E.': 'Cédula de extranjería' };
const mismas = (a, b) => { const A = plano(a).split(/\s+/), B = new Set(plano(b).split(/\s+/)); return A.filter(x => B.has(x)).length >= 2; };
function aplicarCed() {
  const c = E.ced, emp = E.tipo === 'empresa', k = emp ? 'repLegal' : 'cliente', P = [], dig = s => String(s).replace(/\W/g, '').toUpperCase();
  const antesN = E.v[k].trim(), antesC = E.v.cc.trim();
  if (antesC && c.numero && dig(antesC) !== dig(c.numero)) P.push(`Ojo: antes decía ${esc(antesC)} y en el documento leí ${esc(c.numero)}.${emp && E.cert ? ' No coincide con el certificado de Cámara de Comercio.' : ''}`);
  if (antesN && c.nombre && plano(antesN) !== plano(c.nombre)) P.push(mismas(antesN, c.nombre) ? `El nombre quedó como «${esc(c.nombre)}» (antes «${esc(antesN)}»).` : `Ojo: el documento es de «${esc(c.nombre)}» y antes decía «${esc(antesN)}».`);
  if (c.nombre && !(c.incompleto && antesN)) E.v[k] = c.nombre;
  if (c.numero) { if (dig(antesC) !== dig(c.numero)) E.v.ccDe = ''; E.v.cc = c.numero; }
  if (c.lugar) E.v.ccDe = c.lugar;
  if (c.numero) E.v.tDoc = TDOC[c.tipo] || c.tipo;
  P.unshift(c.numero ? (c.seguro ? 'El número está confirmado con el código del documento.' : '<b>Revisa el número dígito por dígito</b>: lo leí de la imagen y puede fallar.') : '<b>No pude leer el número.</b> Escríbelo a mano o sube una foto más nítida.');
  if (!c.nombre || c.incompleto) P.push('El nombre no se leyó completo. Revísalo.'); else if (c.nombreDe !== 'barras') P.push('Revisa que el nombre esté bien escrito, incluidas las tildes.');
  if (c.tipo === 'CC' && !c.lugar && !E.v.ccDe) P.push('Falta la ciudad de expedición: en la cédula amarilla sale al respaldo. Sube también ese lado, o escríbela.');
  if (c.vence && new Date(c.vence) < new Date()) P.push('El documento está vencido desde el ' + new Date(c.vence).toLocaleDateString('es-CO') + '.');
  const B = (c.otros || []).slice(0, 3).map(n => `<div><button type="button" data-num="${esc(n)}">Usar mejor el número ${esc(n)}</button></div>`).join('');
  $('dropIT').textContent = c.archivo; $('mi').innerHTML = `<p class="msg ok" style="margin:0">${esc(TDOC[c.tipo] || c.tipo)}${c.pais && c.pais !== 'COL' ? ' · ' + esc(PAIS3[c.pais] || c.pais) : ''}: ${esc([c.nombre, c.numero, c.lugar && 'expedida en ' + c.lugar].filter(Boolean).join(', '))}</p><ul>${P.map(x => `<li>${x}</li>`).join('')}</ul>${B}`;
}
let leyendo = false;
async function cargarCed(fs) {
  const m = $('mi'), F = [...fs].slice(0, 4); if (!F.length || leyendo) return; leyendo = true; m.textContent = 'Abriendo…';
  try {
    if (F.some(f => !/\.(pdf|jpe?g|png|webp|heic|heif|bmp)$/i.test(f.name) && !/^image\//.test(f.type))) throw new Error('debe ser una foto (JPG, PNG) o un PDF');
    const c = await leerCedula(F, t => { m.textContent = t + ' Puede tardar unos segundos.'; }); if (!c) throw new Error('no encontré los datos. Usa una foto derecha, sin brillo y que llene el cuadro');
    // el segundo lado subido aparte se suma al primero
    const p = E.ced, n = s => String(s || '').replace(/\W/g, ''); let r = c;
    if (p && (!c.numero || n(c.numero) === n(p.numero) || !p.numero)) { const a = c.seguro && !p.seguro ? c : p, b = a === c ? p : c; r = { ...a, nombre: a.nombre && !a.incompleto ? a.nombre : b.nombre || a.nombre, numero: a.numero || b.numero, lugar: c.lugar || p.lugar, otros: a.otros }; if (!a.numero) { r.tipo = b.tipo; r.seguro = b.seguro; } if (!a.nombre || a.incompleto && b.nombre) { r.incompleto = b.incompleto; r.nombreDe = b.nombreDe; } }
    r.archivo = F.map(f => f.name).join(', '); activo = null; E.ced = r; aplicarCed(); form(); pintar();
  } catch (e) { m.innerHTML = `<p class="msg err" style="margin:0">No pude leer la cédula: ${esc(e.message || e)}.</p>`; }
  leyendo = false;
}
$('mi').addEventListener('click', e => { const n = e.target.dataset.num, c = E.ced; if (!n || !c) return; c.otros = [c.numero, ...c.otros.filter(x => x !== n)]; c.numero = n; c.seguro = false; E.v.cc = ''; aplicarCed(); form(); pintar(); });
$('fi').addEventListener('change', e => { cargarCed([...e.target.files]); e.target.value = ''; });
const di = $('dropI');
di.addEventListener('dragover', e => { e.preventDefault(); di.classList.add('over'); });
di.addEventListener('dragleave', () => di.classList.remove('over'));
di.addEventListener('drop', e => { e.preventDefault(); di.classList.remove('over'); cargarCed([...e.dataTransfer.files]); });
$('fx').addEventListener('change', e => { if (e.target.files[0]) cargar(e.target.files[0]); e.target.value = ''; });
const dr = $('drop');
dr.addEventListener('dragover', e => { e.preventDefault(); dr.classList.add('over'); });
dr.addEventListener('dragleave', () => dr.classList.remove('over'));
dr.addEventListener('drop', e => { e.preventDefault(); dr.classList.remove('over'); if (e.dataTransfer.files[0]) cargar(e.dataTransfer.files[0]); });

// ---------- Datos de Salva compartidos ----------
let salvaDe = '';
async function traerSalva() { // una vez por cuenta; lo guardado para el equipo manda sobre lo de este navegador
  if (!SE.cuenta() || salvaDe === SE.cuenta()) return; salvaDe = SE.cuenta();
  try {
    const d = await SE.leerSalva(); if (!d) return;
    for (const [k] of SALVA) if (typeof d[k] === 'string' && d[k].trim() && document.activeElement !== $('c-' + k)) poner(k, d[k]);
    pintar(); $('salvaM').className = 'msg ok'; $('salvaM').textContent = 'Datos guardados para todo el equipo.';
  } catch (e) { salvaDe = ''; }
}
$('salvaT').onclick = async e => {
  const b = e.currentTarget, m = $('salvaM'), falta = SALVA.filter(([k]) => !val(k)); m.className = 'msg err';
  if (falta.length) { m.textContent = 'Primero llena: ' + falta.map(c => c[1].toLowerCase()).join(', ') + '.'; return; }
  b.disabled = true; m.className = 'msg'; m.textContent = 'Guardando…';
  try { await SE.guardarSalva(Object.fromEntries(SALVA.map(([k]) => [k, val(k)]))); salvaDe = SE.cuenta(); m.className = 'msg ok'; m.textContent = 'Guardado. Ya salen por defecto a todo el equipo.'; }
  catch (err) { m.className = 'msg err'; m.textContent = 'No se pudo guardar: ' + SE.motivo(err) + '.'; }
  b.disabled = false;
};

// ---------- Consecutivo ----------
const mn = (t, c = '') => { $('mn').className = 'msg ' + c; $('mn').innerHTML = t; };
const conCuenta = () => SE.cuenta() ? ` Cuenta: ${esc(SE.cuenta())}. <button type="button" id="otraC">Cambiar</button>` : '';
let turno = 0;
async function numerar() { // muestra el número que sigue; queda apartado al descargar
  const R = E.reg, t = ++turno;
  if (R.id || R.deOferta || !R.auto || R.usado) SE.proximo().then(traerSalva); // deja lista la cuenta
  if (R.id) return mn('Guardado en SharePoint.', 'ok');
  if (R.deOferta) return mn('Es el mismo número de la cotización.');
  if (!R.auto || R.usado) return mn(R.usado ? 'Falta guardarlo en SharePoint: se intenta de nuevo al descargar.' : '');
  if (!E.v.numCon) { poner('numCon', SE.armar(1)); pintar(); }
  const p = await SE.proximo(); traerSalva(); if (t !== turno || E.reg !== R || !R.auto || R.id || R.usado) return;
  poner('numCon', p.num); pintar();
  mn(p.compartido ? 'Automático. Queda apartado al descargar.' + conCuenta() : p.error?.code === 'sin-cuenta' ? 'Automático. <button type="button" id="otraC">Entra con tu cuenta de Salva</button> para confirmar el número y guardar en SharePoint.' : 'Automático.' + (/falta conectar/.test(p.error?.message) ? ' Falta conectar SharePoint: por ahora se cuenta solo en este navegador.' : ' Al descargar se conecta con SharePoint y se confirma.'));
}
$('num').addEventListener('input', e => { const R = E.reg; R.auto = R.deOferta = false; poner('numCon', e.target.value.trim()); mn(''); pintar(); });
$('num').addEventListener('change', e => { if (!e.target.value.trim()) { E.reg = nuevo().reg; numerar(); } });
$('nuevoC').onclick = () => {
  if ((E.v.cliente || E.filas.length) && !confirm('¿Empezar un contrato nuevo? Se borra lo que hay en pantalla.')) return;
  E = nuevo(); undo = []; $('bUndo').disabled = true; activo = null; H.replaceChildren(); $('m1').textContent = $('m3').textContent = ''; $('dropT').textContent = 'Suelta aquí la oferta o haz clic para elegirla'; $('dropCT').textContent = 'Certificado de Cámara de Comercio'; $('dropIT').textContent = 'Arrastra aquí la cédula'; $('mc').innerHTML = $('mi').innerHTML = ''; form(); pintar(); numerar();
};
$('mn').addEventListener('click', async e => {
  if (e.target.id !== 'otraC') return;
  try { await SE.cambiarCuenta(); if (E.reg.auto && !E.reg.id) E.reg.usado = false; numerar(); } catch (err) { mn('No se pudo entrar: ' + esc(SE.motivo(err)) + '. <button type="button" id="otraC">Intentar de nuevo</button>', 'err'); }
});
const datosSP = () => ({ Estado: 'Contrato', Cliente: val('cliente'), Documento: E.tipo === 'empresa' ? val('nit') : val('cc'), Cotizacion: val('numCot'), Fecha: new Date().toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' }), kWp: aNum(val('kwp')), ValorTotal: precio() || null, Ciudad: val('ciudadInst'), Telefono: val('tel'), Correo: val('correo') });

// ---------- Buscador ----------
const plano = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
let guardados = null, pedido = 0;
function pintarBusca() {
  if (!guardados) return;
  const q = plano($('busQ').value).split(/\s+/).filter(Boolean), est = document.querySelector('[name=busE]:checked').value;
  const R = guardados.filter(f => (!est || (est === 'Contrato' ? f.Estado !== 'Cotización' : f.Estado === est)) && q.every(p => f._t.includes(p) || (/^[\d.,-]+$/.test(p) && f._n.includes(p.replace(/\D/g, '') || p))));
  const ver = R.slice(0, 100), n = R.length;
  $('busM').className = 'msg'; $('busM').textContent = !guardados.length ? 'Todavía no hay contratos guardados.' : !n ? 'No encontré ninguno con esos datos.' : (n === 1 ? '1 resultado' : n + ' resultados') + (n > 100 ? '. Se muestran los 100 más recientes; escribe algo más para afinar.' : '');
  $('busR').innerHTML = ver.map(f => {
    const u = /^https:\/\/salvaenergy(-my)?\.sharepoint\.com\//.test(f.Enlace || '') ? f.Enlace + (/\.docx$/i.test(f.Enlace) ? '?web=1' : '') : '';
    const d = [f.Title, f.Estado, f.Fecha, f.Documento, f.Ciudad, f.kWp ? String(f.kWp).replace('.', ',') + ' kWp' : '', f.ValorTotal ? '$\u00a0' + pesos(f.ValorTotal) : '', f.GeneradoPor ? 'por ' + f.GeneradoPor : ''].filter(Boolean);
    return `<li><b>${esc(f.Cliente || 'Sin nombre')}</b><p>${d.map(esc).join(' · ')}</p>${u ? `<a href="${esc(u)}" target="_blank" rel="noopener">Abrir</a>` : ''}</li>`;
  }).join('');
}
async function cargarBusca(ventana) {
  const t = ++pedido, m = $('busM'); m.className = 'msg'; if (!guardados) m.textContent = 'Buscando en SharePoint…';
  try {
    const r = await SE.todos(ventana); if (t !== pedido) return;
    // primero los del consecutivo SE, después los anteriores del más nuevo al más viejo
    const orden = f => (SE.es(f.Title) ? 'b' + String(SE.nDe(f.Title)).padStart(9, '0') : 'a' + String(f.Fecha || '').split('/').reverse().join(''));
    r.sort((a, b) => orden(b).localeCompare(orden(a)));
    guardados = r.map(f => { const _t = plano([f.Title, f.Estado, f.Cliente, f.Documento, f.Cotizacion, f.Fecha, f.Ciudad, f.Telefono, f.Correo, f.GeneradoPor].join(' ')); return { ...f, _t, _n: [f.Title, f.Documento, f.Telefono].map(x => String(x ?? '').replace(/\D/g, '')).join(' ') }; });
    pintarBusca();
  } catch (e) {
    if (t !== pedido) return; guardados = null; $('busR').innerHTML = ''; const sin = e.code === 'sin-cuenta';
    m.className = 'msg' + (sin ? '' : ' err'); m.innerHTML = sin ? 'Los contratos son privados. <button type="button" data-entrar>Entra con tu cuenta de Salva</button> para buscarlos.' : `No se pudo buscar: ${esc(SE.motivo(e))}. <button type="button" data-entrar>Entrar con otra cuenta</button>`;
  }
}
$('bBuscar').onclick = () => { $('busca').showModal(); $('busQ').focus(); cargarBusca(false); };
$('busX').onclick = () => $('busca').close();
$('busca').addEventListener('click', async e => {
  if (e.target === $('busca')) return $('busca').close();
  if (!e.target.closest('[data-entrar]')) return;
  try { await SE.cambiarCuenta(); await cargarBusca(false); numerar(); } catch (err) { $('busM').className = 'msg err'; $('busM').innerHTML = `No se pudo entrar: ${esc(SE.motivo(err))}. <button type="button" data-entrar>Intentar de nuevo</button>`; }
});
$('busQ').addEventListener('input', pintarBusca);
document.querySelectorAll('[name=busE]').forEach(r => r.addEventListener('change', pintarBusca));

// ---------- Descargas ----------
let descargas = null;
if (window.claude?.use) claude.use('downloads').then(d => { descargas = d; }).catch(() => {});
async function bajar(nombre, blob) {
  if (descargas) return descargas.save({ filename: nombre, data: blob });
  if (window.claude?.use && window.self !== window.top) throw new Error('esta vista no permite descargar; abre la página en un navegador de computador');
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
const LINEA = '____________';
const salida = () => bloques().map(b => ({ ...b, runs: (b.r || []).map(x => { if (!x.k) return x; const d = dato(x.k); return { t: d.t || (d.o ? '' : LINEA), b: x.b, h: !d.o }; }).filter(x => x.t) }));
async function descargar(btn, ext, fn) {
  const m = $('m3'); btn.disabled = true; m.className = 'msg'; m.textContent = 'Armando el contrato…';
  try {
    const R = E.reg; let falla = null; turno++;
    m.textContent = 'Apartando el número en SharePoint…';
    try { const r = await SE.registrar({ ...R, num: val('numCon') }, datosSP()); R.id = r.id; poner('numCon', r.num); pintar(); }
    catch (e) { if (e.code === 'repetido') throw e; falla = e; SE.usarLocal(val('numCon')); }
    R.usado = true; m.textContent = 'Armando el contrato…';
    const nom = ('Contrato ' + val('numCon') + ' ' + (val('cliente') || 'sin nombre')).replace(/[^\p{L}\p{N} ._-]/gu, '').trim() + ext;
    const blob = await fn(salida(), tabla(), firmas(LINEA), $('resaltar').checked);
    await bajar(nom, blob);
    if (!falla) try { await SE.adjuntar(R.id, nom, blob); } catch (e) { falla = e; }
    guardar();
    if (falla) mn(`${R.id ? 'El número quedó guardado, pero el archivo no' : 'No se guardó en SharePoint, y el número podría repetirse en otro computador'}: ${esc(SE.motivo(falla))}. Descárgalo otra vez para reintentar.` + conCuenta(), 'err');
    else mn('Guardado en SharePoint: lista Contratos y carpeta Contratos generados.', 'ok');
    const f = faltantes(); m.className = 'msg ' + (f.length ? 'err' : 'ok');
    m.innerHTML = f.length ? 'Descargado, pero con líneas en blanco por llenar: <span id="faltan">' + f.map(c => `<button data-ir="${c}">${esc(nombreCampo(c))}</button>`).join(', ') + '</span>.' : 'Contrato descargado.';
  } catch (e) { const no = /declin|cancel|denied/i.test((e.code || '') + e.message); m.className = 'msg err'; m.textContent = no ? 'Descarga cancelada.' : 'No se pudo descargar: ' + (e.message || e) + '.'; }
  btn.disabled = false;
}
$('m3').addEventListener('click', e => { if (e.target.dataset.ir) ir(e.target.dataset.ir); });
$('bWord').onclick = e => descargar(e.currentTarget, '.docx', hacerWord);
$('bPdf').onclick = e => descargar(e.currentTarget, '.pdf', hacerPDF);

// ---------- El borrador sobrevive a una recarga de esta pestaña ----------
const hot = window.claude?.hot;
hot?.snapshot?.(() => E);
function guardar() { try { sessionStorage.setItem('contrato-borrador', JSON.stringify(E)); } catch (e) {} }
function arrancar(d) {
  if (!d?.v) { try { d = JSON.parse(sessionStorage.getItem('contrato-borrador') || 'null'); } catch (e) { d = null; } }
  if (d?.v) { E = Object.assign(nuevo(), d); if (E.archivo) $('dropT').textContent = E.archivo; if (E.cert) verCert(); }
  form(); pintar(); numerar();
}
hot?.ready ? hot.ready(arrancar) : arrancar(hot?.data);
}
