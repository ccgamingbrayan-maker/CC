// Casilla de aceptación. El texto puede llevar enlaces.
export default function Casilla({ children, ...resto }) {
  return (
    <label className="ui-casilla">
      <input type="checkbox" {...resto} />
      <span>{children}</span>
    </label>
  );
}
