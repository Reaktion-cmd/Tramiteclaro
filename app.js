/* ============================================================
   TrámiteClaro — Lógica de la aplicación
   ============================================================ */

let filtroTramite = "Todos";
let filtroDocumento = "Todos";
let terminoBusqueda = "";

const $ = (sel) => document.querySelector(sel);

/* ---------- Utilidades ---------- */
function normalizar(texto) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function categoriasDe(coleccion) {
  const set = new Set(["Todos"]);
  coleccion.forEach((t) => set.add(t.categoria));
  return [...set];
}

/* ---------- Pestañas ---------- */
document.querySelectorAll(".tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    $("#panel-" + btn.dataset.tab).classList.add("active");
  });
});

/* ---------- Render de tarjetas ---------- */
function crearTarjeta(item, coleccion) {
  const trad = fichaTraducida(item);
  const div = document.createElement("article");
  div.className = "card tarjeta";
  div.innerHTML = `
    <span class="cat">${T("cat." + item.categoria)}</span>
    <h3><span class="icono">${item.icono}</span> ${trad.nombre}</h3>
    <p>${enlazarURLs(trad.resumen || item.queEs.slice(0, 140) + "…")}</p>
  `;
  div.addEventListener("click", () => abrirFicha(item, coleccion));
  // Los enlaces internos de la tarjeta no deben abrir la ficha a la vez
  div.querySelectorAll("a").forEach((a) => {
    a.addEventListener("click", (e) => e.stopPropagation());
  });
  return div;
}

/* Búsqueda de sitio completo: título, resumen, categoría Y todo el contenido de la ficha.
   (Global para reutilizarla también en el chatbot.) */
function buscaEnContenido(obj) {
  let contenido = [obj.nombre, obj.resumen || obj.queEs, obj.categoria, obj.quien || ""];
  if (obj.pasos) contenido = contenido.concat(obj.pasos.map((p) => p.t + " " + p.d));
  if (obj.comoLeer) contenido = contenido.concat(obj.comoLeer);
  if (obj.alertas) contenido = contenido.concat(obj.alertas);
  if (obj.queHacer) contenido.push(obj.queHacer);
  if (obj.plazos) contenido.push(obj.plazos);
  return normalizar(contenido.join(" "));
}

function renderLista() {
  const q = normalizar(terminoBusqueda.trim());

  const tramites = TRAMITES.filter((t) => {
    const okCat = filtroTramite === "Todos" || t.categoria === filtroTramite;
    const okQ = !q || buscaEnContenido(t).includes(q);
    return okCat && okQ;
  });

  const documentos = DOCUMENTOS.filter((d) => {
    const okCat = filtroDocumento === "Todos" || d.categoria === filtroDocumento;
    const okQ = !q || buscaEnContenido(d).includes(q);
    return okCat && okQ;
  });

  const lt = $("#lista-tramites");
  const ld = $("#lista-documentos");
  lt.innerHTML = "";
  ld.innerHTML = "";

  if (tramites.length === 0) {
    lt.innerHTML = `<p class="hint">${T("buscar.sinresultados").replace("{q}", escHTML(terminoBusqueda))}</p>`;
  } else {
    tramites.forEach((t) => lt.appendChild(crearTarjeta(t, TRAMITES)));
  }
  if (documentos.length === 0) {
    ld.innerHTML = `<p class="hint">${T("buscar.sinresultados").replace("{q}", escHTML(terminoBusqueda))}</p>`;
  } else {
    documentos.forEach((d) => ld.appendChild(crearTarjeta(d, DOCUMENTOS)));
  }
}

function renderFiltros(coleccion, contenedorId, propiedadFiltro, onChange) {
  const cont = $(contenedorId);
  cont.innerHTML = "";
  categoriasDe(coleccion).forEach((cat) => {
    const chip = document.createElement("button");
    chip.className = "chip" + (cat === propiedadFiltro ? " active" : "");
    chip.textContent = cat === "Todos" ? T("cat.Todos") : T("cat." + cat);
    chip.addEventListener("click", () => {
      onChange(cat);
    });
    cont.appendChild(chip);
  });
}

/* ---------- Ficha detallada (modal) ---------- */
/* Detecta fichas con más de 6 meses sin revisión (item.actualizado = "AAAA-MM") */
function fichaAnticuada(item) {
  const partes = String(item.actualizado || "").split("-").map(Number);
  if (partes.length !== 2 || Number.isNaN(partes[0])) return false;
  const [anio, mes] = partes;
  const fecha = new Date(anio, mes - 1, 1);
  const hoy = new Date();
  const meses = (hoy.getFullYear() - fecha.getFullYear()) * 12 + (hoy.getMonth() - fecha.getMonth());
  return meses >= 6;
}

/* Convierte menciones de sitios oficiales dentro de un texto en enlaces clicables:
   acepta URLs completas (https://…) y dominios simples (registrocivil.cl, www.x.gob.cl, …).
   Primero escapa el HTML, usa tokens temporales para no re-procesar lo ya enlazado. */
