import { useSyncExternalStore } from "react";

const CLAVE = "ccg_tema";
const oyentes = new Set();
const sistemaClaro = window.matchMedia("(prefers-color-scheme: light)");

function valido(tema) {
  return tema === "claro" || tema === "oscuro" ? tema : null;
}

function guardado() {
  try {
    return valido(localStorage.getItem(CLAVE));
  } catch {
    return null;
  }
}

// index.html ya puso el tema antes de pintar; aquí solo se mantiene al día.
function leer() {
  return valido(document.documentElement.dataset.tema) ?? "claro";
}

function aplicar(tema) {
  if (tema === leer()) return;
  // Sin transiciones durante el cambio: si no, los textos tardan más que su fondo y no se leen.
  const raiz = document.documentElement;
  raiz.classList.add("cambiando-tema");
  raiz.dataset.tema = tema;
  getComputedStyle(raiz).color;
  requestAnimationFrame(() => requestAnimationFrame(() => raiz.classList.remove("cambiando-tema")));
  oyentes.forEach((avisar) => avisar());
}

function segunSistema() {
  return sistemaClaro.matches ? "claro" : "oscuro";
}

// Sin una elección guardada, la web sigue al sistema.
sistemaClaro.addEventListener("change", () => {
  if (!guardado()) aplicar(segunSistema());
});

// Cambiar el tema en una pestaña lo cambia en las demás.
window.addEventListener("storage", (e) => {
  if (e.key === CLAVE || e.key === null) aplicar(guardado() ?? segunSistema());
});

export function alternarTema() {
  const nuevo = leer() === "claro" ? "oscuro" : "claro";
  try {
    localStorage.setItem(CLAVE, nuevo);
  } catch {
    // Sin almacenamiento (modo privado) el cambio dura hasta recargar.
  }
  aplicar(nuevo);
}

export function useTema() {
  return useSyncExternalStore(
    (avisar) => {
      oyentes.add(avisar);
      return () => oyentes.delete(avisar);
    },
    leer,
  );
}
