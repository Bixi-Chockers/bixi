// POST /api/crear-pago
// Recibe el carrito ({ items: [{ id, cant }] }), toma los precios REALES de Supabase,
// guarda el pedido y crea el pago en Mercado Pago (Checkout Pro).
// Devuelve { url } para mandar al cliente a pagar.

const { supabase } = require("./_supabase");

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Método no permitido" });

  try {
    const token = process.env.MP_ACCESS_TOKEN;
    if (!token) return res.status(500).json({ error: "Falta MP_ACCESS_TOKEN en Vercel" });

    // 1. Validar el carrito
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const pedidos = Array.isArray(body.items) ? body.items : [];
    const items = pedidos
      .map((i) => ({ id: Number(i.id), cant: Math.floor(Number(i.cant)) }))
      .filter((i) => Number.isInteger(i.id) && i.cant >= 1 && i.cant <= 20);
    if (!items.length || items.length > 30) return res.status(400).json({ error: "Carrito vacío o inválido" });

    // 2. Buscar precios y stock en Supabase (nunca confiar en el precio del navegador)
    const ids = [...new Set(items.map((i) => i.id))].join(",");
    const productos = await supabase(`productos?select=id,nombre,precio,stock,activo&id=in.(${ids})`);
    const lineas = [];
    for (const i of items) {
      const p = productos.find((x) => x.id === i.id);
      if (!p || !p.activo || !p.stock) {
        return res.status(409).json({ error: `Un producto ya no está disponible${p ? `: ${p.nombre}` : ""}` });
      }
      lineas.push({ id: p.id, nombre: p.nombre, precio: p.precio, cant: i.cant });
    }
    const total = lineas.reduce((s, l) => s + l.precio * l.cant, 0);

    // 3. Guardar el pedido como "pendiente"
    const [pedido] = await supabase("pedidos", {
      method: "POST",
      body: JSON.stringify({ items: lineas, total, estado: "pendiente" }),
    });

    // 4. Crear la preferencia de pago en Mercado Pago
    const sitio = process.env.SITE_URL || `https://${req.headers.host}`;
    const r = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "X-Idempotency-Key": pedido.id,
      },
      body: JSON.stringify({
        items: lineas.map((l) => ({
          id: String(l.id),
          title: l.nombre,
          quantity: l.cant,
          unit_price: l.precio,
          currency_id: "ARS",
        })),
        external_reference: pedido.id,
        statement_descriptor: "BIXI",
        back_urls: {
          success: `${sitio}/?pago=ok`,
          pending: `${sitio}/?pago=pendiente`,
          failure: `${sitio}/?pago=error`,
        },
        auto_return: "approved",
        notification_url: `${sitio}/api/webhook-mp`,
      }),
    });
    const pref = await r.json();
    if (!r.ok) throw new Error(`Mercado Pago ${r.status}: ${JSON.stringify(pref)}`);

    await supabase(`pedidos?id=eq.${pedido.id}`, {
      method: "PATCH",
      body: JSON.stringify({ mp_preferencia: pref.id }),
    });

    return res.status(200).json({ url: pref.init_point });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "No se pudo crear el pago" });
  }
};