function enlazarURLs(texto) {
  if (!texto) return texto;
  const tokens = [];
  let html = escHTML(texto).replace(/https?:\/\/[^\s<>«»"')]+/g, (m) => {
    tokens.push(`<a href="${m}" target="_blank" rel="noopener noreferrer">${m}</a>`);
    return `\u0000${tokens.length - 1}\u0000`;
  });
  html = html.replace(
    /(^|[\s(«“'"¿¡])(www\.[a-zA-Z0-9-]+\.[a-zA-Z0-9.-]+|(?:[a-zA-Z0-9-]+\.)+(?:cl|gob\.cl|com|app|dev|org|net)(?:\/[^\s<>«»"'.,;)]*)?)/g,
    (m, pre, dom) => {
      const url = "https://" + dom;
      return pre + `<a href="${url}" target="_blank" rel="noopener noreferrer">${dom}</a>`;
    }
  );
  return html.replace(/\u0000(\d+)\u0000/g, (_, i) => tokens[i]);
}

function abrirFicha(item, coleccion) {
  const esTramite = coleccion === TRAMITES;
  let html = `<span class="badge">${T("cat." + item.categoria)}</span> <span class="badge">${T("ficha.revisado")}: ${item.actualizado}</span>`;
  html += `<h2>${item.icono} ${item.nombre}</h2>`;
  html += `<p>${enlazarURLs(item.resumen || item.queEs)}</p>`;

  if (fichaAnticuada(item)) {
    html += `<div class="alerta">${T("ficha.anticuado")}</div>`;
  }
  if (IDIOMAS[idiomaActual].beta) {
    html += `<div class="alerta">${T("ficha.beta")}</div>`;
  }
  if (idiomaActual !== "es") {
    html += `<div class="dato">${T("ficha.detalle")}</div>`;
  }

  if (esTramite) {
    html += `<div class="dato"><strong>${T("ficha.quien")}</strong> ${enlazarURLs(item.quien)}</div>`;
    html += `<h3>${T("ficha.pasos")}</h3><ol class="pasos">`;
    item.pasos.forEach((p) => { html += `<li><strong>${enlazarURLs(p.t)}.</strong> ${enlazarURLs(p.d)}</li>`; });
    html += `</ol>`;
    html += `<div class="dato"><strong>${T("ficha.plazos")}</strong> ${enlazarURLs(item.plazos)}</div>`;
    html += `<div class="dato"><strong>${T("ficha.costo")}</strong> ${enlazarURLs(item.costo)}</div>`;
  } else {
    html += `<h3>${T("ficha.leer")}</h3><ul>`;
    item.comoLeer.forEach((p) => { html += `<li>${enlazarURLs(p)}</li>`; });
    html += `</ul>`;
    html += `<div class="dato"><strong>${T("ficha.plazos")}</strong> ${enlazarURLs(item.plazos)}</div>`;
    html += `<div class="dato"><strong>${T("ficha.quehacer")}</strong> ${enlazarURLs(item.queHacer)}</div>`;
  }

  html += `<h3>${T("ficha.alertas")}</h3><ul>`;
  item.alertas.forEach((a) => { html += `<li>${enlazarURLs(a)}</li>`; });
  html += `</ul>`;

  html += `<div class="alerta"><strong>${T("ficha.recuerda")}</strong> esta explicación es orientativa. Confirma siempre
  en las fuentes oficiales y, si el asunto es grave, consulta con un profesional.</div>`;

  html += `<div class="fuentes"><h3>${T("ficha.fuentes")}</h3>`;
  item.fuentes.forEach((f) => {
    html += `<div class="fuente-item">→ <a href="${f.u}" target="_blank" rel="noopener">${f.n}</a> — ${f.u}</div>`;
  });
  html += `</div>`;

  $("#modal-contenido").innerHTML = html;
  $("#modal-fondo").hidden = false;
  document.body.style.overflow = "hidden";
  document.body.classList.add("modal-abierto"); // usado por la hoja de impresión
}

