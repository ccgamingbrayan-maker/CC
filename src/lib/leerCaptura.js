import { agruparPalabras, esId, ubicarPuntos } from './capturaTorneo.js';

// Lee el texto de una imagen dentro del navegador: la captura no se envía a ningún lado.
// El lector pesa unos 7 MB y solo se descarga la primera vez que se usa.
let lector = null;

async function abrirLector() {
  const [{ createWorker }, { default: workerPath }, { default: corePath }] = await Promise.all([
    import('tesseract.js'),
    import('tesseract.js/dist/worker.min.js?url'),
    import('tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url'),
  ]);
  const absoluta = (ruta) => new URL(ruta, window.location.origin).href;
  return createWorker('eng', 1, {
    workerPath: absoluta(workerPath),
    corePath: absoluta(corePath),
    langPath: absoluta('/ocr'),
    workerBlobURL: false,
  });
}

// Agranda la imagen y la deja en letras oscuras sobre fondo claro, que es como mejor se lee.
async function prepararImagen(archivo) {
  const imagen = await createImageBitmap(archivo);
  const escala = Math.min(3, Math.max(1, 1600 / imagen.width));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.round(imagen.width * escala);
  lienzo.height = Math.round(imagen.height * escala);
  const ctx = lienzo.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  const datos = ctx.getImageData(0, 0, lienzo.width, lienzo.height);
  const p = datos.data;
  let suma = 0;
  for (let i = 0; i < p.length; i += 4) {
    const gris = p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11;
    p[i] = gris;
    suma += gris;
  }
  const oscura = suma / (p.length / 4) < 115;
  for (let i = 0; i < p.length; i += 4) {
    const gris = oscura ? 255 - p[i] : p[i];
    p[i] = gris;
    p[i + 1] = gris;
    p[i + 2] = gris;
  }
  ctx.putImageData(datos, 0, 0);
  return lienzo;
}

const VECES = 5;

// Recorta el número de una casilla y lo repite en fila: un dígito solo se lee mal, varios iguales no.
function repetir(imagen, { left, top, width, height }) {
  const { data } = imagen.getContext('2d').getImageData(left, top, width, height);
  const orden = Array.from({ length: width * height }, (_, i) => data[i * 4]).sort((a, b) => a - b);
  const fondo = orden[Math.floor(orden.length * 0.7)];
  const tinta = Math.max(40, (fondo - orden[0]) * 0.4);
  let [x0, y0, x1, y1] = [width, height, -1, -1];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (fondo - data[(y * width + x) * 4] < tinta) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  }
  if (x1 < 0) return null;
  const [w, h] = [x1 - x0 + 3, y1 - y0 + 3];
  const alto = 40;
  const ancho = Math.round((w * alto) / h);
  const lienzo = document.createElement('canvas');
  lienzo.width = VECES * (ancho + 30) + 30;
  lienzo.height = alto + 50;
  const ctx = lienzo.getContext('2d');
  ctx.fillStyle = `rgb(${fondo}, ${fondo}, ${fondo})`;
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  for (let i = 0; i < VECES; i += 1) ctx.drawImage(imagen, left + x0 - 1, top + y0 - 1, w, h, 30 + i * (ancho + 30), 25, ancho, alto);
  return lienzo;
}

// Devuelve las filas de texto de la imagen: [["1", "0000205267", "Nombre", "12"], …]
export async function leerFilasDeCaptura(archivo) {
  const imagen = await prepararImagen(archivo).catch(() => {
    throw new Error('No se pudo abrir la imagen. Usa una captura en PNG o JPG.');
  });
  lector ??= abrirLector();
  let worker;
  try {
    worker = await lector;
  } catch {
    lector = null;
    throw new Error('No se pudo cargar el lector. Revisa tu internet e intenta de nuevo.');
  }
  const leerCon = async (modo) => {
    await worker.setParameters({ tessedit_pageseg_mode: modo, tessedit_char_whitelist: '' });
    const { data } = await worker.recognize(imagen, {}, { blocks: true });
    return (data.blocks || []).flatMap((b) => b.paragraphs).flatMap((p) => p.lines).flatMap((l) => l.words)
      .map((w) => ({ texto: w.text, x0: w.bbox.x0, x1: w.bbox.x1, y0: w.bbox.y0, y1: w.bbox.y1 }));
  };
  // Texto disperso (11) encuentra las palabras aunque estén en columnas o tarjetas.
  // Sin números de Bandai (Riftbound) se lee mejor renglón por renglón (6).
  let palabras = await leerCon('11');
  if (!palabras.some((p) => esId(p.texto))) palabras = await leerCon('6');
  const grupos = agruparPalabras(palabras);

  // Un número solo (los puntos) se le puede escapar: esa casilla se vuelve a leer aparte.
  // Solo vale si la mayoría de las repeticiones coincide.
  const faltan = ubicarPuntos(grupos, imagen.width, imagen.height);
  if (faltan.length > 0) await worker.setParameters({ tessedit_pageseg_mode: '7', tessedit_char_whitelist: '0123456789' });
  for (const { zona, poner } of faltan) {
    const casilla = repetir(imagen, zona);
    if (!casilla) continue;
    // El lector las devuelve pegadas ("66666" es un 6 y "1212121212" un 12) y a veces se come o agrega una.
    const todo = (await worker.recognize(casilla)).data.text.replace(/\s/g, '');
    const cifras = Math.abs(todo.length - VECES) <= 1 ? 1 : 2;
    const leidos = todo.match(new RegExp(`\\d{${cifras}}`, 'g')) || [];
    const texto = leidos.find((v) => leidos.filter((o) => o === v).length > VECES / 2);
    if (texto) poner(texto);
  }
  return grupos.map((g) => g.map((p) => p.texto));
}
