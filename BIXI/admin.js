/* Panel de administración de BIXI: productos, fotos y pedidos (Supabase). */

const $ = (sel) => document.querySelector(sel);
const precio = (n) => "$" + Number(n).toLocaleString("es-AR");
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let tAviso;
function avisar(texto) {
  $("#aviso").textContent = texto;
  $("#aviso").classList.add("visible");
  clearTimeout(tAviso);
  tAviso = setTimeout(() => $("#aviso").classList.remove("visible"), 3000);
}

if (!CONFIG.supabaseUrl || !CONFIG.supabaseAnonKey || !window.supabase) {
  $("#sinConfig").hidden = false;
  throw new Error("Supabase sin configurar");
}

const db = window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey);
let productos = [];
let editando = null;   // producto que se está editando (null = nuevo)
let fotoNueva = null;  // archivo elegido en el formulario

/* ---------- Sesión ---------- */
async function mostrarSegunSesion() {
  const { data: { session } } = await db.auth.getSession();
  const logueado = Boolean(session);
  $("#login").hidden = logueado;
  $("#contenido").hidden = !logueado;
  $("#salir").hidden = !logueado;
  if (logueado) cargarProductos();
}

$("#formLogin").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("#errorLogin").textContent = "";
  const { error } = await db.auth.signInWithPassword({
    email: $("#email").value.trim(),
    password: $("#clave").value,
  });
  if (error) {
    $("#errorLogin").textContent = "Email o contraseña incorrectos.";
    return;
  }
  $("#clave").value = "";
  mostrarSegunSesion();
});

$("#salir").addEventListener("click", async () => {
  await db.auth.signOut();
  mostrarSegunSesion();
});

/* ---------- Pestañas ---------- */
document.querySelector(".pestanas").addEventListener("click", (e) => {
  const tab = e.target.dataset.tab;
  if (!tab) return;
  document.querySelectorAll(".pestana").forEach((b) => b.classList.toggle("activa", b.dataset.tab === tab));
  $("#tabProductos").hidden = tab !== "productos";
  $("#tabPedidos").hidden = tab !== "pedidos";
  if (tab === "pedidos") cargarPedidos();
});

/* ---------- Productos ---------- */
async function cargarProductos() {
  const { data, error } = await db.from("productos").select("*").order("orden").order("id");
  if (error) {
    $("#listaProductos").innerHTML = `<tr><td colspan="6" class="vacio">No se pudieron cargar los productos: ${esc(error.message)}</td></tr>`;
    return;
  }
  productos = data;
  if (!productos.length) {
    $("#listaProductos").innerHTML = `<tr><td colspan="6" class="vacio">Todavía no hay productos. Tocá "+ Nuevo producto".</td></tr>`;
    return;
  }
  $("#listaProductos").innerHTML = productos
    .map((p) => `
      <tr>
        <td><div class="miniatura">${p.imagen_url ? `<img src="${esc(p.imagen_url)}" alt="">` : ""}</div></td>
        <td><strong>${esc(p.nombre)}</strong></td>
        <td>${esc(p.categoria)}</td>
        <td class="num">${precio(p.precio)}</td>
        <td>
          ${p.stock ? `<span class="chip ok">Con stock</span>` : `<span class="chip no">Agotado</span>`}
          ${p.activo ? "" : `<span class="chip oculto">Oculto</span>`}
          ${p.nuevo ? `<span class="chip nuevo">Nuevo</span>` : ""}
        </td>
        <td><div class="acciones-fila">
          <button data-editar="${p.id}">Editar</button>
          <button class="borrar" data-borrar="${p.id}">Borrar</button>
        </div></td>
      </tr>`)
    .join("");
}

$("#listaProductos").addEventListener("click", async (e) => {
  const idEditar = e.target.dataset.editar;
  const idBorrar = e.target.dataset.borrar;
  if (idEditar) abrirEditor(productos.find((p) => p.id === Number(idEditar)));
  if (idBorrar) {
    const boton = e.target;
    // Confirmación en dos toques (sin ventanas emergentes)
    if (boton.dataset.confirmar !== "si") {
      boton.dataset.confirmar = "si";
      boton.textContent = "¿Seguro?";
      setTimeout(() => { boton.dataset.confirmar = ""; boton.textContent = "Borrar"; }, 3000);
      return;
    }
    const { error } = await db.from("productos").delete().eq("id", Number(idBorrar));
    if (error) return avisar("No se pudo borrar: " + error.message);
    avisar("Producto borrado");
    cargarProductos();
  }
});

