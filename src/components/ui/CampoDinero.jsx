import Campo from './Campo.jsx';

// Pesos con puntos de miles mientras se escribe. `valor` es número, o null si está vacío.
export default function CampoDinero({ valor, onCambiar, ...resto }) {
  return (
    <Campo
      inputMode='numeric'
      autoComplete='off'
      placeholder='0'
      value={valor == null ? '' : valor.toLocaleString('es-CO')}
      onChange={(e) => {
        const digitos = e.target.value.replace(/\D/g, '').slice(0, 12);
        onCambiar(digitos ? Number(digitos) : null);
      }}
      {...resto}
    />
  );
}
