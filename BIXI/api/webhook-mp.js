// /api/webhook-mp
// Mercado Pago avisa acá cuando cambia un pago. Para no creerle a cualquiera,
// volvemos a consultar el pago directamente a Mercado Pago con nuestro token
// y recién ahí actualizamos el pedido en Supabase.

const { supabase } = require("./_supabase");

const ESTADOS = {
  approved: "pagado",
  rejected: "rechazado",
  cancelled: "rechazado",
  refunded: "rechazado",
  charged_back: "rechazado",
};

module.exports = async (req, res) => {
  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
    const tipo = body.type || req.query.type || req.query.topic;
    const pagoId = body?.data?.id || req.query["data.id"] || req.query.id;

    if (tipo !== "payment" || !pagoId) return res.status(200).send("ignorado");

    const r = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(pagoId)}`, {
      headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}` },
    });
    if (!r.ok) return res.status(200).send("pago no encontrado");
    const pago = await r.json();

    const pedidoId = pago.external_reference;
    if (!pedidoId || !/^[0-9a-f-]{36}$/i.test(pedidoId)) return res.status(200).send("sin pedido");

    await supabase(`pedidos?id=eq.${pedidoId}`, {
      method: "PATCH",
      body: JSON.stringify({
        estado: ESTADOS[pago.status] || "pendiente",
        mp_pago: String(pago.id),
        comprador: {
          email: pago.payer?.email || null,
          nombre: [pago.payer?.first_name, pago.payer?.last_name].filter(Boolean).join(" ") || null,
        },
      }),
    });

    return res.status(200).send("ok");
  } catch (err) {
    console.error(err);
    return res.status(500).send("error");
  }
};