function cerrarModal() {
  $("#modal-fondo").hidden = true;
  document.body.style.overflow = "";
  document.body.classList.remove("modal-abierto");
}
$("#btn-cerrar").addEventListener("click", cerrarModal);
$("#modal-fondo").addEventListener("click", (e) => { if (e.target === $("#modal-fondo")) cerrarModal(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") cerrarModal(); });

/* ---------- Filtros y búsqueda ---------- */
$("#buscar").addEventListener("input", (e) => {
  terminoBusqueda = e.target.value;
  renderLista();
});

function pintarFiltros() {
  renderFiltros(TRAMITES, "#filtros-tramites", filtroTramite, (cat) => { filtroTramite = cat; pintarFiltros(); renderLista(); });
  renderFiltros(DOCUMENTOS, "#filtros-documentos", filtroDocumento, (cat) => { filtroDocumento = cat; pintarFiltros(); renderLista(); });
}

/* ============================================================
   Analizador de texto
   ============================================================ */
function analizarTexto(texto) {
  const norm = normalizar(texto);
  const resultado = { tipos: [], montos: [], fechas: [], plazos: [], runs: [] };

  // Tipos probables
  ANALIZADOR.tipos.forEach((grupo) => {
    const hits = grupo.claves.filter((k) => norm.includes(normalizar(k)));
    if (hits.length >= 2 || (hits.length === 1 && ["citación", "notificación", "despido", "finiquito", "quiebra"].includes(hits[0]))) {
      resultado.tipos.push({ tipo: grupo.tipo, hits, ayuda: grupo.ayuda, docs: grupo.docs });
    }
  });

  // Montos en pesos: $1.234.567 o $ 250000
  const reMonto = /\$\s?\d[\d.,]*/g;
  let m;
  const vistos = new Set();
  while ((m = reMonto.exec(texto)) !== null) {
    const limpio = m[0].replace(/\s/g, "");
    if (!vistos.has(limpio)) { vistos.add(limpio); resultado.montos.push(limpio); }
    if (resultado.montos.length >= 8) break;
  }
  // Montos en UF
  const reUf = /(\d[\d.,]*)\s?(uf|UTM)/gi;
  while ((m = reUf.exec(texto)) !== null) {
    resultado.montos.push(m[0] + " (UF/UTM)");
    if (resultado.montos.length >= 12) break;
  }

  // Fechas: 12/03/2025, 12-03-25, 12 de marzo de 2025
  const reFechaNum = /\b\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}\b/g;
  while ((m = reFechaNum.exec(texto)) !== null) resultado.fechas.push(m[0]);
  const reFechaTxt = /\b\d{1,2}\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b(\s+de\s+\d{2,4})?/gi;
  while ((m = reFechaTxt.exec(texto)) !== null) resultado.fechas.push(m[0]);

  // Plazos: "plazo de X días", "dentro de X días hábiles", "no antes del ..."
  const rePlazo = /(?:plazo|dentro de|no antes de|antes de|vence|vencimiento|comparecer)[^.;:]{0,60}?\b(\d{1,3})\s+(d[íi]as(?:\s+h[áa]biles)?|meses|d[íi]as h[áa]biles)/gi;
  while ((m = rePlazo.exec(texto)) !== null) resultado.plazos.push(m[0].trim());

  // RUN/RUT chileno
  const reRun = /\b\d{1,2}\.?\d{3}\.?\d{3}[-\s]?[0-9kK]\b/g;
  const runsVistos = new Set();
  while ((m = reRun.exec(texto)) !== null) {
    if (!runsVistos.has(m[0])) { runsVistos.add(m[0]); resultado.runs.push(m[0]); }
  }

  return resultado;
}

function sugerirDocs(ids) {
  const encontrados = [];
  const todo = [...TRAMITES, ...DOCUMENTOS];
  ids.forEach((id) => {
    const it = todo.find((x) => x.id === id);
    if (it) encontrados.push(it);
  });
  return encontrados;
}

$("#btn-analizar").addEventListener("click", () => {
  const texto = $("#texto-analizar").value.trim();
  const salida = $("#resultado-analisis");
  if (texto.length < 15) {
    salida.innerHTML = `<div class="alerta">${T("analizador.corto")}</div>`;
    ultimoTextoAnalizado = "";
    return;
  }

  const r = analizarTexto(texto);
  let html = `<h3>Resultado del análisis (automático y aproximado)</h3>`;
  if (r.tipos.length) {
    html += `<h3>🗂️ Tipo de documento probable</h3>`;
    r.tipos.slice(0, 3).forEach((t) => {
      html += `<div class="hallazgo"><span class="tag tipo">${t.tipo}</span> Palabras detectadas: ${t.hits.join(", ")}</div>`;
      html += `<div class="hallazgo">👉 <strong>Dónde pedir ayuda:</strong> ${t.ayuda}</div>`;
    });
    const sugeridas = sugerirDocs([...new Set(r.tipos.flatMap((t) => t.docs))].slice(0, 4));
    if (sugeridas.length) {
      html += `<div class="dato"><strong>Fichas relacionadas:</strong></div>`;
      sugeridas.forEach((s) => {
        html += `<div class="fuente-item">📄 <a href="#" data-id="${s.id}" data-colecc="${s.categoria && TRAMITES.includes(s) ? "TRAMITES" : "DOCUMENTOS"}">${s.icono} ${s.nombre}</a></div>`;
      });
    }
  } else {
    html += `<div class="alerta">No pude identificar con certeza el tipo de documento. Si se trata de algo legal, laboral o de salud, revisa las secciones «Trámites» y «Documentos», o consulta en ChileAtiende (tel. 101).</div>`;
  }

  if (r.montos.length) {
    html += `<h3>💵 Montos detectados</h3>`;
    r.montos.forEach((mo) => { html += `<div class="hallazgo"><span class="tag monto">MONTO</span> ${escHTML(mo)}</div>`; });
    html += `<div class="hallazgo">Verifica qué representa cada monto (pago, deuda, indemnización, multa) antes de aceptar o firmar nada.</div>`;
  }

  if (r.fechas.length) {
    html += `<h3>📅 Fechas detectadas</h3>`;
    r.fechas.slice(0, 10).forEach((f) => { html += `<div class="hallazgo"><span class="tag fecha">FECHA</span> ${escHTML(f)}</div>`; });
    html += `<div class="hallazgo">Identifica cuál es una fecha límite: si alguna ya venció o vence pronto, actúa cuanto antes.</div>`;
  }

  if (r.plazos.length) {
    html += `<h3>⏰ Plazos detectados</h3>`;
    r.plazos.slice(0, 6).forEach((p) => { html += `<div class="hallazgo"><span class="tag fecha">PLAZO</span> ${escHTML(p)}</div>`; });
  }

  if (r.runs.length) {
    html += `<h3>🪪 RUN/RUT detectados</h3><div class="hallazgo">${escHTML(r.runs.join(" · "))}</div>
      <div class="hallazgo">Confirma que sean tuyos o de quien corresponde: un RUT equivocado puede significar que el documento se dirige a otra persona.</div>`;
  }

  html += `<div class="alerta"><strong>Importante:</strong> este análisis es automático y puede equivocarse.
  No constituye asesoría legal ni profesional. Para decisiones importantes (firmar, pagar, demandar o no),
  consulta con un profesional o con un organismo de ayuda gratuita (ChileAtiende 101, SERNAC,
  Dirección del Trabajo, CAJ, Defensoría Penal Pública).</div>`;

  salida.innerHTML = html;

  // Enlaces a fichas
  salida.querySelectorAll("a[data-id]").forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      const id = a.dataset.id;
      const coleccion = a.dataset.colecc === "TRAMITES" ? TRAMITES : DOCUMENTOS;
      const item = coleccion.find((x) => x.id === id);
      if (item) abrirFicha(item, coleccion);
    });
  });

  ultimoTextoAnalizado = texto;
});

