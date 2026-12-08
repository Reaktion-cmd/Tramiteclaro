# TrámiteClaro 🇨🇱

**Traductor de trámites cotidianos** — Explica documentos y procesos administrativos en lenguaje sencillo, adaptados a Chile. Incluye fuentes oficiales y avisa que **no sustituye asesoramiento profesional**.

## ¿Qué es?

Una app web 100% estática (HTML + CSS + JS puro, sin dependencias ni build) que:

- 📋 **Trámites**: 24 fichas de trámites chilenos (cédula, ClaveÚnica, Renta, Fonasa, AFP, cesantía, multas, becas, denuncias…) con pasos, plazos, costos y **enlaces a las fuentes oficiales**.
- 📄 **Documentos**: 16 tipos de documentos explicados sección por sección (finiquito, carta de despido, citación judicial, boleta de honorarios…), con señales de alerta y qué hacer.
- 🔍 **Analizador de texto**: pega cualquier documento y detecta localmente tipo probable, montos, fechas, plazos y RUNs (todo en el navegador, sin enviar datos).
- 🤖 **Modo IA (opcional)**: explica cualquier documento con la API gratuita de Gemini (Google AI Studio). La clave del usuario nunca se guarda en el disco y se borra al cerrar la pestaña. Permite **subir archivos** (TXT/CSV/HTML/JSON como texto; PDF e imágenes como adjuntos nativos de Gemini).

## Cómo usarla

1. Abre `index.html` en tu navegador (doble clic) o visita la página publicada.
2. Opcional: crea una clave API gratuita en [aistudio.google.com/apikey](https://aistudio.google.com/apikey) para el modo IA.

No requiere instalación, servidores ni cuentas.

## Características

- Modo claro/oscuro (Material Design 3) con detección automática del sistema
- Búsqueda de sitio completo, FAQ, hoja de impresión con URLs visibles, página 404
- Seguridad: CSP estricta, sin rastreadores, entradas de usuario escapadas, clave API fuera de almacenamiento persistente

## ⚠️ Aviso importante

Esta herramienta solo **explica** en lenguaje simple. La información es orientativa y puede
quedar desactualizada. **No sustituye el asesoramiento de un profesional** (abogado, contador,
asistente social) ni la información oficial del organismo correspondiente. Antes de actuar,
confirma siempre en la fuente oficial.

Para ayuda gratuita del Estado: **ChileAtiende 101** · [chileatiende.gob.cl](https://www.chileatiende.gob.cl)

## Estructura

```
index.html    → app principal
data.js       → base de conocimiento (trámites, documentos, palabras clave)
app.js        → lógica (fichas, buscador, analizador, modo IA)
styles.css    → estilos (Material Design 3, claro/oscuro, impresión)
404.html      → página de error (para hosting estático)
logo.png      → logo de la app
```

## Fuentes de información

Toda la información se compiló de portales oficiales del Estado de Chile:
ChileAtiende, Registro Civil, SII, Fonasa, PrevisiónSocial, SUSESO, Dirección del Trabajo,
SERNAC, Tesorería, Poder Judicial, SERMIG, Minvu, FUAS, Boletín Concursal, entre otros.
Última revisión general: **diciembre 2026**.

---

© 2026 · Proyecto educativo y gratuito.
