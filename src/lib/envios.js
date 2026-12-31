// Páginas de rastreo. Las que reciben la guía en el enlace la abren ya escrita.
const RASTREO = {
  Servientrega: (guia) => `https://www.servientrega.com/wps/portal/rastreo-envio/detalle?id=${guia}`,
  Interrapidísimo: () => "https://siguetuenvio.interrapidisimo.com/",
  Coordinadora: (guia) => `https://coordinadora.com/rastreo/rastreo-de-guia/detalle-de-rastreo-de-guia/?guia=${guia}`,
  Envía: () => "https://envia.co/",
  TCC: () => "https://tcc.com.co/rastreo/",
};

export const TRANSPORTADORAS = Object.keys(RASTREO);

// Devuelve null si la transportadora no tiene página de rastreo conocida.
export const enlaceRastreo = (transportadora, guia) =>
  Object.hasOwn(RASTREO, transportadora ?? "") && guia ? RASTREO[transportadora](encodeURIComponent(guia)) : null;
