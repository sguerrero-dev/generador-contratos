// Lee el certificado de Cámara de Comercio (PDF) y devuelve los datos de la empresa para el contrato.
const DEPTOS = ['Amazonas', 'Antioquia', 'Arauca', 'Atlántico', 'Bolívar', 'Boyacá', 'Caldas', 'Caquetá', 'Casanare', 'Cauca', 'Cesar', 'Chocó', 'Córdoba', 'Cundinamarca', 'Guainía', 'Guaviare', 'Huila', 'La Guajira', 'Magdalena', 'Meta', 'Nariño', 'Norte de Santander', 'Putumayo', 'Quindío', 'Risaralda', 'San Andrés y Providencia', 'Santander', 'Sucre', 'Tolima', 'Valle del Cauca', 'Vaupés', 'Vichada'];
const sinT = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const titulo = s => /[a-zé]/.test(s) ? s : s.toLowerCase().replace(/(^|[\s(.-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/ (De|Del|La|Las|Los|Y) (?=\S)/g, m => m.toLowerCase());
function lugarCO(s) { // "Malambo - Atlantico" -> "Malambo, Atlántico"
  let [c, d] = String(s || '').split(/\s+-\s+|\s*,\s*/).map(x => x.trim()).filter(Boolean); if (!c) return '';
  if (/^bogota/.test(sinT(c))) return 'Bogotá D.C.';
  d = d && (DEPTOS.find(x => sinT(x) === sinT(d)) || titulo(d));
  return titulo(c) + (d ? ', ' + d : '');
}

function interpretarCert(lineas) {
  const L = lineas.map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean), todo = L.join(' ');
  if (!/c[aá]mara de comercio/i.test(todo) || !/certificado|certifica/i.test(todo) || !/raz[oó]n social/i.test(todo)) return null;
  const S = L.map(sinT), i0 = S.findIndex(l => /^razon social\b/.test(l)), etiqueta = /^[^:]{2,45}:/;
  // valor de "Etiqueta: valor", en la misma línea o en la siguiente, a partir de la línea d
  const val = (re, d = 0) => {
    for (let i = d; i < L.length; i++) if (re.test(S[i])) {
      let v = L[i].slice(L[i].indexOf(':') + 1).trim();
      if (!v && L[i + 1] && !etiqueta.test(L[i + 1])) v = L[i + 1];
      if (v && !/^no report/i.test(v)) return { v, i };
    }
    return { v: '', i: -1 };
  };
  const o = { reps: [], avisos: [] };
  o.cliente = val(/^razon social\s*:/, Math.max(i0, 0)).v;
  const n = val(/^n\.?i\.?t\.?\s*:/).v.match(/(\d[\d.]{6,}\d)(?:(?:\s*[-–]\s*|\s+)(\d)(?!\d))?/);
  if (n) { const b = n[1].replace(/\D/g, ''); const [num, dv] = n[2] ? [b, n[2]] : b.length === 10 ? [b.slice(0, 9), b[9]] : [b, '']; o.nit = num.replace(/\B(?=(\d{3})+$)/g, '.') + (dv ? '-' + dv : ''); }
  const dom = val(/^domicilio( principal)?\s*:/).v, dir = val(/^direccion (del )?domicilio principal\s*:/), not = val(/^direccion (para|de) notificacion(es)?( judicial(es)?)?\s*:/);
  const mun = val(/^municipio\s*:/, Math.max(dir.i, 0)).v, munN = val(/^municipio( de notificacion)?\s*:/, not.i < 0 ? L.length : not.i).v;
  o.direccion = dir.v; o.ciudad = lugarCO(mun || dom);
  o.domicilio = /,/.test(lugarCO(dom)) || !mun || sinT(mun).indexOf(sinT(dom)) !== 0 ? lugarCO(dom || mun) : lugarCO(mun);
  o.dirNotif = not.v || dir.v; o.ciudadNotif = lugarCO(munN || mun || dom);
  const mail = v => (v.match(/[^\s:;,]+@[^\s;,]+/) || [''])[0];
  o.correo = mail(val(/^correo electronico (de|para) notificacion/).v) || mail(val(/^correo electronico/).v);
  o.tel = val(/^telefono (para|de) notificacion( 1)?\s*:/).v || val(/^telefono comercial 1\s*:/).v;
  // Representantes: "Cargo" en una línea y "Nombre  CC 123" en la siguiente, o todo en la misma
  const ID = /^(.*?)\s*\b(C\.? ?C\.?|C[eé]dula de (?:ciudadan[ií]a|extranjer[ií]a)|C\.? ?E\.?|P\.? ?P\.?|Pasaporte)\s*(?:No\.?|N[°º]\.?|#)?\s*:?\s*([\d.]{6,14})\b/i;
  const CARGO = /^((?:(?:primer|segundo|tercer) )?(?:representante legal|gerente|sub ?gerente|presidente|vicepresidente|director|liquidador|administrador)(?: (?:general|ejecutivo|principal|legal|judicial|suplente|encargado|o|y|del|de|la|representante|gerente|primer|segundo|tercer))*)\b\s*(.*)$/i;
  let cargo = '';
  for (let i = Math.max(S.findIndex((l, k) => k > i0 && /^(nombramiento|representantes? legal(es)?$)/.test(l)), i0); i < L.length; i++) {
    if (/^(reformas? de estatutos|revisor(es)? fiscal|recursos contra|clasificacion de actividades|establecimiento)/.test(S[i])) { if (o.reps.length) break; cargo = ''; continue; }
    const m = L[i].match(ID), c = (m ? m[1] : L[i]).match(CARGO);
    if (c && (m || !c[2])) cargo = c[1];
    if (!m || !cargo) continue;
    let nom = (c ? c[2] : m[1]).replace(/^[\s:.-]+|[\s:.,-]+$/g, '');
    if (!nom && i && !L[i - 1].match(CARGO)) nom = L[i - 1];
    if (nom.split(' ').length < 2 || nom.length > 60) continue;
    o.reps.push({ cargo, supl: /suplente|sub ?gerente|vice|segundo|tercer/i.test(cargo), nombre: titulo(nom), cc: m[3].replace(/\D/g, '').replace(/\B(?=(\d{3})+$)/g, '.'), ext: !/^c\.? ?c|ciudadan/i.test(m[2]) });
  }
  // La Cámara de Barranquilla escribe primero los apellidos; con cuatro palabras se puede voltear sin dudas
  if (/c[aá]mara de comercio de barranquilla/i.test(L.slice(0, 12).join(' '))) for (const r of o.reps) { const p = r.nombre.split(' '); if (p.length === 4) { r.nombre = [p[2], p[3], p[0], p[1]].join(' '); r.volteado = true; } else r.dudoso = true; }
  o.reps.sort((a, b) => a.supl - b.supl);
  const f = todo.match(/fecha de expedici[oó]n\s*:?\s*(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/i), f2 = todo.match(/fecha de expedici[oó]n\s*:?\s*(\d{1,2}) de ([a-zé]+) de (\d{4})/i);
  const fe = f ? new Date(+f[3], f[2] - 1, +f[1]) : f2 ? new Date(+f2[3], MESES.indexOf(f2[2].toLowerCase()), +f2[1]) : null;
  if (fe && !isNaN(fe)) { o.expedido = fe.toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' }); o.edad = Math.floor((Date.now() - fe) / 864e5); }
  if (/(autorizaci[oó]n|aprobaci[oó]n)( previa| expresa)?( y escrita)? de (la |los |su )?(asamblea|junta|accionistas|socios)/i.test(todo)) o.limite = true;
  if (/en liquidaci[oó]n\b/i.test(o.cliente) || /se encuentra (disuelta|en (estado de )?liquidaci[oó]n)/i.test(todo)) o.liquidacion = true;
  return o.cliente || o.nit ? o : null;
}

async function leerCertificado(file) { // null si no es un certificado
  if (!/\.pdf$/i.test(file.name)) return null;
  const L = await lineasPDF(new Uint8Array(await file.arrayBuffer()));
  if (L.map(l => l.t).join('').length < 200) throw new Error('el PDF es una imagen escaneada y no tiene texto; usa el PDF original que entrega la Cámara de Comercio');
  return interpretarCert(L.map(l => l.t));
}
