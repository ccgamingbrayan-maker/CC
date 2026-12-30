// Une nombres de clases y descarta los vacíos: cn("a", activo && "b")
export const cn = (...clases) => clases.filter(Boolean).join(" ");
