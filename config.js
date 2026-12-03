// Configuración de la API para Almendra Producción
// En Netlify, se usa ruta relativa '' para que netlify.toml haga de proxy hacia ngrok
// evitando bloqueos de CORS del navegador e inyectando la cabecera ngrok-skip-browser-warning.
// En local (localhost), apunta directamente a ngrok.

window.API_BASE = (window.location.hostname && !['localhost', '127.0.0.1'].includes(window.location.hostname))
  ? '' 
  : 'https://olammat.ngrok.app/api/produccion';
