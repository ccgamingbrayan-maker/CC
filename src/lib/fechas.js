// Las fechas se guardan como AAAA-MM-DD, siempre con el día de Colombia.
export const fechaLocal = (t) => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'America/Bogota' });
export const hoy = () => fechaLocal(Date.now());
export const fechaCorta = (f, mas) => new Date(`${f}T12:00:00`).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', ...mas });
