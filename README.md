# Eventia — repositorio de despliegue (frontend)

Contiene **solo la PWA** (React + TypeScript + Vite). El backend es Supabase (nube) y se
despliega aparte desde el repositorio completo. Este repo se conecta a **Netlify**.

## Netlify
- Build command: `npm run build` · Publish directory: `dist` (ya en `netlify.toml`).
- Variables de entorno (Site configuration → Environment variables), valores del proyecto Supabase:
  - `VITE_SUPABASE_URL` — URL del proyecto.
  - `VITE_SUPABASE_ANON_KEY` — llave **publicable** (nunca la secreta ni `service_role`).
  - `VITE_CORREO_CONTACTO` — correo del aviso de privacidad (opcional).
- Supabase → Authentication → URL Configuration: pon la URL de Netlify en *Site URL* y en *Redirect URLs*.

## Local
```
npm ci
cp .env.example .env.local   # completa las variables
npm run dev
```
Esta carpeta se **genera** desde el repo completo con `npm run publicar:frontend`; no la edites a mano.
