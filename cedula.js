// Lee una cédula, documento de identidad o pasaporte (foto o PDF) sin sacarla del navegador.
// En orden de confianza: 1) código de barras de la cédula colombiana, 2) franja MRZ (pasaportes y documentos
// con norma internacional; trae dígitos de control), 3) texto impreso (OCR).
const PAIS3 = { COL: 'Colombia', VEN: 'Venezuela', ECU: 'Ecuador', PER: 'Perú', BOL: 'Bolivia', CHL: 'Chile', ARG: 'Argentina', URY: 'Uruguay', PRY: 'Paraguay', BRA: 'Brasil', PAN: 'Panamá', CRI: 'Costa Rica', NIC: 'Nicaragua', HND: 'Honduras', SLV: 'El Salvador', GTM: 'Guatemala', MEX: 'México', CUB: 'Cuba', DOM: 'República Dominicana', HTI: 'Haití', USA: 'Estados Unidos', CAN: 'Canadá', ESP: 'España', PRT: 'Portugal', FRA: 'Francia', ITA: 'Italia', D: 'Alemania', DEU: 'Alemania', GBR: 'Reino Unido', IRL: 'Irlanda', NLD: 'Países Bajos', BEL: 'Bélgica', CHE: 'Suiza', AUT: 'Austria', SWE: 'Suecia', NOR: 'Noruega', DNK: 'Dinamarca', FIN: 'Finlandia', POL: 'Polonia', ROU: 'Rumania', GRC: 'Grecia', TUR: 'Turquía', ISR: 'Israel', LBN: 'Líbano', SYR: 'Siria', JOR: 'Jordania', EGY: 'Egipto', MAR: 'Marruecos', ZAF: 'Sudáfrica', NGA: 'Nigeria', RUS: 'Rusia', UKR: 'Ucrania', CHN: 'China', TWN: 'Taiwán', JPN: 'Japón', KOR: 'Corea del Sur', IND: 'India', PAK: 'Pakistán', AUS: 'Australia', NZL: 'Nueva Zelanda' };
const LIB = { zxing: 'https://cdn.jsdelivr.net/npm/zxing-wasm@2.2.4/dist/iife/reader/index.js', tess: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js' };
const cargado = {};
const traer = u => cargado[u] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => { delete cargado[u]; no(new Error('no se pudo bajar el lector; revisa tu conexión')); }; document.head.append(s); });
const conPuntos = n => String(n).replace(/\D/g, '').replace(/^0+/, '').replace(/\B(?=(\d{3})+$)/g, '.');
const sinAcento = s => s.normalize('NFD').replace(/[\u0300-\u0302\u0304-\u036f]/g, '').normalize('NFC'); // conserva la ñ

