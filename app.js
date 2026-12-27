const $ = (s) => document.querySelector(s);
const EMOJIS = ["🔥", "👍", "🧌"];
const online = Boolean(CONFIG.supabaseUrl && CONFIG.supabaseKey);
const audio = $("#audio");

let usuario = null;          // { id, nombre }
let actual = 0;              // canción seleccionada
let datos = { comentarios: [], reacciones: [] };
let errorRed = "";

// ---------- Guardado local ----------
const leer = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2);

// ---------- Base de datos (Supabase o modo prueba) ----------
async function api(ruta, opciones = {}) {
  const r = await fetch(`${CONFIG.supabaseUrl}/rest/v1/${ruta}`, {
    ...opciones,
    headers: {
      apikey: CONFIG.supabaseKey,
      Authorization: `Bearer ${CONFIG.supabaseKey}`,
      "Content-Type": "application/json",
    },
  });
  if (!r.ok) throw new Error(r.status);
  return opciones.method ? null : r.json();
}

async function cargar() {
  try {
    if (online) {
      const [comentarios, reacciones] = await Promise.all([
        api("comentarios?select=*&order=creado.desc&limit=1000"),
        api("reacciones?select=*&limit=10000"),
      ]);
      datos = { comentarios: comentarios.reverse(), reacciones };
    } else {
      datos = leer("unfinished-datos") || { comentarios: [], reacciones: [] };
    }
    errorRed = "";
  } catch {
    errorRed = "No se pudo conectar. Reintentando…";
  }
  pintarLista();
  pintarSocial();
}

async function comentar(cancion, texto) {
  const fila = { cancion, nombre: usuario.nombre, texto };
  if (online) await api("comentarios", { method: "POST", body: JSON.stringify(fila) });
  else { datos.comentarios.push(fila); guardar("unfinished-datos", datos); }
}

async function reaccionar(cancion, emoji) {
  const mia = (r) => r.cancion === cancion && r.emoji === emoji && r.usuario === usuario.id;
  const existe = datos.reacciones.some(mia);
  if (online) {
    const filtro = new URLSearchParams({ cancion: `eq.${cancion}`, emoji: `eq.${emoji}`, usuario: `eq.${usuario.id}` });
    if (existe) await api(`reacciones?${filtro}`, { method: "DELETE" });
    else await api("reacciones", { method: "POST", body: JSON.stringify({ cancion, emoji, usuario: usuario.id }) });
  } else {
    datos.reacciones = existe ? datos.reacciones.filter((r) => !mia(r))
                              : [...datos.reacciones, { cancion, emoji, usuario: usuario.id }];
    guardar("unfinished-datos", datos);
  }
}

// ---------- Pintar ----------
const cuenta = (c, e) => datos.reacciones.filter((r) => r.cancion === c && r.emoji === e).length;

function pintarLista() {
  $("#canciones").replaceChildren(...CONFIG.canciones.map((c, i) => {
    const li = document.createElement("li");
    li.className = i === actual ? "sel" : "";
    li.tabIndex = 0;
    const nombre = document.createElement("span");
    nombre.textContent = `🎵 ${c.titulo}`;
    const total = document.createElement("span");
    total.textContent = EMOJIS.filter((e) => cuenta(c.id, e)).map((e) => `${e}${cuenta(c.id, e)}`).join(" ");
    li.append(nombre, total);
    li.onclick = () => elegir(i, true);
    li.onkeydown = (ev) => { if (ev.key === "Enter") elegir(i, true); };
    return li;
  }));
}

// El panel se crea una vez por canción, así no se borra lo que estás escribiendo.
function crearDetalle() {
  const c = CONFIG.canciones[actual];
  $("#detalle").innerHTML = `
    <h2></h2>
    <div class="reacciones"></div>
    <div class="comentarios"></div>
    <div class="error"></div>
    <form>
      <textarea rows="2" maxlength="300" placeholder="Escribe tu opinión…" required></textarea>
      <button>Enviar</button>
    </form>`;
  $("#detalle h2").textContent = c.titulo;
  const panel = $("#detalle");
  panel.classList.remove("cambio"); void panel.offsetWidth; panel.classList.add("cambio");
  $("#detalle form").onsubmit = async (ev) => {
    ev.preventDefault();
    const caja = ev.target.querySelector("textarea");
    const boton = ev.target.querySelector("button");
    const texto = caja.value.trim();
    if (!texto) return;
    boton.disabled = true;
    try { await comentar(c.id, texto); caja.value = ""; await cargar(); $("#detalle .comentario:last-child")?.classList.add("nuevo"); }
    catch { errorRed = "No se pudo enviar. Intenta otra vez."; pintarSocial(); }
    boton.disabled = false;
  };
  pintarSocial();
}

