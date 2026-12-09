/**
 * Revisión automática de fuentes oficiales — TrámiteClaro
 * Se ejecuta con GitHub Actions (mensual o manual):
 *  1. Lee data.js y extrae todas las URLs de "fuentes" de las fichas.
 *  2. Descarga cada URL y calcula un hash de su contenido.
 *  3. Compara con revision/ultima-revision.json (snapshot anterior).
 *  4. Si detecta cambios, abre/actualiza un issue en el repositorio
 *     indicando qué fichas conviene re-revisar (la actualización del
 *     contenido siempre queda sujeta a revisión humana).
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const snapshotPath = path.join(raiz, "revision", "ultima-revision.json");
const token = process.env.GITHUB_TOKEN || "";
const repo = process.env.GITHUB_REPOSITORY || "";

/* ---------- Cargar data.js ---------- */
const dataSrc = fs.readFileSync(path.join(raiz, "data.js"), "utf8");
const tmp = path.join(raiz, ".data-temp.cjs");
fs.writeFileSync(tmp, dataSrc + ";module.exports={TRAMITES,DOCUMENTOS};");
const { TRAMITES, DOCUMENTOS } = await import(pathToFileURL(tmp).href);
fs.unlinkSync(tmp);

const fichas = [...TRAMITES, ...DOCUMENTOS];

/* ---------- Recolectar URLs únicas ---------- */
const urls = new Map();
for (const f of fichas) {
  for (const fr of f.fuentes || []) {
    if (!fr.u || !/^https?:\/\//.test(fr.u)) continue;
    if (!urls.has(fr.u)) urls.set(fr.u, []);
    urls.get(fr.u).push(f.id);
  }
}
console.log(`URLs oficiales a revisar: ${urls.size}`);

/* ---------- Snapshot anterior ---------- */
let snapshot = {};
try {
  snapshot = JSON.parse(fs.readFileSync(snapshotPath, "utf8"));
} catch {
  console.log("Sin snapshot previo: esta ejecución crea la línea base.");
}

/* ---------- Revisar cada URL (con cortesía: pausa entre peticiones) ---------- */
const resultado = {};
const cambios = [];
const fallos = [];

for (const [url, fichasIds] of urls) {
  let estado;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "TramiteClaroBot/1.0 (revision de fuentes oficiales)", Accept: "text/html,*/*" },
      redirect: "follow",
      signal: AbortSignal.timeout(20000),
    });
    const cuerpo = await res.text();
    const hash = crypto.createHash("sha256").update(cuerpo).digest("hex");
    estado = { http: res.status, hash, revisado: new Date().toISOString() };
    const antes = snapshot[url];
    if (antes && antes.hash && antes.hash !== hash && res.status === 200) {
      cambios.push({ url, fichas: fichasIds });
      console.log(`🔁 CAMBIO: ${url} (fichas: ${fichasIds.join(", ")})`);
    }
  } catch (e) {
    estado = { error: String((e && e.message) || e), revisado: new Date().toISOString() };
    fallos.push({ url, fichas: fichasIds, error: estado.error });
    console.log(`✗ No accesible: ${url}`);
  }
  resultado[url] = { ...estado, fichas: fichasIds };
  await new Promise((r) => setTimeout(r, 1500)); // cortesía con los sitios públicos
}

/* ---------- Guardar snapshot ---------- */
fs.mkdirSync(path.dirname(snapshotPath), { recursive: true });
fs.writeFileSync(snapshotPath, JSON.stringify(resultado, null, 2) + "\n");
console.log(`Snapshot actualizado: ${snapshotPath}`);

/* ---------- Crear/actualizar issue si hay cambios ---------- */
if (cambios.length && token && repo) {
  const titulo = "🔁 Cambios detectados en fuentes oficiales";
  const encabezados = {
    Authorization: `Bearer ${token}`,
    "User-Agent": "TramiteClaroBot",
    Accept: "application/vnd.github+json",
  };
  const cuerpo =
    "Fuentes oficiales cuyo contenido cambió desde la última revisión automática.\n\n" +
    cambios.map((c) => `- ${c.url}\n  Fichas a re-revisar: ${c.fichas.map((i) => "`" + i + "`").join(", ")}`).join("\n") +
    (fallos.length
      ? "\n\n### Sitios no accesibles en esta revisión\n" + fallos.map((f) => `- ${f.url}`).join("\n")
      : "") +
    "\n\n⚠️ **Recordatorio:** la actualización del contenido de `data.js` siempre debe confirmarse\n" +
    "con revisión humana, de acuerdo con el aviso de la app (no sustituye asesoramiento profesional).";

  try {
    const q = encodeURIComponent(`repo:${repo} is:issue is:open in:title "${titulo}"`);
    const search = await fetch(`https://api.github.com/search/issues?q=${q}`, { headers: encabezados });
    const encontrados = await search.json();
    if (encontrados.total_count > 0) {
      const num = encontrados.items[0].number;
      await fetch(`https://api.github.com/repos/${repo}/issues/${num}/comments`, {
        method: "POST",
        headers: encabezados,
        body: JSON.stringify({ body: cuerpo + "\n\n_Detección adicional de esta revisión._" }),
      });
      console.log(`Issue #${num} actualizado con nuevas detecciones.`);
    } else {
      const crea = await fetch(`https://api.github.com/repos/${repo}/issues`, {
        method: "POST",
        headers: encabezados,
        body: JSON.stringify({ title: titulo, body: cuerpo, labels: ["revision-fuentes"] }),
      });
      if (crea.ok) console.log("Issue creado con las detecciones.");
      else console.log("No se pudo crear el issue: " + (await crea.text()).slice(0, 200));
    }
  } catch (e) {
    console.log("Error al gestionar el issue: " + e);
  }
} else if (!cambios.length) {
  console.log("Sin cambios detectados en las fuentes oficiales. ✅");
} else {
  console.log(`Se detectaron ${cambios.length} cambio(s), pero no hay token/repo para crear el issue (¿ejecutando localmente?).`);
}
