export const numeroPuesto = (p) => {
  const n = parseInt(String(p ?? '').replace(/\D/g, ''), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
};

export function winsDe(p) {
  if (p.wins !== undefined && p.wins !== null && !Number.isNaN(Number(p.wins))) return Math.max(0, Number(p.wins));
  return Math.max(0, Math.floor((Number(p.puntos) || 0) / 3));
}

export function repartirPicksDivisibles(participantes, partes) {
  if (!Number.isInteger(partes) || partes < 2) {
    throw new Error('Un producto divisible debe tener al menos 2 partes enteras.');
  }
  if (!Array.isArray(participantes) || participantes.length === 0) return new Map();

  const jugadoresOrdenados = participantes
    .map((jugador, indice) => ({ jugador, indice, puesto: numeroPuesto(jugador.puesto) }))
    .sort((a, b) => {
      if (a.puesto === null && b.puesto !== null) return 1;
      if (a.puesto !== null && b.puesto === null) return -1;
      if (a.puesto !== null && b.puesto !== null && a.puesto !== b.puesto) return a.puesto - b.puesto;
      return winsDe(b.jugador) - winsDe(a.jugador) || a.indice - b.indice;
    })
    .map(({ jugador }) => jugador);

  const picksPorJugador = new Map();
  for (let indicePick = 0; indicePick < partes; indicePick += 1) {
    const jugador = jugadoresOrdenados[indicePick % jugadoresOrdenados.length];
    const picks = picksPorJugador.get(jugador.id) || [];
    picks.push(indicePick + 1);
    picksPorJugador.set(jugador.id, picks);
  }
  return picksPorJugador;
}

export function formatearPicks(picks) {
  if (picks.length === 0) return '';
  if (picks.length === 1) return String(picks[0]);
  return `${picks.slice(0, -1).join(', ')} y ${picks[picks.length - 1]}`;
}
