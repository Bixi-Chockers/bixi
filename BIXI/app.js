/* Lógica de la tienda BIXI.
   Productos: se leen de Supabase (o de productos.js si todavía no está conectado).
   Datos de contacto y claves: config.js */

const $ = (sel) => document.querySelector(sel);
const precio = (n) => "$" + Number(n).toLocaleString("es-AR");
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const supabaseListo = Boolean(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey && window.supabase);
const db = supabaseListo ? window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey) : null;

let PRODUCTOS = [];
let errorDeCarga = false;

/* ---------- Dibujos de muestra (cuando un producto no tiene foto) ---------- */
const ORO = "#FD8C0A";
const DIBUJOS = {
  Collares: `<path d="M45 40 Q100 160 155 40" fill="none" stroke="${ORO}" stroke-width="6" stroke-dasharray="10 5"/>
         <path d="M100 128 l-14 -14 a9 9 0 0 1 14 -11 a9 9 0 0 1 14 11 z" fill="#F8007A"/>`,
  Chokers: `<path d="M48 80 Q100 130 152 80" fill="none" stroke="${ORO}" stroke-width="9" stroke-dasharray="14 6"/>
         <circle cx="100" cy="118" r="8" fill="#F8007A"/>`,
};
function imagenDe(p) {
  if (p.imagen) return `<img src="${esc(p.imagen)}" alt="${esc(p.nombre)}" loading="lazy">`;
  const dibujo = DIBUJOS[p.categoria] || DIBUJOS.Collares;
  return `<svg viewBox="0 0 200 200" role="img" aria-label="${esc(p.nombre)}">${dibujo}</svg>`;
}

/* ---------- Carga de productos ---------- */
async function cargarProductos() {
  if (!db) {
    PRODUCTOS = PRODUCTOS_EJEMPLO;
    return;
  }
  const { data, error } = await db
    .from("productos")
    .select("id, nombre, categoria, precio, descripcion, imagen_url, stock, nuevo")
    .eq("activo", true)
    .order("orden")
    .order("id");
  if (error) {
    console.error(error);
    errorDeCarga = true;
    PRODUCTOS = [];
    return;
  }
  PRODUCTOS = data.map((p) => ({ ...p, imagen: p.imagen_url }));
}

/* ---------- Catálogo ---------- */
let filtroActual = "Todo";

function pintarFiltros() {
  const categorias = ["Todo", ...new Set(PRODUCTOS.map((p) => p.categoria))];
  $("#filtros").innerHTML = categorias
    .map((c) => `<button class="filtro ${c === filtroActual ? "activo" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`)
    .join("");
}

function pintarProductos() {
  const lista = filtroActual === "Todo" ? PRODUCTOS : PRODUCTOS.filter((p) => p.categoria === filtroActual);
  if (!lista.length) {
    const texto = errorDeCarga
      ? "No pudimos cargar los productos. Probá recargar la página."
      : "Pronto vas a ver nuestros productos acá ♥";
    $("#grilla").innerHTML = `<p class="mensaje-grilla">${texto}</p>`;
    return;
  }
  $("#grilla").innerHTML = lista
    .map((p) => {
      const etiqueta = !p.stock
        ? `<span class="etiqueta agotado">Agotado</span>`
        : p.nuevo ? `<span class="etiqueta">Nuevo</span>` : "";
      return `
      <article class="tarjeta">
        <button class="tarjeta-foto" data-ver="${p.id}" aria-label="Ver ${esc(p.nombre)} en grande">
          ${imagenDe(p)}${etiqueta}
          <span class="ver-grande">Ver más</span>
        </button>
        <div class="tarjeta-info">
          <span class="tarjeta-cat">${esc(p.categoria)}</span>
          <h3 class="tarjeta-nombre"><button class="link-nombre" data-ver="${p.id}">${esc(p.nombre)}</button></h3>
          <p class="tarjeta-desc">${esc(p.descripcion)}</p>
          <span class="tarjeta-precio">${precio(p.precio)}</span>
          <div class="tarjeta-acciones">
            <button class="btn btn-rosa" data-agregar="${p.id}" ${p.stock ? "" : "disabled"}>
              ${p.stock ? "Agregar al carrito" : "Sin stock"}
            </button>
          </div>
        </div>
      </article>`;
    })
    .join("");
}

$("#filtros").addEventListener("click", (e) => {
  const cat = e.target.dataset.cat;
  if (!cat) return;
  filtroActual = cat;
  pintarFiltros();
  pintarProductos();
});

$("#grilla").addEventListener("click", (e) => {
  const id = e.target.closest("[data-agregar]")?.dataset.agregar;
  if (id) return agregar(Number(id));
  const ver = e.target.closest("[data-ver]")?.dataset.ver;
  if (ver) abrirDetalle(Number(ver));
});