/* Reutilización del analizador sin recargar la página:
   - «Limpiar» borra texto y resultados y deja la pestaña como nueva.
   - Si el usuario modifica el texto tras un análisis, se avisa que los
     resultados visibles corresponden al análisis anterior. */
let ultimoTextoAnalizado = "";

$("#btn-limpiar").addEventListener("click", () => {
  $("#texto-analizar").value = "";
  ultimoTextoAnalizado = "";
  const salida = $("#resultado-analisis");
  salida.innerHTML = "";
  $("#texto-analizar").focus();
});

$("#texto-analizar").addEventListener("input", () => {
  const salida = $("#resultado-analisis");
  if (!salida.innerHTML) return;
  if ($("#texto-analizar").value.trim() === ultimoTextoAnalizado) return;
  if (!salida.querySelector("#aviso-cambios")) {
    salida.insertAdjacentHTML(
      "afterbegin",
      `<div class="alerta" id="aviso-cambios">${T("analizador.cambios")}</div>`
    );
  }
});

/* ============================================================
   Modo IA (Gemini) — opcional, con clave del usuario
   Seguridad:
   - La clave NUNCA se guarda en localStorage (almacenamiento persistente).
     Vive en memoria y, si el usuario lo permite, en sessionStorage
     (se borra al cerrar la pestaña).
   - Nunca se registra la clave en consola ni en mensajes de error.
   ============================================================ */

/* Escapado HTML: única vía permitida para insertar texto del usuario en innerHTML (anti-XSS) */
function escHTML(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const PROMPT_SISTEMA = `Eres "TrámiteClaro IA", un asistente que explica trámites y documentos administrativos de Chile en lenguaje sencillo (español de Chile, tono cercano y claro).

Reglas estrictas:
1. Explica paso a paso, con listas numeradas y frases cortas. Evita la jerga legal; si usas un término técnico, explícalo entre paréntesis en palabras simples.
2. Indica plazos, costos y requisitos cuando los conozcas, y aclara que pueden cambiar con el tiempo.
3. Si el usuario pega un documento, explica: qué es, para qué sirve, sección por sección (qué significa cada parte), qué mirar con atención, plazos importantes, y riesgos de firmar o de no firmar.
4. Cita solo fuentes oficiales del Estado de Chile (dominios como .gob.cl, o sii.cl, fonasa.cl, registrocivil.cl, dt.gob.cl, chileatiende.gob.cl, minsal.cl, suseso.cl, previsionsocial.gob.cl, tesoreria.cl, pjud.cl). NO inventes URLs: si no conoces la exacta, di en qué sitio oficial buscarla.
5. Cuando la decisión tenga consecuencias legales, laborales, de salud o tributarias serias, recomienda consultar a un profesional (abogado, contador, asistente social) o pedir ayuda gratuita (ChileAtiende tel. 101, SERNAC, Dirección del Trabajo, Corporación de Asistencia Judicial, Defensoría Penal Pública).
6. Di claramente cuando no estés seguro o cuando tu información pueda estar desactualizada.
7. Termina SIEMPRE con una línea breve de advertencia: que esto no sustituye asesoramiento profesional y que debe verificarse en la fuente oficial.
8. Si el usuario escribe en otro idioma (inglés, portugués, kreyòl, quechua, aymara, mapudungun, chino u otro), responde en ese mismo idioma. Para lenguas indígenas que no domines con certeza, responde en español sencillo y aclara que la traducción exacta puede variar.

Formato: usa encabezados con "###", listas con "- " o "1.", y negrilla con **texto**. Sé conciso pero completo.`;

/* Markdown mínimo a HTML (solo lo que pide el prompt) */
function mdBasico(md) {
  const lineas = escHTML(md).split("\n");
  let html = "";
  let enLista = null;
  const cerrarLista = () => { if (enLista) { html += enLista === "ul" ? "</ul>" : "</ol>"; enLista = null; } };
  for (let ln of lineas) {
    const t = ln.trim();
    if (!t) { cerrarLista(); continue; }
    if (t.startsWith("###")) {
      cerrarLista();
      html += "<h4>" + t.replace(/^#+\s*/, "") + "</h4>";
    } else if (/^[-*•]\s+/.test(t)) {
      if (enLista !== "ul") { cerrarLista(); html += "<ul>"; enLista = "ul"; }
      html += "<li>" + t.replace(/^[-*•]\s+/, "") + "</li>";
    } else if (/^\d+[.)]\s+/.test(t)) {
      if (enLista !== "ol") { cerrarLista(); html += "<ol>"; enLista = "ol"; }
      html += "<li>" + t.replace(/^\d+[.)]\s+/, "") + "</li>";
    } else {
      cerrarLista();
      html += "<p>" + t + "</p>";
    }
  }
  cerrarLista();
  // Negrita
  return html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}

