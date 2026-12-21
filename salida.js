// Arma el Word y el PDF con los mismos bloques que se ven en pantalla.
// Bloque: {k, m, runs:[{t,b,h}]} · h = dato que cambia (para el resaltado opcional)
const SANG = { par: [0, 0], tit: [0, 0], den: [720, 0], datos: [720, 0], vin: [720, 360], num: [720, 360], sub: [1080, 360] };
const VERDE = '31674A', VERDE2 = 'E8F0EB';
const xe = s => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

async function hacerWord(blq, tabla, firmas, resaltar) {
  const run = (t, { b, h, c, f, s } = {}) => `<w:r><w:rPr>${f ? `<w:rFonts w:ascii="${f}" w:hAnsi="${f}" w:cs="${f}"/>` : ''}${b ? '<w:b/>' : ''}${c ? `<w:color w:val="${c}"/>` : ''}${s ? `<w:sz w:val="${s}"/>` : ''}${h && resaltar ? '<w:highlight w:val="yellow"/>' : ''}</w:rPr>${String(t).split('\n').map(x => `<w:t xml:space="preserve">${xe(x)}</w:t>`).join('<w:br/>')}</w:r>`;
  const p = (inner, o = {}) => `<w:p><w:pPr>${o.kn ? '<w:keepNext/>' : ''}<w:spacing w:before="${o.a ?? 0}" w:after="${o.d ?? 160}"/>${o.l ? `<w:ind w:left="${o.l}"${o.g ? ` w:hanging="${o.g}"` : ''}/>` : ''}<w:jc w:val="${o.j || 'both'}"/></w:pPr>${inner}</w:p>`;
  const lin = c => `<w:top w:val="single" w:sz="4" w:color="${c}"/><w:left w:val="nil"/><w:bottom w:val="single" w:sz="4" w:color="${c}"/><w:right w:val="nil"/>`;
  const celda = (w, inner, fill, bor, va = 'center') => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${bor ? `<w:tcBorders>${bor}</w:tcBorders>` : ''}${fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ''}<w:vAlign w:val="${va}"/></w:tcPr>${inner}</w:tc>`;
  const cuerpo = blq.map(b => {
    if (b.k === 'tabla') {
      const n = tabla.cab.length, an = n === 3 ? [4960, 2200, 2200] : [6360, 3000];
      const fila = (cs, i, tipo) => `<w:tr><w:trPr><w:cantSplit/>${tipo === 'cab' ? '<w:tblHeader/>' : ''}</w:trPr>${cs.map((c, j) => celda(an[j], p(run(c, { b: tipo, c: tipo ? 'FFFFFF' : '', s: 22 }), { d: 40, a: 40, j: j ? 'right' : 'left', kn: tipo !== 'tot' }), tipo ? VERDE : i % 2 ? VERDE2 : '', tipo ? '' : lin('C9D6CE'))).join('')}</w:tr>`;
      return `<w:tbl><w:tblPr><w:tblW w:w="9360" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${an.map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${fila(tabla.cab, 0, 'cab')}${tabla.filas.map((f, i) => fila(f, i)).join('')}${fila(tabla.tot, 0, 'tot')}</w:tbl>` + p('', { d: 120 });
    }
    if (b.k === 'firmas') {
      const col = f => celda(4680, p(run(f[0], { b: 1 }), { j: 'left', d: 900, kn: 1 }) + p(run('______________________________'), { j: 'left', d: 40, kn: 1 }) + f.slice(1).map((x, i) => p(run(x, { b: !i }), { j: 'left', d: 0, kn: i < f.length - 2 })).join(''), '', '', 'top');
      return p('', { d: 240, kn: 1 }) + `<w:tbl><w:tblPr><w:tblW w:w="9360" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid><w:gridCol w:w="4680"/><w:gridCol w:w="4680"/></w:tblGrid><w:tr><w:trPr><w:cantSplit/></w:trPr>${firmas.map(col).join('')}</w:tr></w:tbl>` + p('', { d: 0 });
    }
    const [l, g] = SANG[b.k] || [0, 0];
    const marca = b.m ? run(b.m, { f: b.k === 'sub' ? 'Courier New' : '', s: b.k === 'sub' ? 20 : 0, b: b.k === 'num' && b.runs[0]?.b }) + '<w:r><w:tab/></w:r>' : '';
    return p(marca + b.runs.map(r => run(r.t, r)).join(''), { l, g, j: b.k === 'tit' ? 'center' : b.k === 'datos' ? 'left' : 'both', d: b.k === 'datos' ? 20 : b.k === 'tit' ? 240 : 160, a: b.k === 'tit' ? 120 : 0, kn: b.k === 'tit' });
  }).join('');
  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', z = new JSZip();
  z.file('[Content_Types].xml', H + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>');
  z.file('_rels/.rels', H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  z.file('word/_rels/document.xml.rels', H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
  z.file('word/styles.xml', H + `<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="es-CO"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`);
  z.file('word/document.xml', H + `<w:document ${NS}><w:body>${cuerpo}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1300" w:right="1440" w:bottom="1300" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`);
  return z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
}

function hacerPDF(blq, tabla, firmas, resaltar) {
  const tx = r => ({ text: r.t, bold: !!r.b, ...(r.h && resaltar ? { background: '#ffff00' } : {}) });
  const cont = blq.map(b => {
    if (b.k === 'tabla') {
      const c = (t, j, tipo) => ({ text: t, alignment: j ? 'right' : 'left', bold: !!tipo, color: tipo ? '#fff' : '#000', fontSize: 11, margin: [2, 2, 2, 2] });
      return { margin: [0, 2, 0, 12], table: { headerRows: 1, dontBreakRows: true, widths: tabla.cab.length === 3 ? ['*', 110, 110] : ['*', 150], body: [tabla.cab.map((t, j) => c(t, j, 1)), ...tabla.filas.map(f => f.map((t, j) => c(t, j))), tabla.tot.map((t, j) => c(t, j, 1))] },
        layout: { hLineWidth: () => .5, vLineWidth: () => 0, hLineColor: () => '#C9D6CE', fillColor: (i, n) => i === 0 || i === n.table.body.length - 1 ? '#' + VERDE : i % 2 ? null : '#' + VERDE2 } };
    }
    if (b.k === 'firmas') return { unbreakable: true, margin: [0, 24, 0, 0], columns: firmas.map(f => ({ width: '*', stack: [{ text: f[0], bold: true, margin: [0, 0, 0, 44] }, '______________________________', ...f.slice(1).map((t, i) => ({ text: t, bold: !i }))] })) };
    const [l, g] = SANG[b.k] || [0, 0], margin = [(l - g) / 20, b.k === 'tit' ? 6 : 0, 0, b.k === 'datos' ? 1 : b.k === 'tit' ? 12 : 8];
    const t = { text: b.runs.length ? b.runs.map(tx) : ' ', alignment: b.k === 'tit' ? 'center' : b.k === 'datos' ? 'left' : 'justify' };
    return b.m ? { margin, columnGap: 0, columns: [{ width: g / 20, text: b.m, bold: b.k === 'num' && !!b.runs[0]?.b, noWrap: true }, { ...t, width: '*' }] } : { ...t, margin };
  });
  pdfMake.vfs = window.FUENTES;
  pdfMake.fonts = { Times: { normal: 'normal.ttf', bold: 'bold.ttf', italics: 'normal.ttf', bolditalics: 'bold.ttf' } };
  return new Promise((ok, no) => { try { pdfMake.createPdf({ pageSize: 'LETTER', pageMargins: [72, 65, 72, 65], defaultStyle: { font: 'Times', fontSize: 12, lineHeight: 1.08 }, content: cont, info: { title: 'Contrato' } }).getBlob(ok); } catch (e) { no(e); } });
}
