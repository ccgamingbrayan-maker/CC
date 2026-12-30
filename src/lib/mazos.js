// Cache de sets de la API en memoria para no repetir peticiones
const cacheSets = new Map();

// Helper para mapear el prefijo de un código al set_id exacto en optcgapi.com
function mapearPrefijoASet(codigo) {
  const pref = (codigo || "").toUpperCase().split("-")[0].trim();
  // Estos dos sets se publicaron juntos con el EB04.
  if (pref === "OP14" || pref === "OP15") return `${pref}-EB04`;
  const [, serie, numero] = pref.match(/^(ST|OP|EB|PRB)(\d*)$/) ?? [];
  return serie ? `${serie}-${(numero || (serie === "PRB" ? "1" : "")).padStart(2, "0")}` : pref;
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

const ARTE_ESPECIAL = /parallel|alternate art|alt art|manga|\(sp\)|super leader|pandaman art/i;

// Arte alternativo o rareza alta (Parallel, Alternate Art, Manga, SP): lo dice el nombre, la rareza o el final _p1 / _r1 de la foto.
export function esVersionEspecial(c) {
  const foto = `${c.card_image_id || c.id || ""} ${c.card_image || c.imagen || ""}`;
  return ARTE_ESPECIAL.test(c.card_name || c.nombre || "")
    || /_[pr]\d/i.test(foto)
    || /^(sp|manga)$/i.test(c.rarity || c.rareza || "");
}

export const normalPrimero = (a, b) => esVersionEspecial(a) - esVersionEspecial(b);

export const fotoOnePiece = (codigo) => `https://www.optcgapi.com/media/static/Card_Images/${codigo}.jpg`;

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
            cartasPorCodigo.set(cod, { normal: null, aa: null });
          }
          const grupo = cartasPorCodigo.get(cod);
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

    const normalCard = grupo?.normal ?? null;
    const aaCard = grupo?.aa ?? null;

    // URL garantizada de la carta base (sin _p)
    const baseImagen = normalCard?.card_image || fotoOnePiece(rawCode);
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

  // Prueba cada dirección en orden y se queda con la primera que cargue.
  const cargarImagen = async (direcciones) => {
    for (const { src, cors } of direcciones) {
      const img = new Image();
      if (cors) img.crossOrigin = "anonymous";
      img.src = src;
      const cargo = await new Promise((listo) => {
        img.onload = () => listo(true);
        img.onerror = () => listo(false);
      });
      if (cargo) return img;
    }
    return null;
  };
  const cargarImagenCarta = (url) => cargarImagen([
    { src: `https://images.weserv.nl/?url=${encodeURIComponent(url)}&w=320&output=jpg`, cors: true },
    { src: url },
  ]);

  const [fondoImg, ...imagenesCargadas] = await Promise.all([
    cargarImagen([{ src: "/img/deck-bg.jpg" }, { src: "/img/one-piece-map.jpg" }]),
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
    ctx.roundRect(x, y, cardWidth, cardHeight, radius);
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
    ctx.roundRect(x, y, cardWidth, cardHeight, radius);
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
    const nombre = carta.nombreActivo || carta.nombre;
    ctx.fillText(nombre.length > 22 ? `${nombre.slice(0, 21)}…` : nombre, x, y + cardHeight + 32);
  }

  return canvas;
}
