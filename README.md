# Generador de contratos · Salva Energy

Página web que lee la oferta (PDF o Word) y arma el contrato de suministro e instalación del sistema solar.

1. Sube la oferta: se leen cliente, cotización, equipos, generación, plazos, tabla de precios, IVA y forma de pago.
2. Completa lo que no viene en la oferta (cédula o NIT, domicilio, dirección, contacto).
   Si es empresa, el certificado de Cámara de Comercio llena NIT, representante, domicilio y contacto.
3. Edita el contrato en pantalla y descárgalo en Word o PDF.

La oferta se lee en el navegador y no se envía a ningún lado. Al descargar, el contrato se guarda en el SharePoint de Salva con la cuenta de Microsoft de quien lo genera.

## Consecutivo

`SE-` + fecha (DDMMAAAA) + consecutivo de mínimo 3 cifras, por ejemplo `SE-23122026001`. El consecutivo sigue de corrido (no vuelve a 001 cada día) y lo comparten contratos y cotizaciones (`generador-diapositivas-solares` carga `consecutivo.js` de aquí). Si la oferta ya trae número `SE-…`, el contrato usa ese mismo. Se aparta al descargar; volver a descargar el mismo contrato no gasta otro.

- Lista **Contratos** y carpeta **Documentos / Contratos generados**, en el sitio Salva Energy – Flujo de Trabajo.
- **Buscar contratos** (arriba a la derecha) busca en esa lista; solo muestra datos a quien entre con una cuenta de Salva.
- Permisos: la lista y la carpeta dejan a todas las cuentas de Salva ver, agregar y corregir, sin eliminar (nivel *Colaborar sin eliminar*); los invitados externos no entran.
- Los datos de quien firma por Salva se guardan en `datos-salva-no-borrar.json`, en esa misma carpeta. No van en el código: este repositorio es público.
- Contratos anteriores: en la misma lista, con estado `Contrato firmado`, `Contrato sin firmar`, `Otrosí…` u `Oferta mercantil`. Su enlace abre el archivo original, así que lo ve quien ya tenga acceso a esa carpeta. No gastan consecutivo.
- App propia en Entra ID (`contratos-salva`), con permiso delegado `Sites.ReadWrite.All` y `https://sguerrero-dev.github.io/generador-contratos/auth.html` como URI de redirección de tipo *aplicación de página única*.

 No subas a este repositorio ofertas ni contratos de clientes.

| Archivo | Qué hace |
|---|---|
| `index.html` | La página |
| `app.js` | Formulario, valores en letras, pagos y edición del contrato |
| `lector.js` | Lectura de la oferta |
| `certificado.js` | Lectura del certificado de Cámara de Comercio (PDF) |
| `plantilla.js` | Texto del contrato: `**negrita**`, `{{campo}}` |
| `cedula.js` | Lectura de cédulas, pasaportes y otros documentos (código de barras, MRZ y texto), en el navegador |
| `salida.js` | Word y PDF |
| `consecutivo.js` | Número automático y registro en SharePoint |
| `auth.html` | Regreso del inicio de sesión de Microsoft |
| `fuentes.js` | Letra del PDF (Liberation Serif, SIL OFL) |
