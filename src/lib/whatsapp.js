// Los celulares colombianos tienen 10 dígitos; si ya viene con indicativo se respeta. Sin teléfono responde null.
export function enlaceWhatsapp(telefono, texto) {
  const digitos = String(telefono || '').replace(/\D/g, '');
  if (!digitos) return null;
  return `https://wa.me/${digitos.length === 10 ? `57${digitos}` : digitos}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`;
}
