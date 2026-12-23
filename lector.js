// Lee la oferta (PDF o Word) y devuelve los datos que van al contrato.
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const aNum = s => { // "41.456.374" -> 41456374, "10,95" -> 10.95
  s = String(s ?? '').replace(/[^\d.,-]/g, '');
  if (!/\d/.test(s)) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s); return isFinite(n) ? n : null;
};

async function lineasPDF(buf) {
  const pdf = await pdfjsLib.getDocument({ data: buf }).promise, out = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const c = await (await pdf.getPage(p)).getTextContent();
    const its = c.items.filter(i => i.str.trim()).map(i => ({ x: i.transform[4], y: i.transform[5], w: i.width, h: i.height || 10, s: i.str }));
    its.sort((a, b) => b.y - a.y || a.x - b.x);
    let ln = null;
    for (const i of its) {
      if (!ln || Math.abs(ln.y - i.y) > 3) out.push(ln = { p, y: i.y, it: [] });
      ln.it.push(i);
    }
  }
  for (const l of out) {
    l.it.sort((a, b) => a.x - b.x);
    let t = '', fin = null;
    for (const i of l.it) { if (fin !== null && i.x - fin > 1 && !/\s$/.test(t) && !/^\s/.test(i.s)) t += ' '; t += i.s; fin = i.x + i.w; }
    l.t = t.replace(/\s+/g, ' ').trim();
  }
  return out;
}

// Filas de la tabla económica a partir de las posiciones del texto en el PDF
function tablaPDF(L) {
  const i0 = L.findIndex(l => /Descripci[oó]n/i.test(l.t) && /IVA/i.test(l.t)); if (i0 < 0) return null;
  const filas = [], sueltas = []; let total = null, nCols = /incluido/i.test(L[i0].t) && /antes/i.test(L[i0].t) ? 2 : 1, cont = false;
  for (let i = i0 + 1; i < L.length && i < i0 + 60; i++) {
    const l = L[i], k = l.it.findIndex(x => /\$/.test(x.s) || /^\s*[\d.]{5,}\s*$/.test(x.s));
    const izq = (k < 0 ? l.it : l.it.slice(0, k)).map(x => x.s).join(' ').replace(/\s+/g, ' ').trim();
    const vals = k < 0 ? [] : (l.it.slice(k).map(x => x.s).join(' ').replace(/(\d)\s+(?=[.\d])/g, '$1').match(/\$\s*(-|[\d.]+)/g) || []).map(v => aNum(v) ?? 0);
    if (/^www\./.test(l.t)) continue;
    if (/^Total/i.test(izq) && vals.length) { total = vals; break; }
    if (vals.length) { filas.push({ d: izq, v: vals, y: l.y, p: l.p }); cont = true; }
    else if (izq && !/^El tr[aá]mite/i.test(izq)) sueltas.push({ d: izq, y: l.y, p: l.p });
    else if (izq) break;
  }
  if (!filas.length) return null;
  // Renglones partidos: normalmente van debajo de su valor; si la celda está centrada, al más cercano.
  const centrada = filas.some(f => !f.d);
  const arriba = new Map(), abajo = new Map();
  for (const s of sueltas) {
    let f;
    if (centrada) f = filas.filter(f => f.p === s.p).sort((a, b) => Math.abs(a.y - s.y) - Math.abs(b.y - s.y))[0];
    else f = filas.filter(f => f.p < s.p || (f.p === s.p && f.y >= s.y)).at(-1);
    if (!f) continue;
    const m = f.p === s.p && s.y > f.y ? arriba : abajo; m.set(f, ((m.get(f) || '') + ' ' + s.d).trim());
  }
  return { filas: filas.map(f => ({ d: [arriba.get(f), f.d, abajo.get(f)].filter(Boolean).join(' '), a: f.v[0], c: f.v[1] ?? f.v[0] })), total, nCols };
}

async function leerWord(buf) {
  const zip = await JSZip.loadAsync(buf), f = zip.file('word/document.xml');
  if (!f) throw new Error('no es un documento de Word');
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const doc = new DOMParser().parseFromString(await f.async('string'), 'application/xml');
  const txt = n => [...n.getElementsByTagNameNS(W, 't')].map(t => t.textContent).join('').replace(/\s+/g, ' ').trim();
  const L = [...doc.getElementsByTagNameNS(W, 'p')].map(p => ({ t: txt(p) })).filter(l => l.t);
  let tabla = null;
  for (const t of doc.getElementsByTagNameNS(W, 'tbl')) {
    const R = [...t.getElementsByTagNameNS(W, 'tr')].map(r => [...r.getElementsByTagNameNS(W, 'tc')].map(txt));
    if (!R.length || !/Descripci/i.test(R[0].join(' ')) || !/IVA/i.test(R[0].join(' '))) continue;
    tabla = { filas: [], total: null, nCols: Math.min(2, R[0].length - 1) };
    for (const r of R.slice(1)) {
      const v = r.slice(1).filter(x => /\d|-/.test(x)).map(x => aNum(x) ?? 0); if (!v.length) continue;
      if (/^Total/i.test(r[0])) tabla.total = v; else tabla.filas.push({ d: r[0], a: v[0], c: v[1] ?? v[0] });
    }
    break;
  }
  return { L, tabla };
}

