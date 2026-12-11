# Guía: poner BIXI online con Supabase + Vercel

Tiempo estimado: 30 a 40 minutos. Todo es gratis (Mercado Pago solo cobra su comisión por venta).

**Qué hace cada cosa**
- **Supabase**: guarda los productos, las fotos y los pedidos.
- **Vercel**: publica la página con un link `https://` y cobra con Mercado Pago.
- **GitHub**: guarda una copia de los archivos y Vercel la toma de ahí.

---

## Paso 1 · Crear la base de datos en Supabase

1. Entrá a **supabase.com** → *Start your project* → creá una cuenta.
2. *New project* → Nombre: `bixi` → elegí una contraseña de base de datos (guardala) → Región: **South America (São Paulo)** → *Create*.
3. Esperá 1-2 minutos a que se cree.
4. Abrí el archivo [`supabase/esquema.sql`](supabase/esquema.sql) de esta carpeta y **cambiá `TU_EMAIL@ejemplo.com` por tu email** (el que vas a usar para entrar al panel).
5. En Supabase: menú izquierdo → **SQL Editor** → *New query* → pegá todo el archivo → **Run**. Tiene que decir *Success*.
6. Repetí lo mismo con el archivo [`supabase/permisos.sql`](supabase/permisos.sql) (da permiso a la tienda para leer los productos).

### Crear tu usuario del panel
6. Menú izquierdo → **Authentication** → **Users** → *Add user* → *Create new user* → poné **el mismo email** del paso 4 y una contraseña → marcá *Auto Confirm User* → *Create*.
7. **Importante (seguridad):** *Authentication* → **Sign In / Providers** → desactivá **Allow new users to sign up** → *Save*. Así nadie más puede crearse una cuenta.

### Copiar las claves
8. Menú izquierdo → ⚙️ **Project Settings** → **API** (o *Data API* / *API Keys*). Vas a ver:
   - **Project URL** → ej. `https://abcdxyz.supabase.co`
   - **anon public** key → una clave larga que empieza con `eyJ...`
   - **service_role** key → otra clave larga. **Esta es secreta: no la pegues en ningún archivo.**
9. Abrí [`config.js`](config.js) y completá:
   ```js
   supabaseUrl: "https://abcdxyz.supabase.co",
   supabaseAnonKey: "eyJ...la clave anon...",
   ```
   (Si querés, pasame la URL y la clave **anon** y lo completo yo. La **service_role** no me la pases por acá.)

---

## Paso 2 · Subir los archivos a GitHub

1. Entrá a **github.com** → creá una cuenta.
2. Arriba a la derecha **+** → **New repository** → Nombre: `bixi` → **Private** → *Create repository*.
3. En la página que aparece tocá **uploading an existing file**.
4. Arrastrá **todo el contenido** de la carpeta `BIXI` (los archivos y las carpetas `img`, `api` y `supabase`). No arrastres la carpeta `.claude` si aparece.
5. Abajo tocá **Commit changes**.

---

## Paso 3 · Publicar en Vercel

1. Entrá a **vercel.com** → *Sign up* → **Continue with GitHub**.
2. *Add New…* → **Project** → elegí el repositorio `bixi` → **Import**.
3. *Framework Preset*: **Other**. No toques nada más.
4. Abrí **Environment Variables** y agregá:

   | Name | Value |
   |---|---|
   | `SUPABASE_URL` | la Project URL de Supabase |
   | `SUPABASE_SERVICE_ROLE_KEY` | la clave **service_role** |

5. **Deploy**. En un minuto te da tu link, por ejemplo `https://bixi.vercel.app` 🎉
6. Tu panel de productos queda en: `https://TU-LINK.vercel.app/admin.html`

---

## Paso 4 · Activar el pago con Mercado Pago

1. Entrá a **mercadopago.com.ar/developers** → *Tus integraciones* → **Crear aplicación** → tipo **Pagos online** → **Checkout Pro**.
2. Dentro de la aplicación → **Credenciales de producción** → copiá el **Access Token** (empieza con `APP_USR-`).
   - Para probar sin cobrar de verdad usá primero las **credenciales de prueba** (`TEST-...`).
3. En Vercel → tu proyecto → **Settings** → **Environment Variables** → agregá:

   | Name | Value |
   |---|---|
   | `MP_ACCESS_TOKEN` | el Access Token |

4. En [`config.js`](config.js) cambiá `pagosOnline: false` por `pagosOnline: true`.
5. Subí el `config.js` cambiado a GitHub (abrí el archivo en GitHub → ✏️ → pegá el contenido → *Commit*). Vercel se actualiza solo en 1 minuto.

Desde ese momento el carrito muestra **"Pagar con Mercado Pago"** y los pedidos aparecen en el panel, pestaña **Pedidos**, con su estado (pendiente / pagado / rechazado).

---

## Uso diario

- **Agregar / editar / ocultar productos y subir fotos:** `tu-link/admin.html`. Los cambios se ven en la tienda al instante.
- **Cambiar WhatsApp, Instagram o el monto de envío gratis:** `config.js` → subirlo a GitHub.
- **Dominio propio (`bixi.com.ar`):** compralo en nic.ar → Vercel → *Settings* → *Domains* → seguí las instrucciones.
