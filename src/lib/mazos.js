// Cache de sets de la API en memoria para no repetir peticiones
const cacheSets = new Map();

// Helper para mapear el prefijo de un código al set_id exacto en optcgapi.com
function mapearPrefijoASet(codigo) {
  const pref = (codigo || "").toUpperCase().split("-")[0].trim();
  if (pref === "OP15" || pref === "OP-15") return "OP15-EB04";
  if (pref === "OP14" || pref === "OP-14") return "OP14-EB04";
  if (pref.startsWith("ST")) {
    let num = pref.replace("ST", "");
    if (num.length === 1) num = "0" + num;
    return "ST-" + num;
  }
  if (pref.startsWith("OP")) {
    let num = pref.replace("OP", "");
    if (num.length === 1) num = "0" + num;
    return "OP-" + num;
  }
  if (pref.startsWith("EB")) {
    let num = pref.replace("EB", "");
    if (num.length === 1) num = "0" + num;
    return "EB-" + num;
  }
  if (pref.startsWith("PRB")) {
    let num = pref.replace("PRB", "");
    if (num.length === 1) num = "0" + num;
    return num ? "PRB-" + num : "PRB-01";
  }
  return pref;
}

// Helper para obtener datos de un set o deck de optcgapi
async function obtenerSetOptcg(setOdeck) {
  if (!setOdeck) return [];
  if (cacheSets.has(setOdeck)) return cacheSets.get(setOdeck);

  const isDeck = setOdeck.startsWith("ST-");
  const url = isDeck
    ? `https://www.optcgapi.com/api/decks/${setOdeck}/`
    : `https://www.optcgapi.com/api/sets/${setOdeck}/`;

  try {
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    if (Array.isArray(data)) {
      cacheSets.set(setOdeck, data);
      return data;
    }
  } catch (err) {
    console.warn(`No se pudo cargar set ${setOdeck}:`, err);
  }
  return [];
}

// Detecta si una carta de la API es versión alternativa / alta rareza (Parallel, Alternate Art, Manga, SP)
export function esVersionEspecial(c) {
  if (!c) return false;
  const nom = (c.card_name || c.nombre || "").toUpperCase();
  const img = (c.card_image || c.imagen || "").toUpperCase();
  const id = (c.card_image_id || c.id || "").toUpperCase();
  const rar = (c.rarity || c.rareza || "").toUpperCase();

  return (
    nom.includes("(PARALLEL)") ||
    nom.includes("(ALTERNATE ART)") ||
    nom.includes("(ALT ART)") ||
    nom.includes("(MANGA)") ||
    nom.includes("(SP)") ||
    nom.includes("(SUPER ALTERNATE ART)") ||
    nom.includes("(SUPER LEADER)") ||
    nom.includes("(PANDAMAN ART)") ||
    id.includes("_P") ||
    id.includes("_R") ||
    img.includes("_P") ||
    img.includes("_R") ||
    rar === "SP" ||
    rar === "MANGA"
  );
}

// Limpia el nombre eliminando anotaciones de arte alternativo
export function limpiarNombreCarta(nom, codigo) {
  return (nom || codigo || "")
    .replace(/\s*\((PARALLEL|ALTERNATE ART|ALT ART|MANGA|SP|SUPER LEADER|PANDAMAN ART)\)/gi, "")
    .trim();
}