// ---------- 1. Código de barras (PDF417) de la cédula colombiana ----------
function deBarras(bytes) {
  const t = Array.from(bytes, b => String.fromCharCode(b)).join('');
  const m = t.match(/(\d{8,10})([A-ZÑ\u00c0-\u00dc][A-ZÑ\u00c0-\u00dc '.-]*)\0/); if (!m || !/PubDSK|\d{8}[A-Z0-9]{2}/.test(t)) return null;
  const i = m.index + m[1].length, c = k => t.substr(i + 23 * k, 23).replace(/\0[\s\S]*$/, '').trim(), [a1, a2, n1, n2] = [0, 1, 2, 3].map(c);
  if (!n1 && !a2) return null;
  return { nombre: titulo([n1, n2, a1, a2].filter(Boolean).join(' ')), numero: conPuntos(m[1]), tipo: 'CC', pais: 'COL', fuente: 'barras', seguro: true };
}

// ---------- 2. Franja MRZ ----------
const vMRZ = c => c === '<' ? 0 : /\d/.test(c) ? +c : c.charCodeAt(0) - 55;
const control = s => [...s].reduce((t, c, i) => t + vMRZ(c) * [7, 3, 1][i % 3], 0) % 10;
const aDig = s => s.replace(/[OQD]/g, '0').replace(/[IL]/g, '1').replace(/Z/g, '2').replace(/S/g, '5').replace(/G/g, '6').replace(/B/g, '8');
const aLet = s => s.replace(/0/g, 'O').replace(/1/g, 'I').replace(/2/g, 'Z').replace(/5/g, 'S').replace(/8/g, 'B');
function numControl(n, d) { // prueba confusiones típicas del OCR hasta que cuadre el dígito de control
  d = aDig(d); if (!/^\d$/.test(d)) return null;
  const P = { O: '0', 0: 'O', I: '1', 1: 'I', S: '5', 5: 'S', B: '8', 8: 'B', Z: '2', 2: 'Z', G: '6', 6: 'G' };
  if (control(n) === +d) return n;
  const td = aDig(n); if (control(td) === +d) return td;
  for (let i = 0; i < n.length; i++) if (P[n[i]]) { const x = n.slice(0, i) + P[n[i]] + n.slice(i + 1); if (control(x) === +d) return x; }
  return null;
}
function nombreMRZ(s) {
  const [a, n = ''] = aLet(s).replace(/[KCX]{0,2}<[<KCEXS]*$/, m => /^<|</.test(m) ? '<' : m).split('<<'); // el relleno "<<<" suele leerse como K, C o X
  const l = x => x.replace(/</g, ' ').replace(/\s+/g, ' ').trim(); return { ape: l(a), nom: l(n) };
}
function deMRZ(texto) {
  const L = texto.toUpperCase().split('\n').map(l => l.replace(/[«‹(\[{]/g, '<').replace(/[^A-Z0-9<]/g, '')).filter(l => l.length >= 26 && (l.includes('<') || /\d{6}/.test(l)));
  const fin = (o, ok) => { if (ok && !(o.pais === 'COL' && o.tipo === 'CC') && /[G6]/.test(String(o.numero).slice(0, 3))) ok = false; // G y 6 dan el mismo dígito de control: no se distinguen
    if (!o.numero || !(o.nom || o.ape)) return null; const col = o.pais === 'COL';
    return { nombre: titulo([o.nom, o.ape].filter(Boolean).join(' ')), numero: col && o.tipo === 'CC' ? conPuntos(o.numero) : /^\d+$/.test(o.numero) && o.numero.length < 11 && o.tipo !== 'Pasaporte' ? conPuntos(o.numero) : o.numero, tipo: o.tipo, pais: o.pais, otros: o.otros || [], fuente: 'mrz', seguro: ok, vence: o.vence }; };
  const fecha = s => { const d = aDig(s.slice(0, 6)); return /^\d{6}$/.test(d) && control(d) === +aDig(s[6] || '') ? // solo si cuadra su dígito de control
    new Date(2000 + +d.slice(0, 2), d.slice(2, 4) - 1, +d.slice(4, 6)) : null; };
  // solo se da por confirmado si además cuadran nacimiento y vencimiento: un dígito suelto acierta por azar 1 de cada 10 veces
  const cuadra = (...F) => F.every(s => { const d = aDig(s); return /^\d{7}$/.test(d) && control(d.slice(0, 6)) === +d[6] && +d.slice(2, 4) <= 12; });
  for (let i = 0; i < L.length; i++) {
    const a = L[i], c = L[i + 2] || ''; let b = L[i + 1] || '';
    { const m = b.match(/^.*?([A-Z0-9<]{9}[0-9OQDILZSGB][A-Z<]{3}[0-9OQDILZSGB]{7}[MFX<][0-9OQDILZSGB]{7}.*)$/); if (m && a.length > 34) b = m[1]; } // quita ruido leído antes de la línea
    if (/^[PF][A-Z<][A-Z0-9<]{3}/.test(a) && a.length >= 38 && b.length >= 38 && a.includes('<<')) { // pasaporte (TD3)
      const n = numControl(b.slice(0, 9), b[9]), N = nombreMRZ(a.slice(5));
      return fin({ ...N, numero: (n || b.slice(0, 9)).replace(/</g, ''), tipo: 'Pasaporte', pais: aLet(a.slice(2, 5)).replace(/</g, ''), vence: fecha(b.slice(21, 28)) }, !!n && cuadra(b.slice(13, 20), b.slice(21, 28)));
    }
    if (/^[IAC1L][A-Z<0-9][A-Z0-9<]{3}/.test(a) && a.length <= 34 && /^[0-9OQDILZSGB]{6}/.test(b) && /<</.test(c)) { // tarjeta (TD1)
      const pais = aLet(a.slice(2, 5)).replace(/</g, ''), n = numControl(a.slice(5, 14), a[14]), o1 = a.slice(15, 30).replace(/</g, ''), o2 = b.slice(18, 29).replace(/</g, ''), doc = (n || a.slice(5, 14)).replace(/</g, ''), N = nombreMRZ(c);
      let numero = doc, otros = [o1, o2].filter(x => x.length >= 5), ok = !!n, tipo = pais === 'COL' ? 'CC' : 'Documento de identidad';
      const t2 = b.length >= 30 ? numControl(a.slice(5, 30) + b.slice(0, 7) + b.slice(8, 15) + b.slice(18, 29), b[29]) : null; // control global: cubre los datos opcionales
      if (pais === 'COL' && /^\d{6,10}$/.test(aDig(o2))) { numero = aDig(o2); otros = []; ok = control((n || a.slice(5, 14)) + a.slice(14, 30) + b.slice(0, 7) + b.slice(8, 15) + aDig(b.slice(18, 29))) === +aDig(b[29] || '') || !!t2; } // el número del plástico no es la cédula
      else if (pais === 'ESP' && /^\d{8}[A-Z]$/.test(o1)) { numero = o1; otros = []; ok = 'TRWAGMYFPDXBNJZSQVHLCKE'[o1.slice(0, 8) % 23] === o1[8]; }
      else if (pais === 'CHL' && /^\d{7,8}[0-9K]$/.test(o2)) { numero = conPuntos(o2.slice(0, -1)) + '-' + o2.slice(-1); otros = [doc]; }
      return fin({ ...N, numero, tipo, pais, otros, vence: fecha(b.slice(8, 15)) }, ok && cuadra(b.slice(0, 7), b.slice(8, 15)));
    }
    if (/^[IACP1][A-Z<][A-Z<]{3}/.test(a) && a.length >= 34 && a.length <= 38 && b.length >= 34 && a.includes('<<')) { // TD2
      const n = numControl(b.slice(0, 9), b[9]);
      return fin({ ...nombreMRZ(a.slice(5)), numero: (n || b.slice(0, 9)).replace(/</g, ''), tipo: 'Documento de identidad', pais: aLet(a.slice(2, 5)).replace(/</g, '') }, !!n && cuadra(b.slice(13, 20), b.slice(21, 28)));
    }
  }
  return null;
}

// ---------- 3. Texto impreso ----------
const ETIQ = /apellido|nombre|surname|given|name|n[uú]mero|\bnuip\b|c[eé]dula|identi|rep[uú]blica|firma|fecha|lugar|nacimiento|sexo|estatura|g\.?s\.?|expedici|registrador|nacional|ciudadan|extranjer|documento|passport|pasaporte|date|birth|sex\b|valid|expir|vence|card|licen/i;
function deTexto(texto) {
  const L = texto.split('\n').map(l => l.replace(/[|_~*«»"“”]/g, ' ').replace(/\s+/g, ' ').trim()).filter(l => l.length > 1), T = L.join('\n'), S = L.map(l => sinAcento(l).toLowerCase()), o = { otros: [] };
  const nombreEn = l => { // la parte de la línea que parece nombre: palabras en mayúsculas
    if (!l || (l.match(/\d/g) || []).length > 2) return ''; const w = l.split(' ').map(x => x.replace(/[^A-ZÁÉÍÓÚÜÑÇa-záéíóúüñç'-]/g, '')).filter(x => x.length > 1 && x === x.toUpperCase()).join(' ');
    return w.length >= 3 && !ETIQ.test(w) ? w : ''; };
  const iA = S.findIndex(l => /apellido|surname|last name|family name|\bnom\b.*famille|cognome|nachname|sobrenome/.test(l)), iN = S.findIndex((l, i) => i !== iA && /\bnombres?\b|given name|first name|prenom|\bnome\b|vorname/.test(l) && !/apellido|nombre de/.test(l));
  // la cédula amarilla pone el dato encima de la etiqueta; casi todas las demás, debajo
  const amarilla = /rep[uú]blica de colombia|c[eé]dula de ciudadan/i.test(T) && !/\bnuip\b|ecuador/i.test(T);
  const arriba = iA > 0 && !!nombreEn(L[iA - 1]) && (amarilla || !(iN > 0 && nombreEn(L[iN + 1])));
  const dato = i => { if (i < 0) return ''; const misma = nombreEn(L[i].replace(/^.*?(apellidos?|nombres?|surname|given names?|last name|first name)\s*(\/[^:]*)?\s*:?/i, '')); return misma || nombreEn(L[i + (arriba ? -1 : 1)]) || nombreEn(L[i + (arriba ? 1 : -1)]) || ''; };
  let ape = dato(iA), nom = dato(iN);
  if (iA >= 0 && /apellidos? y nombres?|surnames? and given/.test(S[iA])) { ape = nombreEn(L[iA + 1]); nom = nombreEn(L[iA + 2]); }
  if (ape || nom) o.nombre = titulo([nom, ape].filter(Boolean).join(' ')); o.incompleto = !(ape && nom);
  o.pais = /rep[uú]blica de colombia|\bcolombia\b/i.test(T) ? 'COL' : (Object.entries(PAIS3).find(([k, n]) => k.length === 3 && k !== 'COL' && new RegExp('\\b' + sinAcento(n) + '\\b', 'i').test(sinAcento(T))) || [''])[0];
  const pasa = /passport|pasaporte|passeport/i.test(T), ext = /extranjer[ií]a/i.test(T);
  o.tipo = pasa ? 'Pasaporte' : ext && o.pais === 'COL' ? 'C.E.' : o.pais === 'COL' || (!o.pais && /c[eé]dula de ciudadan/i.test(T)) ? 'CC' : 'Documento de identidad';
  const et = T.match(/(?:\bnuip\b|n[uú]mero|c[eé]dula|\bd\.?n\.?i\b|\bc\.?i\b|\br\.?u\.?n\b|\bcurp\b|passport n\w*|pasaporte n\w*|document n\w*|documento n\w*|id(?:entity)? (?:no|number)|card n\w*|\bn[o°º]\.)[^\dA-Z\n]{0,12}\n?[^\dA-Z\n]{0,6}([A-Z]{0,4}[\d][\dA-Z.\- ]{4,18})/i);
  const pt = T.match(/\b\d{1,3}(?:[.,]\d{3}){2,3}\b(?:-[\dK])?/), lim = s => s.replace(/\s+$/, '').replace(/\s(?=[\d.])/g, '').split(' ')[0];
  let n = pt ? pt[0].replace(/,/g, '.') : et ? lim(et[1]) : (T.match(/\b\d{7,10}\b/) || [''])[0];
  if (o.tipo === 'CC' || o.tipo === 'C.E.') n = conPuntos(n);
  if (n.replace(/\W/g, '').length >= 5) o.numero = n;
  // "12-ENE-1998 BARRANQUILLA (ATLANTICO)" junto a "fecha y lugar de expedición"
  const iE = S.findIndex(l => /lugar de expedic|expedici[o0]n/.test(l)), re = /\d{1,2}[\s\/.-]+(?:[A-Za-z]{3,10}|\d{1,2})[\s\/.-]+\d{4}[\s,.-]+([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ .]{2,30})(?:\(([^)]{3,25})\)?)?/i;
  if (iE >= 0) for (const k of [iE, iE - 1, iE + 1, iE - 2, iE + 2]) { const m = L[k]?.match(re); if (m && !ETIQ.test(m[1])) { o.lugar = titulo(m[1].trim().toUpperCase()).replace(/^Bogota.*/i, 'Bogotá D.C.'); break; } }
  o.fuente = 'texto'; o.seguro = false; return o.numero || o.nombre || o.lugar ? o : null;
}

// ---------- Imágenes ----------
async function lienzos(file) {
  const de = (w, h, f) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); return Promise.resolve(f(x, c)).then(() => c); };
  if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
    const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise, out = [];
    for (let p = 1; p <= Math.min(pdf.numPages, 4); p++) { const g = await pdf.getPage(p), v0 = g.getViewport({ scale: 1 }), v = g.getViewport({ scale: Math.min(4, 2600 / Math.max(v0.width, v0.height)) }); out.push(await de(v.width, v.height, x => g.render({ canvasContext: x, viewport: v }).promise)); }
    return out;
  }
  let b; try { b = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { throw new Error('este navegador no abre ese tipo de foto; pásala a JPG, PNG o PDF'); }
  const k = Math.min(3, Math.max(1, 1800 / Math.max(b.width, b.height)), 1) * Math.min(1, 3000 / Math.max(b.width, b.height)) * (Math.max(b.width, b.height) < 1400 ? Math.min(3, 1800 / Math.max(b.width, b.height)) : 1);
  return [await de(b.width * k, b.height * k, (x, c) => { x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height); })];
}
function girar(c, g) { if (!g) return c; const o = document.createElement('canvas'), v = g % 180; o.width = v ? c.height : c.width; o.height = v ? c.width : c.height; const x = o.getContext('2d', { willReadFrequently: true }); x.translate(o.width / 2, o.height / 2); x.rotate(g * Math.PI / 180); x.drawImage(c, -c.width / 2, -c.height / 2); return o; }
function gris(c) { // blanco y negro con el contraste estirado
  const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; const x = o.getContext('2d'); x.drawImage(c, 0, 0); const d = x.getImageData(0, 0, o.width, o.height), p = d.data, h = new Uint32Array(256);
  for (let i = 0; i < p.length; i += 4) { const g = (p[i] * 77 + p[i + 1] * 150 + p[i + 2] * 29) >> 8; p[i] = g; h[g]++; }
  const n = p.length / 4; let a = 0, b = 255, s = 0; while (s < n * .02) s += h[a++]; s = 0; while (s < n * .1) s += h[b--]; const k = 255 / Math.max(b - a, 30);
  for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = Math.max(0, Math.min(255, (p[i] - a) * k)); x.putImageData(d, 0, 0); return o;
}

let ocr;
// Segunda lectura solo de la franja, con su alfabeto, cuando la primera no cuadra con los dígitos de control
async function releerMRZ(c, primera) {
  const w = await lector(), h = Math.round(c.height * .5), r = document.createElement('canvas'); let mejor = primera;
  await w.setParameters({ tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<', tessedit_pageseg_mode: '6' });
  try {
    for (const k of [1, .7, 1.4, .85]) {
      r.width = Math.round(c.width * k) + 40; r.height = Math.round(h * k) + 40; const x = r.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, r.width, r.height); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, c.height - h, c.width, h, 20, 20, c.width * k, h * k);
      const m = deMRZ((await w.recognize(r)).data.text); if (m && (m.seguro || !mejor)) mejor = m; if (m?.seguro) break;
    }
  } finally { await w.setParameters({ tessedit_char_whitelist: '', tessedit_pageseg_mode: '3' }); }
  return mejor;
}
async function lector() {
  if (!ocr) { await traer(LIB.tess); ocr = Tesseract.createWorker(['spa', 'eng']).catch(e => { ocr = null; throw new Error('no se pudo bajar el lector de texto; revisa tu conexión'); }); }
  return ocr;
}
async function leerCedula(files, avisar = () => {}) {
  const C = []; for (const f of files) C.push(...await lienzos(f));
  const R = [];
  avisar('Buscando el código de la cédula…');
  try {
    await traer(LIB.zxing);
    for (const c of C) for (const r of await ZXingWASM.readBarcodes(c.getContext('2d').getImageData(0, 0, c.width, c.height), { formats: ['PDF417'], tryHarder: true, maxNumberOfSymbols: 4 })) { const x = deBarras(r.bytes); if (x) R.push(x); }
  } catch (e) { /* sin lector de barras se sigue con el texto */ }
  let i = 0;
  for (const c of C) {
    i++; let mejor = null;
    for (const g of [0, 90, 270, 180]) {
      avisar(`Leyendo ${C.length > 1 ? 'imagen ' + i + ' de ' + C.length : 'el texto'}…${g ? ' (probando girada)' : ''}`);
      const w = await lector(), im = gris(girar(c, g)), { data } = await w.recognize(im); let mrz = deMRZ(data.text);
      if (mrz ? !mrz.seguro : (data.text.match(/<|«/g) || []).length > 5) mrz = await releerMRZ(im, mrz);
      const t = deTexto(data.text), v = (mrz ? 5 : 0) + (t?.numero ? 1 : 0) + (t?.nombre ? 1 : 0) + (t?.lugar ? 2 : 0) + data.confidence / 100;
      if (!mejor || v > mejor.v) mejor = { v, mrz, t };
      if (mrz || data.confidence > 62 && (t?.numero || t?.nombre || t?.lugar)) break;
      if (R.length && t?.lugar) break; // ya se tiene el código de barras
    }
    if (mejor.mrz) R.push(mejor.mrz); if (mejor.t) R.push(mejor.t);
  }
  if (!R.length) return null;
  // se junta lo mejor de cada lado: manda la fuente más confiable
  const orden = ['barras', 'mrz', 'texto'], S = R.sort((a, b) => b.seguro - a.seguro || orden.indexOf(a.fuente) - orden.indexOf(b.fuente)), o = { ...S[0], otros: [] };
  const nn = S.find(x => x.nombre && !x.incompleto) || S.find(x => x.nombre), nu = S.find(x => x.numero);
  o.nombre = nn?.nombre || ''; o.nombreDe = nn?.fuente; o.incompleto = !!nn?.incompleto; o.numero = nu?.numero || ''; o.tipo = nu?.tipo || S[0].tipo; o.seguro = !!nu?.seguro; o.fuente = nu?.fuente; o.pais = nu?.pais || S.find(x => x.pais)?.pais || ''; o.lugar = S.find(x => x.lugar)?.lugar || ''; o.vence = S.find(x => x.vence)?.vence;
  if (!o.seguro && S.some(x => x !== nu && x.numero && String(x.numero).replace(/\W/g, '') === String(o.numero).replace(/\W/g, ''))) o.doble = true; // dos lecturas independientes coinciden
  const pl = s => String(s).replace(/\W/g, ''); o.otros = [...new Set(S.flatMap(x => [x.numero, ...(x.otros || [])]).filter(x => x && pl(x) !== pl(o.numero)))];
  if (o.tipo !== 'CC' && o.tipo !== 'C.E.') o.lugar = PAIS3[o.pais] || o.lugar || '';
  return o.numero || o.nombre || o.lugar ? o : null;
}
