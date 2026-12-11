// Ayudante para hablar con Supabase desde el servidor (Vercel).
// Usa la service_role key, que solo existe como variable de entorno en Vercel.

async function supabase(ruta, opciones = {}) {
  const url = process.env.SUPABASE_URL;
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !clave) throw new Error("Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en Vercel");

  const r = await fetch(`${url}/rest/v1/${ruta}`, {
    ...opciones,
    headers: {
      apikey: clave,
      Authorization: `Bearer ${clave}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(opciones.headers || {}),
    },
  });
  const texto = await r.text();
  const datos = texto ? JSON.parse(texto) : null;
  if (!r.ok) throw new Error(`Supabase ${r.status}: ${texto}`);
  return datos;
}

module.exports = { supabase };
