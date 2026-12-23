// Consecutivo SE-DDMMAAAA### y registro en la lista "Contratos" de SharePoint.
// Lo usan el generador de contratos y el de cotizaciones: un solo contador para los dos.
window.SE = (() => {
  const CFG = {
    clientId: '87e3e0fe-2b04-4bd9-a9cb-98d0b5722a69', // app "contratos-salva" en Entra ID de Salva
    tenant: 'ef96ce33-bf4b-40b7-9954-1838a49c0f36',
    redirect: 'https://sguerrero-dev.github.io/generador-contratos/auth.html',
    // sitio Flujo de Trabajo, lista "Contratos" y biblioteca Documentos: van por id para que funcione
    // con cuentas que solo tienen permiso en la lista y en la carpeta
    site: 'salvaenergy.sharepoint.com,ee564722-2fda-44b4-a121-7fc756deffa7,fc18409e-aa43-41c7-a46a-05bfc285e3c1',
    list: '92811213-1641-4ffb-a035-15d3605fff8a',
    drive: 'b!IkdW7tovtEShIX_HVt7_p55AGPxDqsdBpGoFv8KF48G99TIG33jqR7fD76eqY4nD',
    biblioteca: 'https://salvaenergy.sharepoint.com/sites/SalvaEnergy-FlujodeTrabajo/Documentos%20compartidos', carpeta: 'Contratos generados',
  };
  const LEER = ['https://graph.microsoft.com/Sites.ReadWrite.All'];
  const RE = /^SE-(\d{8})(\d{3,})$/i;
  const nDe = s => { const m = String(s || '').trim().match(RE); return m ? +m[2] : 0; };
  const armar = (n, f = new Date()) => 'SE-' + String(f.getDate()).padStart(2, '0') + String(f.getMonth() + 1).padStart(2, '0') + f.getFullYear() + String(n).padStart(3, '0');
  const local = { get: () => { try { return +localStorage.getItem('se-consecutivo') || 0; } catch (e) { return 0; } }, set: n => { try { localStorage.setItem('se-consecutivo', n); } catch (e) {} } };
  const disponible = () => !!window.msal && location.origin === new URL(CFG.redirect).origin;

  let pca, cta;
  async function token(scopes, ventana) {
    if (!CFG.clientId) throw new Error('falta conectar SharePoint');
    if (!disponible()) throw new Error('esta copia de la página no se conecta a SharePoint; usa la de GitHub');
    if (!pca) { const p = new msal.PublicClientApplication({ auth: { clientId: CFG.clientId, authority: 'https://login.microsoftonline.com/' + CFG.tenant, redirectUri: CFG.redirect }, cache: { cacheLocation: 'localStorage' }, system: { iframeHashTimeout: 6000 } }); await p.initialize(); pca = p; }
    const acc = pca.getAllAccounts()[0];
    let r;
    if (acc) { try { r = await pca.acquireTokenSilent({ scopes, account: acc }); } catch (e) {} }
    // no se toma sola una sesión abierta: con varias cuentas en el navegador podría escoger la que no es
    if (!r && !ventana) throw Object.assign(new Error('falta entrar con Microsoft'), { code: 'sin-cuenta' });
    if (!r) r = await pca.acquireTokenPopup({ scopes, ...(acc ? { account: acc } : { prompt: 'select_account' }) });
    cta = r.account; return r.accessToken;
  }
  async function graph(tk, u, o = {}) {
    const r = await fetch(u.startsWith('http') ? u : 'https://graph.microsoft.com/v1.0' + u, { ...o, headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json', ...o.headers } });
    if (!r.ok) throw Object.assign(new Error(r.status === 403 ? `la cuenta ${cta?.username || ''} no tiene permiso para los contratos en SharePoint` : r.status + ' ' + (await r.text()).slice(0, 160)), { status: r.status });
    return r.status === 204 ? null : r.json();
  }
  const cuenta = () => cta?.username || '';
  async function cambiarCuenta() { for (const a of pca?.getAllAccounts() || []) await pca.clearCache({ account: a }); cta = null; await token(LEER, true); }
  async function lista(ventana) {
    const tk = await token(LEER, ventana), g = (u, o) => graph(tk, u, o);
    const base = `/sites/${CFG.site}/lists/${CFG.list}/items`;
    const filas = async () => { const out = []; let u = `${base}?$expand=fields($select=Title,Cliente,Estado)&$top=999`; while (u) { const r = await g(u); out.push(...r.value.map(x => ({ id: +x.id, num: x.fields.Title || '', cliente: x.fields.Cliente || '', estado: x.fields.Estado || '' }))); u = r['@odata.nextLink']; } return out; };
    return { g, base, filas };
  }
  const mayor = F => F.reduce((m, f) => Math.max(m, nDe(f.num)), 0);

  // Número que seguiría ahora mismo. No lo aparta: eso pasa al descargar.
  async function proximo(fecha) {
    try { const n = mayor(await (await lista(false)).filas()) + 1; return { num: armar(n, fecha), compartido: true }; }
    catch (e) { return { num: armar(local.get() + 1, fecha), compartido: false, error: e }; }
  }
  // Aparta el número y guarda los datos. R: { num, auto, usado, id, deOferta }
  async function registrar(R, datos, fecha) {
    const { g, base, filas } = await lista(true), limpio = {};
    for (const [k, v] of Object.entries(datos)) if (v !== '' && v != null) limpio[k] = typeof v === 'string' ? v.slice(0, 250) : v;
    limpio.GeneradoPor = cta?.name || cta?.username || '';
    let { num, id } = R;
    const F = await filas(), igual = F.find(f => f.num.toUpperCase() === num.toUpperCase() && f.id !== id);
    if (id && !F.some(f => f.id === id)) id = null; // la fila se borró en SharePoint
    if (!id) {
      if (R.auto) { if (igual || !R.usado) num = armar(mayor(F) + 1, fecha); }
      else if (igual) { if (!R.deOferta && igual.cliente.trim().toLowerCase() !== String(datos.Cliente || '').trim().toLowerCase()) throw Object.assign(new Error(`el número ${num} ya lo tiene ${igual.cliente || 'otro contrato'}`), { code: 'repetido' }); id = igual.id; }
    } else if (igual) throw Object.assign(new Error(`el número ${num} ya lo tiene ${igual.cliente || 'otro contrato'}`), { code: 'repetido' });
    if (F.find(f => f.id === id)?.estado === 'Contrato') delete limpio.Estado; // volver a bajar la cotización no le quita el estado de contrato
    if (datos.Estado === 'Cotización') limpio.Cotizacion = num;
    if (id) await g(`${base}/${id}/fields`, { method: 'PATCH', body: JSON.stringify({ Title: num, ...limpio }) });
    else {
      id = +(await g(base, { method: 'POST', body: JSON.stringify({ fields: { Title: num, ...limpio } }) })).id;
      // dos personas a la vez: el que entró primero se queda con el número
      for (let i = 0; R.auto && i < 5; i++) {
        const F2 = await filas(); if (!F2.some(f => f.id < id && nDe(f.num) === nDe(num))) break;
        num = armar(mayor(F2) + 1, fecha); await g(`${base}/${id}/fields`, { method: 'PATCH', body: JSON.stringify({ Title: num }) });
      }
    }
    local.set(Math.max(local.get(), nDe(num)));
    return { num, id };
  }
  // Todo lo guardado, lo más nuevo primero (para el buscador)
  async function todos(ventana) {
    const { g, base } = await lista(ventana), out = []; let u = `${base}?$expand=fields($select=Title,Estado,Cliente,Documento,Cotizacion,Fecha,kWp,ValorTotal,Ciudad,Telefono,Correo,GeneradoPor,Enlace)&$top=999`;
    while (u) { const r = await g(u); out.push(...r.value.map(x => ({ id: +x.id, ...x.fields }))); u = r['@odata.nextLink']; }
    return out.sort((a, b) => b.id - a.id);
  }
  // Sube el archivo a Documentos / Contratos generados y deja el enlace en la fila
  async function adjuntar(id, nombre, blob) {
    const { g, base } = await lista(true);
    await g(`/drives/${CFG.drive}/root:/${encodeURIComponent(CFG.carpeta)}/${encodeURIComponent(nombre)}:/content`, { method: 'PUT', body: blob, headers: { 'Content-Type': blob.type || 'application/octet-stream' } });
    await g(`${base}/${id}/fields`, { method: 'PATCH', body: JSON.stringify({ Enlace: `${CFG.biblioteca}/${encodeURIComponent(CFG.carpeta)}/${encodeURIComponent(nombre)}` }) });
  }
  // Datos de quien firma por Salva: viven en SharePoint (no en esta página, que es pública) y sirven a todo el equipo
  const FIJOS = () => `/drives/${CFG.drive}/root:/${encodeURIComponent(CFG.carpeta)}/datos-salva-no-borrar.json`;
  async function leerSalva() {
    const { g } = await lista(false); let it;
    try { it = await g(FIJOS()); } catch (e) { if (e.status === 404) return null; throw e; }
    const r = await fetch(it['@microsoft.graph.downloadUrl'], { cache: 'no-store' }); if (!r.ok) throw new Error('no se pudieron leer los datos de Salva');
    return r.json();
  }
  async function guardarSalva(d) { const { g } = await lista(true); await g(FIJOS() + ':/content', { method: 'PUT', body: JSON.stringify(d) }); }
  const usarLocal = num => local.set(Math.max(local.get(), nDe(num)));
  const motivo = e => /user_cancelled/i.test(e.errorCode || '') ? 'se cerró el inicio de sesión' : /popup_window|empty_window/i.test(e.errorCode || '') ? 'el navegador bloqueó la ventana de Microsoft; permítela y repite' : e.message || String(e);
  return { cuenta, cambiarCuenta, leerSalva, guardarSalva, proximo, todos, registrar, adjuntar, usarLocal, armar, nDe, motivo, es: s => RE.test(String(s || '').trim()) };
})();
