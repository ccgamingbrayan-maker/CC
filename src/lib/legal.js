// Fecha de los documentos legales. Al cambiarlos, cambia también esta fecha: queda guardada con cada autorización.
export const VERSION_LEGAL = "2026-12-30";
export const VIGENTE_DESDE = "30 de diciembre de 2026";

// dias: plazo máximo de respuesta en días hábiles.
export const TIPOS_SOLICITUD = [
  { id: "peticion", texto: "Pregunta o petición", dias: 15 },
  { id: "queja", texto: "Queja o reclamo", dias: 15 },
  { id: "retracto", texto: "Devolver una compra (retracto)", dias: 15 },
  { id: "garantia", texto: "Garantía de un producto", dias: 15 },
  { id: "reversion", texto: "Reversión de un pago", dias: 15 },
  { id: "datos_consulta", texto: "Saber qué datos míos tienen", dias: 10 },
  { id: "datos_reclamo", texto: "Corregir o borrar mis datos", dias: 15 },
];

export const tipoSolicitud = (id) => TIPOS_SOLICITUD.find((t) => t.id === id) ?? TIPOS_SOLICITUD[0];

// Cuenta de lunes a viernes sin descontar festivos, así la fecha nunca queda más tarde que la legal.
export function fechaLimite(desde, dias) {
  const f = new Date(desde);
  let faltan = dias;
  while (faltan > 0) {
    f.setDate(f.getDate() + 1);
    if (f.getDay() !== 0 && f.getDay() !== 6) faltan -= 1;
  }
  return f;
}