/* ---------- Vista grande del producto ---------- */
let productoAbierto = null;

function abrirDetalle(id) {
  const p = buscar(id);
  if (!p) return;
  productoAbierto = p;
  $("#detalleFoto").innerHTML = imagenDe(p);
  $("#detalleCategoria").textContent = p.categoria;
  $("#detalleNombre").textContent = p.nombre;
  $("#detallePrecio").textContent = precio(p.precio);
  $("#detalleDesc").textContent = p.descripcion || "";
  const boton = $("#detalleAgregar");
  boton.disabled = !p.stock;
  boton.textContent = p.stock ? "Agregar al carrito" : "Sin stock";
  const consulta = `¡Hola BIXI! Quería consultar por: ${p.nombre} (${precio(p.precio)})`;
  $("#detalleConsultar").href = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(consulta)}`;
  $("#detalle").hidden = false;
  $("#veloDetalle").classList.add("abierto");
  document.body.classList.add("sin-scroll");
  $("#cerrarDetalle").focus();
}

function cerrarDetalle() {
  if ($("#detalle").hidden) return;
  $("#detalle").hidden = true;
  $("#veloDetalle").classList.remove("abierto");
  document.body.classList.remove("sin-scroll");
  productoAbierto = null;
}

$("#cerrarDetalle").addEventListener("click", cerrarDetalle);
$("#veloDetalle").addEventListener("click", cerrarDetalle);
$("#detalleAgregar").addEventListener("click", () => {
  if (!productoAbierto) return;
  agregar(productoAbierto.id);
  cerrarDetalle();
});

/* ---------- Carrito (se guarda en el navegador) ---------- */
let carrito = [];
try { carrito = JSON.parse(localStorage.getItem("bixi-carrito")) || []; } catch { carrito = []; }
const guardar = () => { try { localStorage.setItem("bixi-carrito", JSON.stringify(carrito)); } catch {} };
const buscar = (id) => PRODUCTOS.find((p) => p.id === id);

function agregar(id) {
  const item = carrito.find((i) => i.id === id);
  item ? item.cant++ : carrito.push({ id, cant: 1 });
  guardar();
  pintarCarrito();
  avisar(`${buscar(id).nombre} se agregó al carrito ♥`);
}

function cambiar(id, delta) {
  const item = carrito.find((i) => i.id === id);
  if (!item) return;
  item.cant += delta;
  if (item.cant <= 0) carrito = carrito.filter((i) => i.id !== id);
  guardar();
  pintarCarrito();
}

function subtotal() {
  return carrito.reduce((s, i) => s + (buscar(i.id)?.precio || 0) * i.cant, 0);
}

function pintarCarrito() {
  carrito = carrito.filter((i) => buscar(i.id)?.stock);
  $("#contador").textContent = carrito.reduce((s, i) => s + i.cant, 0);

  if (!carrito.length) {
    $("#carritoItems").innerHTML = `<p class="carrito-vacio">Tu carrito está vacío.<br>¡Elegí algo lindo!</p>`;
  } else {
    $("#carritoItems").innerHTML = carrito
      .map((i) => {
        const p = buscar(i.id);
        return `
        <div class="item">
          <div class="item-foto">${imagenDe(p)}</div>
          <div>
            <div class="item-nombre">${esc(p.nombre)}</div>
            <div class="item-precio">${precio(p.precio)}</div>
            <div class="cantidad">
              <button data-menos="${p.id}" aria-label="Quitar uno">−</button>
              <span>${i.cant}</span>
              <button data-mas="${p.id}" aria-label="Agregar uno">+</button>
            </div>
          </div>
          <button class="quitar" data-quitar="${p.id}">Quitar</button>
        </div>`;
      })
      .join("");
  }

  const total = subtotal();
  $("#subtotal").textContent = precio(total);
  const falta = CONFIG.envioGratisDesde - total;
  $("#notaEnvio").textContent = !total ? ""
    : falta > 0 ? `Te faltan ${precio(falta)} para el envío gratis` : "¡Tenés envío gratis! ♥";
  $("#pagar").disabled = !carrito.length;
  $("#pedirWhatsapp").classList.toggle("inactivo", !carrito.length);
  $("#pedirWhatsapp").href = linkPedido();
}

$("#carritoItems").addEventListener("click", (e) => {
  const d = e.target.dataset;
  if (d.mas) cambiar(Number(d.mas), 1);
  if (d.menos) cambiar(Number(d.menos), -1);
  if (d.quitar) cambiar(Number(d.quitar), -Infinity);
});

/* ---------- Finalizar compra ---------- */
function linkPedido() {
  const lineas = carrito.map((i) => {
    const p = buscar(i.id);
    return `• ${i.cant} x ${p.nombre} — ${precio(p.precio * i.cant)}`;
  });
  const mensaje = `¡Hola BIXI! Quiero hacer este pedido:\n\n${lineas.join("\n")}\n\nTotal: ${precio(subtotal())}`;
  return `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(mensaje)}`;
}

// Pago con Mercado Pago: el servidor (api/crear-pago.js) recalcula los precios
// desde Supabase, así nadie puede cambiar el precio desde el navegador.
$("#pagar").addEventListener("click", async () => {
  const boton = $("#pagar");
  boton.disabled = true;
  boton.textContent = "Preparando el pago…";
  try {
    const r = await fetch("/api/crear-pago", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: carrito }),
    });
    const datos = await r.json();
    if (!r.ok || !datos.url) throw new Error(datos.error || "Error al crear el pago");
    location.href = datos.url;
  } catch (err) {
    console.error(err);
    avisar("No pudimos iniciar el pago. Probá de nuevo o pedí por WhatsApp.");
    boton.disabled = false;
    boton.textContent = "Pagar con Mercado Pago";
  }
});

function configurarBotonesDeCompra() {
  const wa = $("#pedirWhatsapp");
  if (CONFIG.pagosOnline) {
    $("#pagar").hidden = false;
    wa.className = "btn btn-borde btn-ancho";
    wa.textContent = "Prefiero coordinar por WhatsApp";
    $("#notaPago").textContent = "Pagá con tarjeta, débito o dinero en cuenta de forma segura.";
  } else {
    $("#pagar").hidden = true;
    wa.className = "btn btn-rosa btn-ancho";
    wa.textContent = "Finalizar compra por WhatsApp";
    $("#notaPago").textContent = "Te enviamos el link de pago de Mercado Pago por WhatsApp para confirmar tu pedido.";
  }
}

/* Vuelta desde Mercado Pago */
function revisarVueltaDePago() {
  const estado = new URLSearchParams(location.search).get("pago");
  if (!estado) return;
  if (estado === "ok") {
    carrito = [];
    guardar();
    avisar("¡Gracias por tu compra! Te vamos a contactar para el envío ♥");
  } else if (estado === "pendiente") {
    avisar("Tu pago quedó pendiente. Te avisamos cuando se acredite.");
  } else {
    avisar("El pago no se completó. Podés intentar de nuevo.");
  }
  history.replaceState(null, "", location.pathname);
}

/* ---------- Abrir / cerrar carrito ---------- */
const abrir = () => { $("#carrito").classList.add("abierto"); $("#velo").classList.add("abierto"); };
const cerrar = () => { $("#carrito").classList.remove("abierto"); $("#velo").classList.remove("abierto"); };
$("#abrirCarrito").addEventListener("click", abrir);
$("#cerrarCarrito").addEventListener("click", cerrar);
$("#velo").addEventListener("click", cerrar);
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  cerrarDetalle();
  cerrar();
});

/* ---------- Aviso ---------- */
let tAviso;
function avisar(texto) {
  const el = $("#aviso");
  el.textContent = texto;
  el.classList.add("visible");
  clearTimeout(tAviso);
  tAviso = setTimeout(() => el.classList.remove("visible"), 3500);
}

/* ---------- Inicio ---------- */
// Muestra un número de WhatsApp lindo: 5493815830479 -> 381 583-0479
const numeroLindo = (n) => n.replace(/^549/, "").replace(/^(\d{3})(\d{3})(\d+)$/, "$1 $2-$3");
$("#linkWhatsapp").href = `https://wa.me/${CONFIG.whatsapp}`;
$("#linkWhatsapp").textContent = `WhatsApp ${numeroLindo(CONFIG.whatsapp)}`;
if (CONFIG.whatsapp2) {
  const otro = $("#linkWhatsapp").cloneNode();
  otro.removeAttribute("id");
  otro.href = `https://wa.me/${CONFIG.whatsapp2}`;
  otro.textContent = `WhatsApp ${numeroLindo(CONFIG.whatsapp2)}`;
  $("#linkWhatsapp").after(otro);
}
$("#linkInstagram").href = `https://instagram.com/${CONFIG.instagram}`;
$("#linkInstagram").textContent = `Instagram @${CONFIG.instagram}`;
$("#anio").textContent = new Date().getFullYear();
configurarBotonesDeCompra();

(async () => {
  $("#grilla").innerHTML = `<p class="mensaje-grilla">Cargando productos…</p>`;
  await cargarProductos();
  pintarFiltros();
  pintarProductos();
  pintarCarrito();
  revisarVueltaDePago();
})();