/* La clave vive en memoria; opcionalmente en sessionStorage (se borra al cerrar la pestaña).
   Nunca en localStorage ni en cookies. */
let claveIA_memoria = "";

function getClaveIA() {
  return claveIA_memoria || sessionStorage.getItem("tc_clave_ia") || "";
}

function estadoClaveIA() {
  // Migración de seguridad: si alguna vez se guardó en localStorage, eliminarla
  if (localStorage.getItem("tc_clave_ia")) {
    localStorage.removeItem("tc_clave_ia");
  }
  const clave = getClaveIA();
  $("#ia-apikey").value = ""; // nunca pre-llenar el campo con la clave
  $("#ia-recordar").checked = sessionStorage.getItem("tc_clave_ia") !== null;
  const guardado = localStorage.getItem("tc_modelo_ia") || "";
  const validos = [...$("#ia-modelo").options].map((o) => o.value);
  $("#ia-modelo").value = validos.includes(guardado) ? guardado : "gemini-flash-latest";
  $("#ia-estado-clave").textContent = clave
    ? T("ia.estado.ok")
    : T("ia.estado.sin");
}

$("#ia-guardar").addEventListener("click", () => {
  const clave = $("#ia-apikey").value.trim();
  if (clave.length < 20) {
    $("#ia-estado-clave").textContent = "⚠️ La clave parece muy corta. Pega la clave completa de Google AI Studio (empieza por AIza… o AQ.…).";
    return;
  }
  claveIA_memoria = clave;
  if ($("#ia-recordar").checked) {
    sessionStorage.setItem("tc_clave_ia", clave); // solo mientras la pestaña esté abierta
  } else {
    sessionStorage.removeItem("tc_clave_ia");
  }
  $("#ia-apikey").value = ""; // no dejar la clave escrita en el campo
  estadoClaveIA();
});

$("#ia-modelo").addEventListener("change", () => {
  localStorage.setItem("tc_modelo_ia", $("#ia-modelo").value); // preferencia de modelo (no es un dato sensible)
});

/* Límite de uso desde el navegador: una consulta a la vez y mínimo 3 s entre llamadas.
   (El límite real lo aplica Google en su nivel gratuito; esto evita spam accidental.) */
let iaEnCurso = false;
let ultimaLlamadaIA = 0;

/* ---------- Subida de archivos al modo IA ----------
   - Texto plano (txt/md/csv/json/html/xml): se lee y se pega en el cuadro de texto.
   - PDF e imágenes: se adjuntan a la consulta como inline_data (la API de Gemini
     los acepta nativamente). El archivo vive solo en memoria y viaja únicamente
     a Google cuando el usuario pulsa "Explicar con IA".
   - Nada se guarda en disco ni se envía a otro servicio. */
let archivoIA = null; // { nombre, mime, base64 }
const EXT_TEXTO_IA = [".txt", ".md", ".csv", ".json", ".html", ".htm", ".xml", ".log"];

function limpiarArchivoIA(mensaje) {
  archivoIA = null;
  $("#ia-quitar-archivo").hidden = true;
  $("#ia-archivo-info").textContent = mensaje || "TXT, CSV, HTML, JSON, PDF o imágenes (máx. 15 MB).";
}

function leerComoBase64(archivo) {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(String(lector.result).split(",")[1]); // quitar prefijo data:
    lector.onerror = () => rechazar(new Error("No se pudo leer el archivo"));
    lector.readAsDataURL(archivo);
  });
}

$("#ia-btn-archivo").addEventListener("click", () => $("#ia-archivo").click());

$("#ia-archivo").addEventListener("change", async (e) => {
  const archivo = e.target.files[0];
  e.target.value = ""; // permite volver a elegir el mismo archivo más adelante
  if (!archivo) return;

  const nombre = archivo.name.toLowerCase();
  const esTexto =
    (archivo.type && archivo.type.startsWith("text/")) ||
    archivo.type === "application/json" ||
    EXT_TEXTO_IA.some((ext) => nombre.endsWith(ext));
  const esPdf = archivo.type === "application/pdf" || nombre.endsWith(".pdf");
  const esImagen =
    (archivo.type && archivo.type.startsWith("image/")) ||
    /\.(png|jpe?g|webp)$/.test(nombre);

  if (esTexto) {
    let texto = await archivo.text();
    let aviso = "📄 " + archivo.name + " cargado como texto. Revisa el contenido en el cuadro y pulsa «Explicar con IA».";
    if (texto.length > 20000) {
      texto = texto.slice(0, 20000);
      aviso += " (⚠️ truncado a 20.000 caracteres)";
    }
    $("#ia-texto").value = texto;
    limpiarArchivoIA(aviso);
    return;
  }

  if (esPdf || esImagen) {
    if (archivo.size > 15 * 1024 * 1024) {
      limpiarArchivoIA("⚠️ El archivo supera los 15 MB. Usa una versión más liviana o copia/pega su texto.");
      return;
    }
    try {
      const base64 = await leerComoBase64(archivo);
      archivoIA = {
        nombre: archivo.name,
        mime: archivo.type || (esPdf ? "application/pdf" : "image/jpeg"),
        base64: base64,
      };
      $("#ia-quitar-archivo").hidden = false;
      $("#ia-archivo-info").innerHTML =
        "📎 <strong>" + escHTML(archivo.name) + "</strong> (" +
        Math.round(archivo.size / 1024) + " KB) listo. Se adjuntará al pulsar «Explicar con IA 🤖».";
    } catch {
      limpiarArchivoIA("⚠️ No se pudo leer el archivo. Intenta de nuevo o copia/pega el texto.");
    }
    return;
  }

  limpiarArchivoIA("⚠️ Formato no soportado. Usa TXT, CSV, HTML, JSON, PDF o una imagen (PNG/JPG/WebP).");
});

