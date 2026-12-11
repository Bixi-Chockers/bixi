/* =========================================================
   BIXI — CONFIGURACIÓN
   Completá estos datos siguiendo GUIA.md.
   (La "anon key" de Supabase es pública: puede ir acá sin problema.
    La "service_role key" y el token de Mercado Pago NUNCA van acá:
    se cargan en Vercel como variables de entorno.)
   ========================================================= */

const CONFIG = {
  // Supabase > Project Settings > API
  supabaseUrl: "https://bklnuuzusubprbnyvcuc.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJrbG51dXp1c3VicHJibnl2Y3VjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5NDk2ODIsImV4cCI6MjExMjUyNTY4Mn0.Fpsaj9774wRzrKAxmPVFxRzYMwpogazbjiwqIR77tfw",

  // true cuando ya cargaste MP_ACCESS_TOKEN en Vercel.
  // Mientras sea false, "Finalizar compra" manda el pedido por WhatsApp.
  pagosOnline: false,

  // Tu WhatsApp con código de país, sin + ni espacios (ej: 5491112345678)
  whatsapp: "5490000000000",
  // Tu usuario de Instagram, sin @
  instagram: "bixi.accesorios",
  // Envío gratis desde este monto
  envioGratisDesde: 30000,
};
