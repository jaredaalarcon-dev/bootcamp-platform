# Subir SIJB Bootcamp a cPanel

Guía paso a paso para pasar la plataforma de **Vercel + Render** a **cPanel**.

| Parte | Dirección | Carpeta en cPanel |
|---|---|---|
| Web (frontend) | `https://bootcamp.solucionesintegralesjb.com` | `sijb-web` |
| API (backend) | `https://api.solucionesintegralesjb.com` | `sijb-api` |
| Base de datos, login y archivos | **Supabase (no se mueve)** | — |

> **No se pierde nada.** Los alumnos, cursos, fotos y constancias están en Supabase y no se tocan.
> Vercel y Render **siguen funcionando** mientras pruebas cPanel; se apagan solo al final.

---

## 0. Antes de empezar (5 minutos)

1. Entra a cPanel → sección **Software** → busca **Setup Node.js App**.
   - **Si no aparece**, el plan no permite Node.js: pídele al proveedor que lo active
     (o que te cambie a un plan con Node.js). Sin eso la plataforma no puede funcionar en cPanel.
2. Al crear una aplicación verás la lista **Node.js version**: debe haber **20 o superior**
   (mejor 22). Si solo hay 18 o menos, pídele al proveedor una versión más nueva.
3. Si aún no lo hiciste, ejecuta en Supabase → **SQL Editor** el archivo
   `bootcamp-backend/database/2026-11-acceso-alumnos.sql` (aprobación de alumnos).
4. Ten a mano las **variables de entorno de Render** (Render → tu servicio → *Environment*).
   Vas a copiar los mismos valores.

---

## 1. Crear los subdominios y su candado HTTPS

1. cPanel → **Domains** (o **Subdomains**) → **Create a New Domain**:
   - `bootcamp.solucionesintegralesjb.com`
   - `api.solucionesintegralesjb.com`

   Desmarca *"Share document root"* si aparece. Deja la carpeta que propone.
2. cPanel → **SSL/TLS Status** → marca los dos subdominios → **Run AutoSSL**.
   Espera a que salgan con candado verde (puede tardar unos minutos).

> Si tu dominio usa DNS de otro lugar (por ejemplo Cloudflare), crea ahí dos registros
> **A** con la IP de tu hosting para `bootcamp` y `api`.

---

## 2. Subir la API (backend)

### 2.1 Preparar el paquete en tu PC
En la terminal de VS Code:
```bash
cd bootcamp-backend
```
```bash
npm run build:cpanel
```
Al final dice **"✔ Listo: deploy-cpanel.zip"**. El archivo queda en `bootcamp-backend/deploy-cpanel.zip`
(unos 30 MB). **No lleva ninguna clave**: las claves se escriben en cPanel.

### 2.2 Crear la aplicación en cPanel
cPanel → **Setup Node.js App** → **Create Application**:

| Campo | Valor |
|---|---|
| Node.js version | 22 (o la más alta, mínimo 20) |
| Application mode | **Production** |
| Application root | `sijb-api` |
| Application URL | `api.solucionesintegralesjb.com` |
| Application startup file | `app.js` |
| Passenger log file *(si aparece)* | `/home/TU_USUARIO/logs/sijb-api.log` |

En **Environment variables** pulsa **Add Variable** por cada una (los valores, copiados de Render):

| Variable | Valor |
|---|---|
| `NODE_ENV` | `production` |
| `FRONTEND_URL` | `https://bootcamp.solucionesintegralesjb.com,https://sijb-bootcamp.vercel.app` |
| `DATABASE_URL` | *(igual que en Render)* |
| `SUPABASE_URL` | *(igual que en Render)* |
| `SUPABASE_KEY` | *(igual que en Render)* |
| `SUPABASE_SERVICE_ROLE_KEY` | *(igual que en Render)* |
| `JWT_SECRET` | *(igual que en Render — si cambia, todos tendrían que volver a iniciar sesión)* |
| `JWT_EXPIRES_IN` | *(igual que en Render, normalmente `24h`)* |
| `GEMINI_API_KEY` | *(igual que en Render)* |
| `GROQ_API_KEY`, `N8N_…` | *(solo si los tienes en Render)* |

