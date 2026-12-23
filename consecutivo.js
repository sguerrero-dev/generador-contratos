// Consecutivo SE-DDMMAAAA### y registro en la lista "Contratos" de SharePoint.
// Lo usan el generador de contratos y el de cotizaciones: un solo contador para los dos.
window.SE = (() => {
  const CFG = {
    clientId: '', // app propia "contratos-salva" en Entra ID de Salva (vacío = SharePoint sin conectar)
    tenant: 'ef96ce33-bf4b-40b7-9954-1838a49c0f36',
    redirect: 'https://sguerrero-dev.github.io/generador-contratos/auth.html',
    site: 'salvaenergy.sharepoint.com:/sites/SalvaEnergy-FlujodeTrabajo',
    list: 'Contratos', carpeta: 'Contratos generados',
  };
  const LEER = ['https://graph.microsoft.com/Sites.ReadWrite.All'], CREAR = ['https://graph.microsoft.com/Sites.Manage.All'];
  const COLS = [['Estado'], ['Cliente'], ['Documento', 'Cédula o NIT'], ['Cotizacion', 'Cotización No.'], ['Fecha'], ['kWp', '', 'number'], ['ValorTotal', 'Valor total', 'number'], ['Ciudad'], ['Telefono', 'Teléfono'], ['Correo'], ['GeneradoPor', 'Generado por'], ['Enlace', 'Archivo']];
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
    if (!r && !ventana) r = await pca.ssoSilent({ scopes }); // sesión de Microsoft 365 ya abierta en el navegador
    if (!r) r = await pca.acquireTokenPopup({ scopes, ...(acc ? { account: acc } : { prompt: 'select_account' }) });
    cta = r.account; return r.accessToken;
  }
  async function graph(tk, u, o = {}) {
    const r = await fetch(u.startsWith('http') ? u : 'https://graph.microsoft.com/v1.0' + u, { ...o, headers: { Authorization: 'Bearer ' + tk, 'Content-Type': 'application/json', ...o.headers } });
    if (!r.ok) throw new Error(r.status === 403 ? 'tu cuenta no tiene permiso en el sitio de SharePoint' : r.status + ' ' + (await r.text()).slice(0, 160));
    return r.status === 204 ? null : r.json();
  }
  let ids;
  async function lista(ventana) {
    const tk = await token(LEER, ventana), g = (u, o) => graph(tk, u, o);
    if (!ids) {
      const s = await g(`/sites/${CFG.site}?$select=id`), l = (await g(`/sites/${s.id}/lists?$select=id,displayName&$top=500`)).value.find(x => x.displayName === CFG.list);
      if (!l) throw Object.assign(new Error('todavía no existe la lista "Contratos" en SharePoint'), { code: 'sin-lista' });
      ids = { s: s.id, l: l.id };
    }
    const base = `/sites/${ids.s}/lists/${ids.l}/items`;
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
  // Sube el archivo a Documentos / Contratos generados y deja el enlace en la fila
  async function adjuntar(id, nombre, blob) {
    const { g, base } = await lista(true), d = await g(`/sites/${ids.s}/drive?$select=id,webUrl`);
    await g(`/drives/${d.id}/root:/${encodeURIComponent(CFG.carpeta)}/${encodeURIComponent(nombre)}:/content`, { method: 'PUT', body: blob, headers: { 'Content-Type': blob.type || 'application/octet-stream' } });
    await g(`${base}/${id}/fields`, { method: 'PATCH', body: JSON.stringify({ Enlace: `${d.webUrl}/${encodeURIComponent(CFG.carpeta)}/${encodeURIComponent(nombre)}` }) });
  }
  async function crearLista() { // una sola vez, por alguien que pueda crear listas en el sitio
    const tk = await token(CREAR, true), s = await graph(tk, `/sites/${CFG.site}?$select=id`);
    const ya = (await graph(tk, `/sites/${s.id}/lists?$select=id,displayName&$top=500`)).value.some(x => x.displayName === CFG.list);
    if (!ya) await graph(tk, `/sites/${s.id}/lists`, { method: 'POST', body: JSON.stringify({ displayName: CFG.list, list: { template: 'genericList' }, columns: COLS.map(([name, l, t]) => ({ name, displayName: l || name, ...(name === 'Enlace' ? { text: { allowMultipleLines: true, textType: 'plain' } } : t ? { number: {} } : { text: {} }) })) }) });
    ids = null;
  }
  const usarLocal = num => local.set(Math.max(local.get(), nDe(num)));
  const motivo = e => /user_cancelled/i.test(e.errorCode || '') ? 'se cerró el inicio de sesión' : /popup_window|empty_window/i.test(e.errorCode || '') ? 'el navegador bloqueó la ventana de Microsoft; permítela y repite' : e.message || String(e);
  return { proximo, registrar, adjuntar, crearLista, usarLocal, armar, nDe, motivo, es: s => RE.test(String(s || '').trim()) };
})();