/* ---------- Editor ---------- */
function abrirEditor(p = null) {
  editando = p;
  fotoNueva = null;
  $("#editorTitulo").textContent = p ? "Editar producto" : "Nuevo producto";
  $("#pNombre").value = p?.nombre ?? "";
  $("#pCategoria").value = p?.categoria ?? "Collares";
  $("#pPrecio").value = p?.precio ?? "";
  $("#pDescripcion").value = p?.descripcion ?? "";
  $("#pOrden").value = p?.orden ?? productos.length + 1;
  $("#pStock").checked = p?.stock ?? true;
  $("#pNuevo").checked = p?.nuevo ?? false;
  $("#pActivo").checked = p?.activo ?? true;
  $("#pFoto").value = "";
  $("#errorProducto").textContent = "";
  mostrarFoto(p?.imagen_url);
  $("#editor").classList.add("abierto");
  $("#velo").classList.add("abierto");
}

function cerrarEditor() {
  $("#editor").classList.remove("abierto");
  $("#velo").classList.remove("abierto");
}

function mostrarFoto(url) {
  $("#fotoPrevia").innerHTML = url ? `<img src="${esc(url)}" alt="">` : `<span>Sin foto</span>`;
}

$("#nuevo").addEventListener("click", () => abrirEditor());
$("#cerrarEditor").addEventListener("click", cerrarEditor);
$("#velo").addEventListener("click", cerrarEditor);
document.addEventListener("keydown", (e) => e.key === "Escape" && cerrarEditor());

$("#pFoto").addEventListener("change", (e) => {
  fotoNueva = e.target.files[0] || null;
  if (fotoNueva) mostrarFoto(URL.createObjectURL(fotoNueva));
});

async function subirFoto(archivo) {
  const ext = (archivo.name.split(".").pop() || "jpg").toLowerCase();
  const ruta = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await db.storage.from("productos").upload(ruta, archivo, { cacheControl: "31536000" });
  if (error) throw error;
  return db.storage.from("productos").getPublicUrl(ruta).data.publicUrl;
}

$("#formProducto").addEventListener("submit", async (e) => {
  e.preventDefault();
  const boton = $("#guardar");
  boton.disabled = true;
  boton.textContent = "Guardando…";
  $("#errorProducto").textContent = "";
  try {
    let imagen_url = editando?.imagen_url ?? "";
    if (fotoNueva) imagen_url = await subirFoto(fotoNueva);

    const datos = {
      nombre: $("#pNombre").value.trim(),
      categoria: $("#pCategoria").value.trim(),
      precio: Math.round(Number($("#pPrecio").value)),
      descripcion: $("#pDescripcion").value.trim(),
      orden: Number($("#pOrden").value) || 0,
      stock: $("#pStock").checked,
      nuevo: $("#pNuevo").checked,
      activo: $("#pActivo").checked,
      imagen_url,
    };

    const { error } = editando
      ? await db.from("productos").update(datos).eq("id", editando.id)
      : await db.from("productos").insert(datos);
    if (error) throw error;

    cerrarEditor();
    avisar(editando ? "Cambios guardados" : "Producto creado");
    cargarProductos();
  } catch (err) {
    console.error(err);
    $("#errorProducto").textContent = "No se pudo guardar: " + (err.message || err);
  } finally {
    boton.disabled = false;
    boton.textContent = "Guardar";
  }
});

/* ---------- Pedidos ---------- */
const ESTADOS = { pagado: "ok", pendiente: "", rechazado: "no" };

async function cargarPedidos() {
  const { data, error } = await db.from("pedidos").select("*").order("creado_en", { ascending: false }).limit(100);
  if (error) {
    $("#listaPedidos").innerHTML = `<tr><td colspan="4" class="vacio">No se pudieron cargar los pedidos: ${esc(error.message)}</td></tr>`;
    return;
  }
  if (!data.length) {
    $("#listaPedidos").innerHTML = `<tr><td colspan="4" class="vacio">Todavía no hay pedidos pagados online.</td></tr>`;
    return;
  }
  $("#listaPedidos").innerHTML = data
    .map((p) => `
      <tr>
        <td class="num">${new Date(p.creado_en).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" })}</td>
        <td>${p.items.map((i) => `${i.cant} × ${esc(i.nombre)}`).join("<br>")}
          ${p.comprador?.email ? `<br><small>${esc(p.comprador.email)}</small>` : ""}</td>
        <td class="num">${precio(p.total)}</td>
        <td><span class="chip ${ESTADOS[p.estado] ?? ""}">${esc(p.estado)}</span></td>
      </tr>`)
    .join("");
}

db.auth.onAuthStateChange(() => {});
mostrarSegunSesion();