function pintarSocial() {
  const c = CONFIG.canciones[actual];
  if (!$("#detalle .reacciones")) return;
  $("#detalle .error").textContent = errorRed;

  $("#detalle .reacciones").replaceChildren(...EMOJIS.map((e) => {
    const b = document.createElement("button");
    b.textContent = `${e} ${cuenta(c.id, e)}`;
    b.className = datos.reacciones.some((r) => r.cancion === c.id && r.emoji === e && r.usuario === usuario.id) ? "on" : "";
    b.onclick = async () => {
      b.disabled = true;
      try { await reaccionar(c.id, e); } catch { /* cargar() muestra el estado real */ }
      await cargar();
      $("#detalle .reacciones").children[EMOJIS.indexOf(e)].classList.add("pop");
    };
    return b;
  }));

  const lista = datos.comentarios.filter((m) => m.cancion === c.id).map((m) => {
    const d = document.createElement("div");
    d.className = "comentario";
    const autor = document.createElement("b");
    autor.textContent = m.nombre;                 // textContent: nadie puede inyectar código
    d.append(autor, m.texto);
    return d;
  });
  if (!lista.length) {
    const p = document.createElement("p");
    p.className = "vacio";
    p.textContent = "Sé la primera persona en opinar.";
    lista.push(p);
  }
  $("#detalle .comentarios").replaceChildren(...lista);
}

// ---------- Reproductor ----------
function elegir(i, sonar) {
  const total = CONFIG.canciones.length;
  actual = (i + total) % total;
  const c = CONFIG.canciones[actual];
  audio.src = c.archivo;
  $("#sonando").textContent = c.titulo;
  $("#barra").value = 0;
  $("#t1").textContent = $("#t2").textContent = "0:00";
  pintarLista();
  crearDetalle();
  if (sonar) audio.play().catch(() => {});
}

const tiempo = (s) => isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00";
$("#play").onclick = () => audio.paused ? audio.play().catch(() => {}) : audio.pause();
$("#ant").onclick = () => elegir(actual - 1, true);
$("#sig").onclick = () => elegir(actual + 1, true);
audio.onplay = () => ($("#play").textContent = "⏸");
audio.onpause = () => ($("#play").textContent = "▶");
audio.onended = () => elegir(actual + 1, true);
audio.onerror = () => ($("#sonando").textContent = "Falta el archivo de audio");
audio.onloadedmetadata = () => ($("#t2").textContent = tiempo(audio.duration));
audio.ontimeupdate = () => {
  $("#t1").textContent = tiempo(audio.currentTime);
  $("#barra").value = (audio.currentTime / audio.duration) * 100 || 0;
};
$("#barra").oninput = (e) => { if (audio.duration) audio.currentTime = (e.target.value / 100) * audio.duration; };

// ---------- Ventana (animaciones) ----------
const ventana = $("#ventana");
const quieto = matchMedia("(prefers-reduced-motion: reduce)");
let animacion = null;

// Anima la ventana desde/hacia un punto de la pantalla
function mover(destino, abriendo) {
  animacion?.cancel();
  if (quieto.matches) return null;
  const v = ventana.getBoundingClientRect();
  const dx = destino.x - (v.left + v.width / 2), dy = destino.y - (v.top + v.height / 2);
  const chico = { translate: `${dx}px ${dy}px`, scale: "0.08", opacity: 0 };
  const grande = { translate: "0px 0px", scale: "1", opacity: 1 };
  animacion = ventana.animate(abriendo ? [chico, grande] : [grande, chico],
    { duration: 380, easing: "cubic-bezier(.2,.8,.2,1)", fill: abriendo ? "none" : "forwards" });
  return animacion;
}
const centroCarpeta = () => {
  const r = $("#carpeta").getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};
const abajo = () => ({ x: innerWidth / 2, y: innerHeight });

let minimizada = false;
function abrir() {
  if (!ventana.hidden && animacion?.playState !== "running") return;
  ventana.hidden = false;
  mover(minimizada ? abajo() : centroCarpeta(), true);
  minimizada = false;
}
function ocultar(destino) {
  if (ventana.hidden) return;
  const a = mover(destino, false);
  if (!a) { ventana.hidden = true; return; }
  a.onfinish = () => { ventana.hidden = true; a.cancel(); };
}
const cerrar = () => { audio.pause(); ocultar(centroCarpeta()); };
const minimizar = () => { if (!ventana.hidden) { minimizada = true; ocultar(abajo()); } };  // la música sigue
const maximizar = () => { abrir(); ventana.classList.toggle("max"); };

