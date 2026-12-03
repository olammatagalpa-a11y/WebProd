# Frontend Web - Almendra Producción

Esta carpeta contiene la interfaz web estática y la PWA del sistema de control de producción Almendra.

## Conexión con la API

La aplicación está configurada para conectarse a:
`https://olammat.ngrok.app/api/produccion/`

### En Netlify (Producción)
Se incluye la configuración en `netlify.toml` y `_redirects` con un proxy transparente:
- Las llamadas a `/api/*` se reescriben internamente hacia `https://olammat.ngrok.app/api/produccion/:splat`.
- Esto **elimina los problemas de CORS** en el navegador y añade automáticamente la cabecera `ngrok-skip-browser-warning: true` para evitar la pantalla de advertencia interactiva de ngrok.

### En Entorno Local
En [config.js](file:///D:/Disco%20D/Proyectos/webProdFront/frontend/config.js), el sistema detecta si estás en `localhost` y dirige las peticiones directamente a la URL de ngrok (o a tu servidor local si lo prefieres).

---

## Cómo desplegar en Netlify

Tienes dos opciones muy sencillas:

### Opción 1: Arrastrar y soltar (Netlify Drop)
1. Inicia sesión en [Netlify](https://app.netlify.com/).
2. Ve a la pestaña **Sites** / **Deploys**.
3. Arrastra la carpeta `frontend` (o la carpeta raíz `webProdFront`) directamente sobre el área de despliegue de Netlify.
4. Netlify procesará `netlify.toml` automáticamente y tu aplicación estará disponible de inmediato.

### Opción 2: Conectar repositorio Git
1. Sube tu proyecto a GitHub / GitLab / Bitbucket.
2. En Netlify, selecciona **Add new site** > **Import an existing project**.
3. Selecciona tu repositorio.
4. Parámetros de build:
   - **Base directory**: `frontend` (o dejarlo en blanco si el repo solo contiene la carpeta frontend).
   - **Build command**: *(dejar en blanco)*.
   - **Publish directory**: `.` o `frontend`.
5. Haz clic en **Deploy Site**.

---

## Ejecutar localmente

Con Python instalado:
```bash
python -m http.server 5173
```
o en Windows:
```bash
py -m http.server 5173
```
Abre `http://localhost:5173` en tu navegador.