$("#ia-quitar-archivo").addEventListener("click", () => limpiarArchivoIA());

$("#ia-enviar").addEventListener("click", async () => {
  const clave = (getClaveIA() || $("#ia-apikey").value).trim();
  const texto = $("#ia-texto").value.trim();
  const pregunta = $("#ia-pregunta").value.trim();
  const salida = $("#ia-respuesta");
  const boton = $("#ia-enviar");

  if (!clave) {
    salida.innerHTML = `<div class="alerta">Primero guarda tu clave API gratuita (paso 1).</div>`;
    return;
  }
  if (!texto && !pregunta && !archivoIA) {
    salida.innerHTML = `<div class="alerta">Sube un archivo, pega un documento o escribe una pregunta.</div>`;
    return;
  }
  if (iaEnCurso) {
    salida.innerHTML = `<div class="alerta">Ya hay una consulta en curso. Espera a que termine.</div>`;
    return;
  }
  if (Date.now() - ultimaLlamadaIA < 3000) {
    salida.innerHTML = `<div class="alerta">Espera unos segundos entre consultas (límite de uso).</div>`;
    return;
  }
  iaEnCurso = true;
  ultimaLlamadaIA = Date.now();
  boton.disabled = true;
  salida.innerHTML = `<div class="hallazgo"><span class="spin"></span>Pensando… puede tardar unos segundos.</div>`;

  let promptUsuario = "";
  if (texto) promptUsuario += "DOCUMENTO O TEXTO A EXPLICAR:\n" + texto + "\n\n";
  promptUsuario += "INSTRUCCIÓN: " + (pregunta ||
    (archivoIA && !texto
      ? "Explica el documento adjunto según tus reglas: qué es, cómo leerlo, plazos y riesgos de firmar o no firmar."
      : "Explica este documento o trámite según tus reglas."));

  async function llamarGemini(modelo) {
    const partes = [];
    if (archivoIA) {
      partes.push({ inline_data: { mime_type: archivoIA.mime, data: archivoIA.base64 } });
    }
    partes.push({ text: promptUsuario });
    return fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${encodeURIComponent(clave)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": clave },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: PROMPT_SISTEMA }] },
          contents: [{ role: "user", parts: partes }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 8192 },
        }),
      }
    );
  }

  try {
    let modelo = $("#ia-modelo").value;
    let resp = await llamarGemini(modelo);
    let data = await resp.json();

    // Respaldo automático: si el modelo elegido no existe o está saturado, probar con Flash-Lite estable
    if (!resp.ok && modelo !== "gemini-3.5-flash-lite" && (resp.status === 404 || resp.status === 503)) {
      modelo = "gemini-3.5-flash-lite";
      resp = await llamarGemini(modelo);
      data = await resp.json();
    }

    if (!resp.ok) {
      let msg = "Error " + resp.status;
      if (resp.status === 400 && data.error?.message?.includes("API key")) msg = "La clave API no es válida. Revísala en aistudio.google.com/apikey.";
      else if (resp.status === 403) msg = "La clave fue rechazada (403). Verifica que esté activa y sin restricciones.";
      else if (resp.status === 429) msg = "Se agotó el límite gratuito por ahora (429). Espera un rato o cambia a «Gemini 3.5 Flash-Lite».";
      else if (resp.status === 503) msg = "El modelo está con alta demanda (503). Espera unos minutos e inténtalo de nuevo, o cambia de modelo en el selector.";
      else if (data.error?.message) msg = data.error.message;
      salida.innerHTML = `<div class="alerta"><strong>No pude consultar la IA.</strong> ${msg}<br>Puedes usar igual el analizador local (sección «Analizar un texto»), que no necesita internet.</div>`;
      return;
    }

    const partes = data?.candidates?.[0]?.content?.parts || [];
    const textoResp = partes.map((p) => p.text || "").join("");
    if (!textoResp) {
      salida.innerHTML = `<div class="alerta">La IA no devolvió texto (posible bloqueo de seguridad o se agotaron los tokens de razonamiento). Reformula la consulta sin datos sensibles.</div>`;
      return;
    }

    salida.innerHTML = `
      <div class="respuesta-ia">${mdBasico(textoResp)}</div>
      <p class="hint">Generado con ${modelo}.</p>
      <div class="alerta"><strong>Recuerda:</strong> esta respuesta la generó una IA (Gemini). Puede contener errores
      o información desactualizada. <strong>No es asesoría legal ni profesional.</strong> Antes de actuar, confirma en
      las fuentes oficiales y, si el asunto es grave, consulta con un profesional o con ChileAtiende (101), SERNAC,
      Dirección del Trabajo o la Corporación de Asistencia Judicial.</div>`;
  } catch (e) {
    salida.innerHTML = `<div class="alerta"><strong>Error de conexión:</strong> no se pudo contactar a la API de Gemini.
    Revisa tu internet (o si un firewall bloquea generativelanguage.googleapis.com). El analizador local sigue funcionando sin internet.</div>`;
  } finally {
    iaEnCurso = false;
    boton.disabled = false;
  }
});