// Resuelve la información oficial agrupando versión Normal (menor rareza) y versión AA
export async function resolverCodigosOnePiece(itemsParseados, preferenciaRareza = "normal") {
  const setsRequeridos = new Set();

  itemsParseados.forEach((item) => {
    const s = mapearPrefijoASet(item.codigo);
    if (s) setsRequeridos.add(s);
  });

  // Consultar sets en paralelo
  const cartasPorCodigo = new Map();
  await Promise.all(
    [...setsRequeridos].map(async (setId) => {
      const cartas = await obtenerSetOptcg(setId);
      cartas.forEach((c) => {
        const imageId = (c.card_image_id || "").toUpperCase();
        const setIdStr = (c.card_set_id || "").toUpperCase();
        const baseLimpio = (setIdStr || imageId).replace(/_P\d+.*$/i, "").replace(/_R\d+.*$/i, "");
        const codigos = [baseLimpio, baseLimpio.replace("-", ""), imageId];

        codigos.forEach((cod) => {
          if (!cod) return;
          if (!cartasPorCodigo.has(cod)) {
            cartasPorCodigo.set(cod, { normal: null, aa: null, todas: [] });
          }
          const grupo = cartasPorCodigo.get(cod);
          grupo.todas.push(c);

          const esp = esVersionEspecial(c);
          if (!esp && !grupo.normal) {
            grupo.normal = c;
          } else if (esp && !grupo.aa) {
            grupo.aa = c;
          }
        });
      });
    })
  );

  // Mapear cada item con sus versiones separadas
  return itemsParseados.map((item) => {
    const rawCode = item.codigo.toUpperCase();
    const grupo =
      cartasPorCodigo.get(rawCode) ||
      cartasPorCodigo.get(rawCode.replace("-", ""));

    let normalCard =
      grupo?.normal ||
      (grupo?.todas && grupo.todas.find((c) => !esVersionEspecial(c))) ||
      null;
    let aaCard =
      grupo?.aa ||
      (grupo?.todas && grupo.todas.find(esVersionEspecial)) ||
      null;

    // URL garantizada de la carta base (sin _p)
    const baseImagen = normalCard?.card_image || `https://www.optcgapi.com/media/static/Card_Images/${rawCode}.jpg`;
    const aaImagen = aaCard?.card_image || null;

    // Por default siempre menor rareza (normal/base)
    const imagenFinal = preferenciaRareza === "aa" && aaImagen ? aaImagen : baseImagen;
    const nombreNormal = limpiarNombreCarta(normalCard?.card_name, rawCode);
    const nombreAA = aaCard?.card_name || `${nombreNormal} (Alternate Art)`;
    const nombreFinal = preferenciaRareza === "aa" && aaCard ? nombreAA : nombreNormal;

    return {
      codigo: rawCode,
      cantidad: item.cantidad,
      nombre: nombreFinal,
      expansion: normalCard?.set_name || normalCard?.set_id || "One Piece TCG",
      rareza: normalCard?.rarity || (normalCard?.card_type === "Leader" ? "L" : "C"),
      tipo: normalCard?.card_type || "Character",
      color: normalCard?.card_color || "",
      coste: normalCard?.card_cost || null,
      poder: normalCard?.card_power || null,
      counter: normalCard?.counter_amount || null,
      atributo: normalCard?.attribute || null,
      texto: normalCard?.card_text || "",
      imagen: imagenFinal,
      tieneAA: Boolean(aaCard),
      versiones: {
        normal: {
          nombre: nombreNormal,
          imagen: baseImagen,
          rareza: normalCard?.rarity || "C",
        },
        aa: aaCard
          ? {
              nombre: nombreAA,
              imagen: aaImagen,
              rareza: aaCard.rarity || normalCard?.rarity || "C",
            }
          : null,
      },
    };
  });
}