function interpretar(L, tabla) {
  const T = L.map(l => l.t).join('\n'), P = T.replace(/\s+/g, ' '), o = {}; let m;
  if (m = P.match(/Cotizaci[oó]n\s*(?:No\.?|N[°º]\.?|#)?\s*([A-Z]{0,3}-?\d[\w-]*)/i)) o.numCot = m[1];
  if (m = P.match(/(\d{1,2}) de ([a-zé]+) del? (\d{4})/i)) o.fechaCot = `${+m[1]} de ${m[2].toLowerCase()} de ${m[3]}`;
  const ia = L.findIndex(l => /^Asunto\s*:/i.test(l.t));
  if (ia > 0) { const [n, ...r] = L[ia - 1].t.replace(/^(Señor(es|a)?|Sr[a]?\.?)\s*:?\s+/i, '').split(','); o.cliente = n.trim(); o.lugar = r.join(',').trim(); }
  if (m = P.match(/(\d+)\s+paneles?\s+(?:solares?\s+)?(?:bifaciales\s+)?de\s+([\d.,]+)\s*W/i)) { o.nPaneles = m[1]; o.wPanel = String(aNum(m[2])); }
  if (m = P.match(/([\d.,]+)\s*kWp/i)) {
    let k = aNum(m[1]); o.kwpOferta = m[1];
    const calc = o.nPaneles ? o.nPaneles * o.wPanel / 1000 : 0;
    if (calc && Math.abs(calc - k) <= 0.1001) k = calc;
    o.kwp = String(Math.round(k * 100) / 100).replace('.', ',');
  }
  const fase = { 1: 'monofásico', 2: 'bifásico', 3: 'trifásico' }, inv = [];
  for (const x of P.matchAll(/(\d+)\s+inversor(?:es)?\s+(?:([123])F\s*)?(?:(\d{3})\s*V\s*)?de\s+([\d.,]+)\s*kW(?!p)/gi)) {
    const s = +x[1] > 1; inv.push(`${x[1]} inversor${s ? 'es' : ''}${x[2] ? ' ' + fase[x[2]] + (s ? 's' : '') : ''}${x[3] ? ' ' + x[3] + ' V' : ''} de ${x[4]} kW`);
  }
  if (inv.length) o.inversores = inv.length > 1 ? inv.slice(0, -1).join(', ') + ' y ' + inv.at(-1) : inv[0];
  if (m = P.match(/promedio\s+de\s+([\d.,]+)\s*kWh/i)) o.gen = Math.round(aNum(m[1])).toLocaleString('es-CO').replace(/^(\d)(\d{3})$/, '$1.$2');
  const dia = r => (P.match(r) || [])[1];
  o.dDis = dia(/Diseño\s*:?\s*(\d+)\s+d[ií]as/i); o.dPro = dia(/Procura(?: de equipos)?\s*:?\s*(\d+)\s+d[ií]as/i); o.dIns = dia(/Instalaci[oó]n\s*:?\s*(\d+)\s+d[ií]as/i); o.dPru = dia(/puesta en servicio\s*:?\s*(\d+)\s+d[ií]as/i);
  if (m = P.match(/Paneles solares\s*:?\s*(\d+)\s+años.{0,45}?(\d+)\s+años/i)) { o.garPan = m[1]; o.garGen = m[2]; }
  if (m = P.match(/Inversor(?:es)?\s*:?\s*(\d+)\s+años/i)) o.garInv = m[1];
  if (m = P.match(/Materiales e Instalaci[oó]n\s*:?\s*(\d+)\s+años?/i)) o.garMatOferta = m[1];
  if (m = P.match(/UPME\).{0,40}costo\s+adicional\s+de\s+\$\s*([\d.]+)/i)) o.upme = aNum(m[1]);
  const f0 = L.findIndex(l => /FORMA DE PAGO/i.test(l.t)); o.pagos = [];
  if (f0 >= 0) for (const l of L.slice(f0, f0 + 12)) {
    if (/VALIDEZ/i.test(l.t)) break;
    if (m = l.t.match(/([\d.,]+)\s*%\s*(.*)$/)) o.pagos.push({ pct: m[1], h: m[2].trim() });
  }
  const i1 = L.findIndex(l => /ALCANCE T/i.test(l.t)), i2 = L.findIndex((l, i) => i > i1 && /Exclusiones|OFERTA ECON/i.test(l.t));
  const bat = L.slice(Math.max(i1, 0), i2 < 0 ? L.length : i2).find(l => /bater[ií]a|almacenamiento/i.test(l.t) && !/sin bater/i.test(l.t));
  if (tabla) {
    o.filas = tabla.filas; o.total = tabla.total ? { a: tabla.total[0], c: tabla.total[1] ?? tabla.total[0] } : null; o.conIVA = tabla.nCols > 1 && (!o.total || o.total.c > o.total.a);
  }
  const fb = (o.filas || []).find(f => /almacenamiento|bater/i.test(f.d) && f.c > 0);
  o.conBat = !!(bat || fb); if (bat) o.bateria = bat.t.replace(/^[•\-–·o\uF0B7]\s+/, '');
  return o;
}

async function leerOferta(file) {
  const buf = new Uint8Array(await file.arrayBuffer());
  if (/\.docx$/i.test(file.name)) { const { L, tabla } = await leerWord(buf); return interpretar(L, tabla); }
  const L = await lineasPDF(buf);
  if (L.map(l => l.t).join('').length < 200) throw new Error('el PDF es una imagen escaneada y no tiene texto; usa el PDF guardado desde Word');
  return interpretar(L.map(l => ({ ...l, t: l.t.replace(/^[•\uF0B7]\s*/, '') })), tablaPDF(L));
}