/* ============================================================
   Mejoras de UX: tema claro/oscuro, barra de progreso,
   volver arriba y aviso de almacenamiento local
   ============================================================ */

/* ---------- Tema claro/oscuro ---------- */
function aplicarTema(tema) {
  document.documentElement.dataset.tema = tema;
  $("#btn-tema").textContent = tema === "oscuro" ? T("tema.claro") : T("tema.oscuro");
}
aplicarTema(
  localStorage.getItem("tc_tema") ||
    (window.matchMedia("(prefers-color-scheme: dark)").matches ? "oscuro" : "claro")
);
$("#btn-tema").addEventListener("click", () => {
  const nuevo = document.documentElement.dataset.tema === "oscuro" ? "claro" : "oscuro";
  localStorage.setItem("tc_tema", nuevo);
  aplicarTema(nuevo);
});

/* ---------- Barra de progreso de scroll + botón volver arriba ---------- */
const barraProgreso = $("#barra-progreso");
const btnTop = $("#btn-top");

window.addEventListener("scroll", () => {
  const h = document.documentElement;
  const total = h.scrollHeight - h.clientHeight;
  barraProgreso.style.width = total > 0 ? (h.scrollTop / total) * 100 + "%" : "0%";
  btnTop.hidden = h.scrollTop < 400;
}, { passive: true });

btnTop.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
});

/* ---------- Marca clickeable: volver al inicio ---------- */
$("#btn-inicio").addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
  // Restaurar la vista inicial: pestaña Trámites, búsqueda y filtros limpios
  terminoBusqueda = "";
  $("#buscar").value = "";
  filtroTramite = "Todos";
  filtroDocumento = "Todos";
  pintarFiltros();
  renderLista();
  document.querySelector('.tab[data-tab="tramites"]').click();
});

/* ---------- Aviso importante: cierre con "X" (vuelve en la próxima visita) ---------- */
if (sessionStorage.getItem("tc_aviso_cerrado")) {
  $("#disclaimer-banner").hidden = true;
}
$("#aviso-cerrar").addEventListener("click", () => {
  $("#disclaimer-banner").hidden = true;
  sessionStorage.setItem("tc_aviso_cerrado", "1");
});

/* ---------- Aviso de almacenamiento local (mostrar solo la primera vez) ---------- */if (!localStorage.getItem("tc_aviso_local_ok")) {
  $("#banner-cookies").hidden = false;
}
$("#btn-cookies-ok").addEventListener("click", () => {
  localStorage.setItem("tc_aviso_local_ok", "1");
  $("#banner-cookies").hidden = true;
});

/* ============================================================
   Chatbot de ayuda
   - Sin clave API: búsqueda local en la base de conocimiento y
     sugerencia de fichas relacionadas (funciona para cualquier visitante).
   - Con clave API (la misma del modo 🤖): conversación con Gemini,
     con memoria de las últimas preguntas y el prompt de TrámiteClaro.
   ============================================================ */

let chatHistorial = [];   // solo en memoria, nunca se guarda en disco
let chatPensando = false;

function chatAgregar(quien, html) {
  const div = document.createElement("div");
  div.className = "msg " + quien;
  div.innerHTML = html;
  $("#chat-mensajes").appendChild(div);
  const mensajes = $("#chat-mensajes");
  mensajes.scrollTop = mensajes.scrollHeight;
  return div;
}

function chatActivarEnlacesFicha(nodo) {
  nodo.querySelectorAll("a[data-ficha]").forEach((a) => {
    a.addEventListener("click", (e) => {
      e.preventDefault();
      const col = a.dataset.col === "TRAMITES" ? TRAMITES : DOCUMENTOS;
      const item = col.find((x) => x.id === a.dataset.ficha);
      if (item) abrirFicha(item, col);
    });
  });
}

function chatSugerirFichas(texto) {
  const palabras = normalizar(texto).split(/\s+/).filter((p) => p.length >= 4);
  if (!palabras.length) return [];
  return [...TRAMITES, ...DOCUMENTOS]
    .map((item) => {
      const contenido = buscaEnContenido(item);
      const puntos = palabras.reduce((acc, p) => acc + (contenido.includes(p) ? 1 : 0), 0);
      return { item, puntos };
    })
    .filter((x) => x.puntos > 0)
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, 3);
}

function abrirChat() {
  $("#chat-panel").hidden = false;
  $("#btn-chat").hidden = true;
  if (!$("#chat-mensajes").children.length) {
    chatAgregar("bot", T("chat.saludo"));
  }
  $("#chat-input").focus();
}

