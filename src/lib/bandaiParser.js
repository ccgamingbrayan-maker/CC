/**
 * Importador de la tabla de posiciones de Bandai TCG+ (texto pegado).
 * Devuelve solo datos del torneo; los pagos se manejan aparte en cuenta_movimientos.
 */

export const EJEMPLO_BANDAI_TEXTO = `Posición	Membership Number	Usuarioname	Puntos de victoria	OMW %	OOMW %
1	0000205267	[BC] JackPoe	12	52%	63.5%
2	0000780406	danieldlora	9	64.5%	52.5%
3	0000014931	Niñojackie	9	52%	59.8%
4	0000934049	Lythrick	6	64.5%	48.9%
5	0000138670	SirCrocodile	6	62.5%	47.8%
6	0000029497	S3ph1	6	52%	56.2%
7	0000569050	[BC] Reikuniga	6	47.8%	56.2%
8	0000148790	Spicynuggets73	6	45.8%	56.7%
9	0000419822	[BC] Glauser	6	41.5%	54.2%
10	0001003598	Nicko22	3	62.5%	48.3%
11	0000934053	Lavendertownboy	3	58.3%	52%
12	0000120197	[BC] Arenas	0	45.8%	53%`;

const ES_CABECERA = /(posici[oó]n|membership|usuario\s*name|puntos de victoria)/i;

function crearParticipante({ puesto, bandaiId, username, puntos, omw }) {
  const pts = Number(puntos) || 0;
  return {
    puesto: String(puesto),
    bandaiId: bandaiId || "",
    nombre: username,
    nickname: username,
    puntos: pts,
    wins: Math.floor(pts / 3),
    omw: omw || "",
  };
}

/**
 * El reconocimiento de capturas (OCR) se eliminó de la aplicación.
 * Se conserva esta función solo para que la pantalla actual de Torneos siga compilando;
 * muestra el mensaje de error que ya maneja la pantalla.
 */
export async function ocrImagenBandai() {
  throw new Error("El reconocimiento de imágenes fue desactivado. Pega el texto de la tabla de Bandai TCG+.");
}

/**
 * Convierte el texto copiado de Bandai TCG+ en una lista de participantes.
 * Acepta columnas separadas por tabulaciones o por espacios.
 */
export function parsearTextoBandai(texto) {
  if (!texto || typeof texto !== "string") return [];

  const lineas = texto
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const participantes = [];

  for (const linea of lineas) {
    if (ES_CABECERA.test(linea)) continue;

    // Caso 1: columnas separadas por tabulaciones (copiado de la tabla web o Excel)
    if (linea.includes("\t")) {
      const c = linea.split("\t").map((x) => x.trim()).filter((x) => x !== "");
      if (c.length >= 3) {
        const puesto = c[0].replace(/\D/g, "") || String(participantes.length + 1);
        let bandaiId = "";
        let username = "";
        let puntos = 0;
        let omw = "";

        if (/^\d{6,14}$/.test(c[1])) {
          bandaiId = c[1];
          username = c[2];
          puntos = c[3];
          omw = c[4];
        } else {
          username = c[1];
          puntos = c[2];
        }

        if (username) {
          participantes.push(crearParticipante({ puesto, bandaiId, username, puntos, omw }));
          continue;
        }
      }
    }

    // Caso 2: una sola línea con espacios: "1 0000205267 [BC] JackPoe 12 52% 63.5%"
    const match = linea.match(/^(\d+)\s+(\d{6,14})\s+(.+?)(?:\s+(\d+)\s+(\d+(?:\.\d+)?%?.*)?)?$/);
    if (match) {
      let username = match[3].trim();
      let puntos = Number(match[4] || 0);

      const subMatch = username.match(/^(.+?)\s+(\d+)$/);
      if (subMatch && !match[4]) {
        username = subMatch[1].trim();
        puntos = Number(subMatch[2]);
      }

      participantes.push(crearParticipante({ puesto: match[1], bandaiId: match[2], username, puntos }));
      continue;
    }

    // Caso 3: separado por 2 o más espacios
    const tokens = linea.split(/\s{2,}/);
    if (tokens.length >= 2) {
      const numPuesto = tokens[0].replace(/\D/g, "");
      if (numPuesto && Number(numPuesto) > 0 && Number(numPuesto) <= 128) {
        let bandaiId = "";
        let username = tokens[1].trim();
        let idxPuntos = 2;

        if (/^\d{6,14}$/.test(username) && tokens[2]) {
          bandaiId = username;
          username = tokens[2].trim();
          idxPuntos = 3;
        }

        if (username) {
          participantes.push(
            crearParticipante({ puesto: numPuesto, bandaiId, username, puntos: tokens[idxPuntos] })
          );
        }
      }
    }
  }

  return participantes;
}
