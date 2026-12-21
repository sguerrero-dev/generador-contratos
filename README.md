# Generador de contratos · Salva Energy

Página web que lee la oferta (PDF o Word) y arma el contrato de suministro e instalación del sistema solar.

1. Sube la oferta: se leen cliente, cotización, equipos, generación, plazos, tabla de precios, IVA y forma de pago.
2. Completa lo que no viene en la oferta (cédula o NIT, domicilio, dirección, contacto).
3. Edita el contrato en pantalla y descárgalo en Word o PDF.

Todo corre en el navegador; ni la oferta ni los datos del cliente se envían a ningún servidor. No subas a este repositorio ofertas ni contratos de clientes.

| Archivo | Qué hace |
|---|---|
| `index.html` | La página |
| `app.js` | Formulario, valores en letras, pagos y edición del contrato |
| `lector.js` | Lectura de la oferta |
| `plantilla.js` | Texto del contrato: `**negrita**`, `{{campo}}` |
| `salida.js` | Word y PDF |
| `fuentes.js` | Letra del PDF (Liberation Serif, SIL OFL) |
