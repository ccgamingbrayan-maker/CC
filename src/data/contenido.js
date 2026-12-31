// Fotos extra y contenido de los productos sellados y accesorios, según su foto principal.
const FOTOS = "/img/productos/";
const SOBRE = { imagen: `${FOTOS}sobre-op18.webp`, texto: "Sobre de OP18" };
const DONES = [
  { imagen: `${FOTOS}don-op18-gunko.webp`, texto: "Carta DON!! de Saint Gunko" },
  { imagen: `${FOTOS}don-op18-luffy.webp`, texto: "Carta DON!! de Luffy" },
];
const DECK_BOX = { fotos: [{ imagen: `${FOTOS}deck-box-abierta.webp`, texto: "Los dos diseños, uno abierto" }], incluye: [] };

const starter = (numero, lider) => ({
  [`${FOTOS}starter-st${numero}.webp`]: {
    fotos: [{ imagen: `${FOTOS}starter-st${numero}-contenido.webp`, texto: "Lo que trae el mazo" }, { imagen: `${FOTOS}sobre-op16.webp`, texto: "Sobre de OP16" }],
    incluye: [`Mazo de ${lider} listo para jugar, de 51 cartas`, "10 cartas DON!!", "1 sobre de OP16, de 12 cartas", "1 tapete de papel"],
  },
});

const miniCase = (diseno, personaje) => ({
  [`${FOTOS}mini-case-${diseno}.webp`]: {
    fotos: [{ imagen: `${FOTOS}mini-case-${diseno}-carta.webp`, texto: `Carta promocional de ${personaje}` }, { imagen: `${FOTOS}sobre-op17.webp`, texto: "Sobre de OP17" }],
    incluye: [`1 mini case de ${personaje}`, `1 carta promocional de ${personaje}`, "2 sobres de OP17, de 12 cartas cada uno"],
  },
});

const CONTENIDO = {
  ...miniCase("shanks-verde-oscuro", "Shanks"),
  ...miniCase("shanks-verde-claro", "Shanks"),
  ...miniCase("luffy-rojo", "Luffy"),
  ...miniCase("luffy-amarillo", "Luffy"),
  ...miniCase("hancock-morado", "Boa Hancock"),
  ...miniCase("hancock-rosado", "Boa Hancock"),
  ...starter(31, "Luffy"),
  ...starter(33, "Kuzan"),
  ...starter(34, "Katakuri"),
  ...starter(35, "Sabo"),
  ...starter(36, "Kid"),
  [`${FOTOS}caja-eb05.webp`]: {
    fotos: [{ imagen: `${FOTOS}sobre-eb05.webp`, texto: "Sobre de EB05" }],
    incluye: ["24 sobres de EB05", "12 cartas en cada sobre"],
  },
  [`${FOTOS}caja-op18.webp`]: {
    fotos: [SOBRE],
    incluye: ["24 sobres de OP18", "12 cartas en cada sobre"],
  },
  [`${FOTOS}double-pack-op18.webp`]: {
    fotos: [SOBRE, ...DONES],
    incluye: ["2 sobres de OP18, de 12 cartas cada uno", "1 carta DON!! al azar, de 2 diseños"],
  },
  [`${FOTOS}double-pack-op18-caja.webp`]: {
    fotos: [{ imagen: `${FOTOS}double-pack-op18.webp`, texto: "Una unidad del Double Pack" }, SOBRE, ...DONES],
    incluye: ["8 Double Pack de OP18", "En total, 16 sobres de 12 cartas", "8 cartas DON!! al azar, de 2 diseños"],
  },
  [`${FOTOS}caja-unleashed.webp`]: {
    fotos: [{ imagen: `${FOTOS}sobre-unleashed.webp`, texto: "Sobre de Unleashed" }],
    incluye: ["24 sobres de Unleashed", "14 cartas en cada sobre"],
  },
  [`${FOTOS}vault-unleashed.webp`]: {
    fotos: [{ imagen: `${FOTOS}vault-unleashed-contenido.webp`, texto: "Lo que trae la caja" }, { imagen: `${FOTOS}sobre-unleashed.webp`, texto: "Sobre de Unleashed" }],
    incluye: ["6 sobres de Unleashed, de 14 cartas cada uno", "36 runas básicas, 6 de cada color", "3 fichas de arte completo", "2 separadores", "Caja para guardar cartas"],
  },
  [`${FOTOS}vault-radiance.webp`]: {
    fotos: [{ imagen: `${FOTOS}vault-radiance-contenido.webp`, texto: "Lo que trae la caja" }, { imagen: `${FOTOS}sobre-radiance.webp`, texto: "Sobre de Radiance" }],
    incluye: ["6 sobres de Radiance, de 14 cartas cada uno", "36 runas básicas, 6 de cada color", "3 fichas de arte completo", "2 separadores", "Caja para guardar cartas"],
  },
  [`${FOTOS}showdown-radiance.webp`]: {
    fotos: [{ imagen: `${FOTOS}showdown-radiance-contenido.webp`, texto: "Lo que trae el set" }, { imagen: `${FOTOS}sobre-radiance.webp`, texto: "Sobre de Radiance" }],
    incluye: ["2 mazos listos para jugar, de 56 cartas: Evelynn y Seraphine", "2 sobres de Radiance, de 14 cartas cada uno", "2 cajas plegables para los mazos", "2 tapetes de papel", "Reglamento"],
  },
  [`${FOTOS}caja-2400-morada.webp`]: {
    fotos: [],
    incluye: ["1 caja con 4 ventanas para mostrar cartas", "4 soportes para que las cartas no se caigan", "24 separadores de colores"],
  },
  [`${FOTOS}deck-box-one-piece-chopper.webp`]: {
    fotos: [{ imagen: `${FOTOS}deck-box-one-piece-chopper-abierta.webp`, texto: "La deck box abierta, con cartas" }],
    incluye: [],
  },
  [`${FOTOS}deck-box-one-piece-frutas.webp`]: {
    fotos: [{ imagen: `${FOTOS}deck-box-one-piece-frutas-abierta.webp`, texto: "La deck box abierta, con cartas" }],
    incluye: [],
  },
  [`${FOTOS}deck-box-gran-ola.webp`]: DECK_BOX,
  [`${FOTOS}deck-box-noche-estrellada.webp`]: DECK_BOX,
  [`${FOTOS}carpeta-naranja.webp`]: {
    fotos: [{ imagen: `${FOTOS}carpeta-bolsillos.webp`, texto: "Las cartas entran por el lado" }],
    incluye: [],
  },
};

export const contenidoDe = (imagen) => CONTENIDO[imagen] ?? { fotos: [], incluye: [] };
