import { useId } from "react";

/* Una C con forma de carta: marco redondeado, abierto a la derecha */
const C = "M20 11V5a5 5 0 0 0-5-5H5a5 5 0 0 0-5 5v22a5 5 0 0 0 5 5h10a5 5 0 0 0 5-5v-6";
const ATRAS = "translate(7 7.5) rotate(-8 10 32)";
const FRENTE = "translate(33 6) rotate(8 10 32)";

/* Las dos cartas en C son el "CC" del nombre, por eso el texto sigue en "GamingStore" */
export default function Logo() {
  const corte = useId();
  return (
    <>
      <svg className="logo-cc" viewBox="-1 0 65 45" fill="none" strokeWidth="7" aria-hidden="true">
        <mask id={corte} maskUnits="userSpaceOnUse" x="-2" y="-2" width="67" height="49">
          <path fill="#fff" d="M-2-2h67v49H-2z" />
          <path stroke="#000" strokeWidth="12" transform={FRENTE} d={C} />
        </mask>
        <g mask={`url(#${corte})`}>
          <path stroke="currentColor" transform={ATRAS} d={C} />
        </g>
        <path className="logo-cc-frente" transform={FRENTE} d={C} />
      </svg>
      <span className="solo-lector">CC</span>
      <span>GamingStore</span>
    </>
  );
}
