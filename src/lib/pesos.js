export const pesos = (n) => `${n < 0 ? '-' : ''}$${Math.abs(Math.round(n || 0)).toLocaleString('es-CO')}`;