> **No pongas `PORT`**: cPanel lo maneja solo.
> En `FRONTEND_URL` van las dos direcciones separadas por coma mientras pruebas; al final
> puedes dejar solo la de cPanel.

Pulsa **Create**. Cuando termine, pulsa **STOP APP**.

### 2.3 Subir los archivos
1. cPanel → **File Manager** → entra a la carpeta **`sijb-api`**.
2. **Upload** → elige `deploy-cpanel.zip` → espera al 100 % → vuelve.
3. Clic derecho en `deploy-cpanel.zip` → **Extract** → *Extract Files*.
4. Debe quedar así (si sale una carpeta `node_modules`, déjala: es de cPanel):
   ```
   sijb-api/
     app.js
     servidor/
     LEEME-CPANEL.txt
   ```
5. Ya puedes borrar `deploy-cpanel.zip` del servidor.

### 2.4 Encender y probar
1. **Setup Node.js App** → en `sijb-api` pulsa **START APP**.
2. Abre **https://api.solucionesintegralesjb.com/health** → debe decir `"status":"ok"` y `"database":"ok"`.

> ⚠️ **No pulses "Run NPM Install"**. Las librerías ya van dentro de `servidor/`, con las
> versiones exactas que se probaron.

---

## 3. Subir la web (frontend)

### 3.1 Preparar el paquete en tu PC
1. Dentro de `bootcamp-frontend` crea un archivo llamado **`.env.production.local`**
   (no se sube a GitHub) con estas dos líneas:
   ```
   NEXT_PUBLIC_API_URL=https://api.solucionesintegralesjb.com/v1
   NEXT_PUBLIC_SITE_URL=https://bootcamp.solucionesintegralesjb.com
   ```
2. En la terminal:
   ```bash
   cd bootcamp-frontend
   ```
   ```bash
   npm run build:cpanel
   ```
   Antes de compilar revisa esas dos direcciones: si alguna está mal o es `localhost`, se detiene y
   te dice qué corregir. Al final dice **"✔ Listo: deploy-cpanel.zip"** (unos 7 MB).

> Tu archivo `.env.local` (el de tu PC) no se toca: sigues probando en `localhost` como siempre.

### 3.2 Crear la aplicación en cPanel
**Setup Node.js App** → **Create Application**:

| Campo | Valor |
|---|---|
| Node.js version | 22 (o la más alta, mínimo 20) |
| Application mode | **Production** |
| Application root | `sijb-web` |
| Application URL | `bootcamp.solucionesintegralesjb.com` |
| Application startup file | `app.js` |

La web **no necesita variables** (las direcciones ya van dentro del paquete).
Pulsa **Create** y luego **STOP APP**.

### 3.3 Subir, encender y probar
1. **File Manager** → carpeta **`sijb-web`** → **Upload** `deploy-cpanel.zip` → **Extract**.
   Debe quedar `sijb-web/app.js` y `sijb-web/servidor/`.
2. **Setup Node.js App** → `sijb-web` → **START APP**.
3. Abre **https://bootcamp.solucionesintegralesjb.com** (con **Ctrl + F5**).

---

## 4. Avisar a Supabase de la nueva dirección

Supabase → tu proyecto → **Authentication** → **URL Configuration**:
1. **Site URL:** `https://bootcamp.solucionesintegralesjb.com`
2. **Redirect URLs:** agrega `https://bootcamp.solucionesintegralesjb.com/**`
   (deja también la de Vercel y la de `localhost` mientras tanto).

Sin esto, los correos de "recuperar contraseña" llevarían a la dirección vieja.

---

## 5. Lista de pruebas (hazla completa antes de apagar Render y Vercel)