function cerrarChat() {
  $("#chat-panel").hidden = true;
  $("#btn-chat").hidden = false;
}

$("#btn-chat").addEventListener("click", abrirChat);
$("#chat-cerrar").addEventListener("click", cerrarChat);

document.querySelectorAll("#chat-sugerencias .chip").forEach((b) => {
  b.addEventListener("click", () => {
    $("#chat-input").value = b.dataset.pregunta;
    enviarChat();
  });
});

$("#chat-enviar").addEventListener("click", enviarChat);
$("#chat-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter") enviarChat();
});

function enviarChat() {
  const entrada = $("#chat-input");
  const texto = entrada.value.trim();
  if (!texto || chatPensando) return;
  entrada.value = "";
  chatAgregar("usuario", escHTML(texto));
  chatHistorial.push({ role: "user", text: texto });
  procesarChat();
}

async function procesarChat() {
  const clave = getClaveIA();
  const ultima = chatHistorial[chatHistorial.length - 1].text;
  const sugerencias = chatSugerirFichas(ultima);

  /* --- Modo sin clave: búsqueda local --- */
  if (!clave) {
    let html = T("chat.sinclave");
    if (sugerencias.length) {
      html += "<ul>" + sugerencias.map((s) => {
        const col = TRAMITES.includes(s.item) ? "TRAMITES" : "DOCUMENTOS";
        return `<li><a href="#" data-ficha="${s.item.id}" data-col="${col}">${s.item.icono} ${escHTML(fichaTraducida(s.item).nombre)}</a></li>`;
      }).join("") + "</ul>";
    } else {
      html += "<br>🔎 Prueba con palabras como «cédula», «cesantía», «becas», «multa»…";
    }
    const nodo = chatAgregar("bot", html);
    chatActivarEnlacesFicha(nodo);
    return;
  }

  /* --- Modo con clave: Gemini --- */
  chatPensando = true;
  const nodoPensando = chatAgregar("bot", `<span class="spin"></span>`);
  try {
    const modelo = $("#ia-modelo").value || "gemini-flash-latest";
    const contenido = chatHistorial.slice(-8).map((m) => ({
      role: m.role,
      parts: [{ text: m.text }],
    }));
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${encodeURIComponent(clave)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": clave },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: PROMPT_SISTEMA +
                "\nAdemás, estás en un chat breve de ayuda: responde en máximo 6-8 líneas, salvo que pidan más detalle. Si la pregunta se refiere a un trámite o documento, menciona al final la fuente oficial (sitio .gob.cl o .cl) donde confirmar.",
            }],
          },
          contents: contenido,
          generationConfig: { temperature: 0.4, maxOutputTokens: 2048 },
        }),
      }
    );
    const data = await resp.json();

    if (!resp.ok) {
      let msg = "Error " + resp.status;
      if (resp.status === 429) msg = "Se agotó el límite gratuito por ahora (429). Espera un rato.";
      else if (resp.status === 400 && data.error?.message?.includes("API key")) msg = "La clave API no es válida.";
      else if (data.error?.message) msg = data.error.message;
      nodoPensando.innerHTML = `<strong>No pude consultar la IA.</strong> ${escHTML(msg)}<br>Puedo igualmente buscarte información local:`;
      const suger = chatSugerirFichas(ultima);
      if (suger.length) {
        nodoPensando.insertAdjacentHTML("beforeend", "<ul>" + suger.map((s) => {
          const col = TRAMITES.includes(s.item) ? "TRAMITES" : "DOCUMENTOS";
          return `<li><a href="#" data-ficha="${s.item.id}" data-col="${col}">${s.item.icono} ${escHTML(fichaTraducida(s.item).nombre)}</a></li>`;
        }).join("") + "</ul>");
        chatActivarEnlacesFicha(nodoPensando);
      }
      return;
    }

    const partes = data?.candidates?.[0]?.content?.parts || [];
    const textoResp = partes.map((p) => p.text || "").join("");
    if (!textoResp) {
      nodoPensando.innerHTML = "No obtuve respuesta (posible bloqueo de seguridad). Reformula tu pregunta sin datos sensibles.";
      return;
    }
    nodoPensando.innerHTML = mdBasico(textoResp);
    chatHistorial.push({ role: "model", text: textoResp });
  } catch {
    nodoPensando.innerHTML = "<strong>Error de conexión</strong> con la API de Gemini. Revisa tu internet o inténtalo luego. El buscador y las fichas siguen funcionando sin conexión.";
  } finally {
    chatPensando = false;
    const mensajes = $("#chat-mensajes");
    mensajes.scrollTop = mensajes.scrollHeight;
  }
}

/* ---------- Inicio ---------- */
aplicarIdiomaEstatico();
poblarSelectorIdioma($("#selector-idioma"));
$("#selector-idioma").value = idiomaActual;
$("#selector-idioma").addEventListener("change", () => {
  idiomaActual = $("#selector-idioma").value;
  localStorage.setItem("tc_idioma", idiomaActual); // preferencia de idioma (no es un dato sensible)
  aplicarIdiomaEstatico();
  pintarFiltros();
  renderLista();
  aplicarTema(document.documentElement.dataset.tema || "claro");
});
pintarFiltros();
renderLista();
estadoClaveIA();
