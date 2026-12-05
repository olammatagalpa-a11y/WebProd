// Configuración de la API para Almendra Producción
// En Netlify, se usa ruta relativa '' para que netlify.toml haga de proxy hacia ngrok
// evitando bloqueos de CORS del navegador e inyectando la cabecera ngrok-skip-browser-warning.
// En local, apunta a la API local para poder probar contra la base de desarrollo.

window.API_BASE = (window.location.hostname && !['localhost', '127.0.0.1'].includes(window.location.hostname))
  ? ''
  : 'http://localhost:3002/api';