- [ ] `https://api.solucionesintegralesjb.com/health` → `"status":"ok"`
- [ ] Inicio: carga el cubo 3D y el modo claro/oscuro
- [ ] Registro de un alumno nuevo y login
- [ ] Login de admin (`/admin/login`)
- [ ] Abrir un curso, ver un video, marcar una lección
- [ ] Un cuestionario de módulo
- [ ] Mi perfil: guardar datos y subir foto
- [ ] Ver una constancia y **Verificar certificado** con su código
- [ ] JB Assist responde
- [ ] Libro de Reclamaciones
- [ ] Panel admin: Datos para Certificados, Cuestionarios, Pagos
- [ ] Todo lo anterior también **en el celular**
- [ ] "Recuperar contraseña" llega con la dirección nueva

---

## 6. Cuando todo funcione

1. **Render:** deja el servicio unos días por si acaso; luego **Suspend**.
2. **Vercel:** igual; después puedes borrar el proyecto o dejarlo apagado.
3. Quita la dirección de Vercel de `FRONTEND_URL` en cPanel (deja solo la de `bootcamp.`) y **Restart**.
4. **GitHub → Settings → Secrets and variables → Actions → Variables:** cambia `BACKEND_URL`
   a `https://api.solucionesintegralesjb.com` (o desactiva el workflow *keep-alive*).
5. Si usabas **cron-job.org**, cambia la URL a `https://api.solucionesintegralesjb.com/health`.
6. **n8n** (si lo usas): cambia en los flujos `sijb-bootcamp-api.onrender.com` por
   `api.solucionesintegralesjb.com`.

### Para que la primera visita no sea lenta
cPanel "duerme" la aplicación si nadie entra en un rato. Para mantenerla despierta:
cPanel → **Cron Jobs** → *Common settings: Once Per Five Minutes* → comando:
```
curl -s https://api.solucionesintegralesjb.com/health > /dev/null; curl -s https://bootcamp.solucionesintegralesjb.com > /dev/null
```

---

## 7. Publicar cambios más adelante

Cada vez que cambies algo del código:

1. En tu PC: `npm run build:cpanel` en la parte que cambió (`bootcamp-backend` o `bootcamp-frontend`).
2. cPanel → **Setup Node.js App** → **STOP APP** de esa aplicación.
3. **File Manager** → borra la carpeta **`servidor`** vieja → sube el zip nuevo → **Extract**.
4. **START APP**.

> Borra `servidor/` antes de extraer para que no queden archivos de la versión anterior.
> Los datos no se pierden: están en Supabase.

---

## 8. Si algo falla

| Lo que ves | Qué hacer |
|---|---|
| **503** o *"Incomplete response"* | Mira el log (ruta de *Passenger log file*, o `stderr.log` dentro de la carpeta de la app). Casi siempre es una variable faltante. |
| *"FRONTEND_URL es obligatorio"* o *"JWT_SECRET es obligatorio"* en el log | Falta esa variable en la app `sijb-api` → agrégala → **Restart**. |
| *"Cannot find module …/servidor/…"* | El zip se extrajo dentro de otra carpeta. Debe quedar `app.js` directamente en `sijb-api/` o `sijb-web/`. |
| *SyntaxError* al arrancar | La versión de Node.js es muy antigua: elige 20 o superior y **Restart**. |
| La web carga pero dice que no conecta con el servidor | Revisa que `NEXT_PUBLIC_API_URL` del paquete termine en `/v1`, y que `FRONTEND_URL` de la API tenga `https://bootcamp.solucionesintegralesjb.com` (sin `/` al final). |
| El navegador avisa *"No seguro"* | Falta el SSL: repite el paso 1.2 (AutoSSL). |
| Se cae sola o va muy lenta | El plan tiene poca memoria o pocos procesos: pídele al proveedor más recursos (mínimo 1 GB de RAM para las dos apps). |

Si te sale algo que no está aquí, copia el mensaje del log y pídele ayuda a Claude.