// Genera un Canvas con el collage visual de cartas faltantes con CORS seguro
export async function generarCanvasFaltantes(deck, cartasFaltantes) {
  const padding = 28;
  const cardWidth = 160;
  const cardHeight = 224;
  const gap = 16;
  const cols = Math.min(4, Math.max(2, cartasFaltantes.length));
  const rows = Math.ceil(cartasFaltantes.length / cols);

  const headerHeight = 68;
  const footerHeight = 18;

  const width = padding * 2 + cols * cardWidth + (cols - 1) * gap;
  const height = headerHeight + rows * (cardHeight + 42) + footerHeight;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  // Cargar imagen de fondo del mapa (con fallback)
  const cargarFondo = () => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        const fallback = new Image();
        fallback.onload = () => resolve(fallback);
        fallback.onerror = () => resolve(null);
        fallback.src = "/img/one-piece-map.jpg";
      };
      img.src = "/img/deck-bg.jpg";
    });
  };

  const cargarImagenCarta = (url) => {
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => {
        const fallback = new Image();
        fallback.onload = () => resolve(fallback);
        fallback.onerror = () => resolve(null);
        fallback.src = url;
      };
      img.src = `https://images.weserv.nl/?url=${encodeURIComponent(url)}&w=320&output=jpg`;
    });
  };

  const [fondoImg, ...imagenesCargadas] = await Promise.all([
    cargarFondo(),
    ...cartasFaltantes.map((c) => cargarImagenCarta(c.imagenActiva || c.imagen)),
  ]);

  // 1. Fondo base oscuro
  ctx.fillStyle = "#090d16";
  ctx.fillRect(0, 0, width, height);

  // 2. Fondo con textura de mapa One Piece y overlay opaco
  if (fondoImg) {
    const scale = Math.max(width / fondoImg.width, height / fondoImg.height);
    const nw = fondoImg.width * scale;
    const nh = fondoImg.height * scale;
    const nx = (width - nw) / 2;
    const ny = (height - nh) / 2;
    ctx.drawImage(fondoImg, nx, ny, nw, nh);

    // Capa oscura opaca para dar contraste a las cartas
    ctx.fillStyle = "rgba(9, 13, 22, 0.88)";
    ctx.fillRect(0, 0, width, height);
  } else {
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, "#0f172a");
    grad.addColorStop(0.5, "#1e1b4b");
    grad.addColorStop(1, "#020617");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  // 3. Borde temático dorado refinado
  ctx.strokeStyle = "rgba(212, 175, 55, 0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, width - 20, height - 20);

  // Cabecera: solo el texto indicado por el usuario
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 22px system-ui, sans-serif";
  ctx.fillText("Busco para compra o cambio Desde Cali", padding, 44);

  // Dibujar cartas en cuadrícula
  for (let i = 0; i < cartasFaltantes.length; i++) {
    const carta = cartasFaltantes[i];
    const img = imagenesCargadas[i];
    const col = i % cols;
    const row = Math.floor(i / cols);

    const x = padding + col * (cardWidth + gap);
    const y = headerHeight + row * (cardHeight + 42);

    // Recorte redondeado para la carta
    ctx.save();
    const radius = 8;
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + cardWidth - radius, y);
    ctx.quadraticCurveTo(x + cardWidth, y, x + cardWidth, y + radius);
    ctx.lineTo(x + cardWidth, y + cardHeight - radius);
    ctx.quadraticCurveTo(x + cardWidth, y + cardHeight, x + cardWidth - radius, y + cardHeight);
    ctx.lineTo(x + radius, y + cardHeight);
    ctx.quadraticCurveTo(x, y + cardHeight, x, y + cardHeight - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
    ctx.clip();

    if (img) {
      ctx.drawImage(img, x, y, cardWidth, cardHeight);
    } else {
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(x, y, cardWidth, cardHeight);
    }
    ctx.restore();

    // Borde sutil alrededor de la carta
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + cardWidth - radius, y);
    ctx.quadraticCurveTo(x + cardWidth, y, x + cardWidth, y + radius);
    ctx.lineTo(x + cardWidth, y + cardHeight - radius);
    ctx.quadraticCurveTo(x + cardWidth, y + cardHeight, x + cardWidth - radius, y + cardHeight);
    ctx.lineTo(x + radius, y + cardHeight);
    ctx.quadraticCurveTo(x, y + cardHeight, x, y + cardHeight - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();

    // Texto al pie de carta (fuera de la imagen, sin tapar la carta)
    // Línea 1: Código a la izquierda y estado de faltantes a la derecha
    ctx.textAlign = "left";
    ctx.fillStyle = "#38bdf8";
    ctx.font = "bold 12px monospace";
    ctx.fillText(carta.codigo, x, y + cardHeight + 17);

    ctx.textAlign = "right";
    ctx.fillStyle = "#f87171";
    ctx.font = "bold 12px system-ui, sans-serif";
    const txtFalta = carta.faltan === 1 ? "Falta 1" : `Faltan ${carta.faltan}`;
    ctx.fillText(txtFalta, x + cardWidth, y + cardHeight + 17);

    // Línea 2: Nombre de la carta
    ctx.textAlign = "left";
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "11px system-ui, sans-serif";
    const nom = (carta.nombreActivo || carta.nombre).length > 22
      ? (carta.nombreActivo || carta.nombre).slice(0, 21) + "…"
      : (carta.nombreActivo || carta.nombre);
    ctx.fillText(nom, x, y + cardHeight + 32);
  }



  return canvas;
}