const carpeta = $("#carpeta");
carpeta.onclick = (e) => {
  // Con mouse: un clic selecciona, doble clic abre. Con dedo o teclado: un toque abre.
  if (e.detail === 0 || e.detail >= 2 || matchMedia("(pointer: coarse)").matches) abrir();
  carpeta.classList.add("sel");
};
$(".rojo").onclick = cerrar;
$(".amarillo").onclick = minimizar;
$(".verde").onclick = maximizar;
$(".titulo").ondblclick = (e) => { if (!e.target.closest(".semaforo")) maximizar(); };

// ---------- Menús ----------
let temporizador;
function avisar(texto) {
  const a = $("#aviso");
  a.textContent = texto;
  a.hidden = false;
  clearTimeout(temporizador);
  temporizador = setTimeout(() => (a.hidden = true), 4500);
}
const salir = () => { audio.pause(); location.reload(); };
const MENUS = {
  "●": [["Acerca de este álbum", () => avisar(`${CONFIG.album}\n${CONFIG.artista}\n${CONFIG.canciones.length} canciones`)], ["Cerrar sesión", salir]],
  "Archivo": [["Abrir carpeta", abrir], ["Cerrar ventana", cerrar]],
  "Edición": [
    ["Escribir un comentario", () => { abrir(); $("#detalle textarea").focus(); }],
    ["Copiar nombre de la canción", () => navigator.clipboard?.writeText(CONFIG.canciones[actual].titulo)
      .then(() => avisar("Nombre copiado"), () => avisar("No se pudo copiar"))],
  ],
  "Visualización": [["Pantalla completa de la ventana", maximizar]],
  "Ir": [["Reproducir / Pausar", () => $("#play").click()], ["Canción anterior", () => elegir(actual - 1, true)], ["Canción siguiente", () => elegir(actual + 1, true)]],
  "Ventana": [["Minimizar", minimizar], ["Mostrar ventana", abrir]],
  "Ayuda": [["¿Cómo funciona?", () => avisar("Abre la carpeta, toca una canción para escucharla, reacciona y deja tu opinión.")]],
};
const cerrarMenus = () => document.querySelectorAll(".menu-grupo").forEach((g) => {
  g.classList.remove("abierto");
  g.querySelector(".desplegable")?.remove();
});
$("#menus").append(...Object.entries(MENUS).map(([nombre, opciones]) => {
  const grupo = document.createElement("div");
  grupo.className = "menu-grupo";
  const boton = document.createElement("button");
  boton.className = nombre === "●" ? "menu fijo" : "menu";
  boton.textContent = nombre;
  boton.onclick = (e) => {
    e.stopPropagation();
    const abierto = grupo.classList.contains("abierto");
    cerrarMenus();
    if (abierto) return;
    const lista = document.createElement("div");
    lista.className = "desplegable";
    lista.append(...opciones.map(([texto, accion]) => {
      const o = document.createElement("button");
      o.textContent = texto;
      o.onclick = (ev) => { ev.stopPropagation(); cerrarMenus(); accion(); };
      return o;
    }));
    grupo.classList.add("abierto");
    grupo.append(lista);
  };
  grupo.append(boton);
  return grupo;
}));
document.addEventListener("click", cerrarMenus);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") cerrarMenus();
  if (e.code === "Space" && usuario && !e.target.closest("input, textarea, button, li")) { e.preventDefault(); $("#play").click(); }
});

function entrar(u) {
  usuario = u;
  $("#usuario").textContent = u.nombre;
  const mostrar = () => { $("#login").hidden = true; $("#escritorio").hidden = false; };
  if (quieto.matches) mostrar();
  else { $("#login").classList.add("saliendo"); setTimeout(mostrar, 350); }
  elegir(0, false);
  cargar();
}

$("#loginForm").onsubmit = async (ev) => {
  ev.preventDefault();
  const nombre = $("#nombre").value.trim();
  if (!nombre) return;
  const u = { id: leer("unfinished-usuario")?.id || nuevoId(), nombre };
  guardar("unfinished-usuario", u);
  // Registro de quién entró (si falla, la persona entra igual)
  if (online) api("visitas", { method: "POST", body: JSON.stringify({ nombre }) }).catch(() => {});
  entrar(u);
};
$("#salir").onclick = salir;

const reloj = () => ($("#reloj").textContent = new Date().toLocaleString("es", { weekday: "short", hour: "2-digit", minute: "2-digit" }));
reloj();
setInterval(reloj, 10000);
setInterval(() => { if (usuario && online) cargar(); }, 8000);

$("#loginAlbum").textContent = CONFIG.album;
document.title = `${CONFIG.album} · ${CONFIG.artista}`;
$("#nombreCarpeta").textContent = $("#tituloVentana").textContent = CONFIG.carpeta;
$("#nombre").value = leer("unfinished-usuario")?.nombre || "";
