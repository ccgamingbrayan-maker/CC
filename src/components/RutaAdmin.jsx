import { Suspense } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../lib/AuthContext.jsx";
import AdminNav from "./AdminNav.jsx";
import Cargando from "./Cargando.jsx";

// Envuelve rutas que solo el admin puede ver.
export default function RutaAdmin({ children }) {
  const { user, esAdmin, cargando } = useAuth();

  if (cargando) return <Cargando />;
  if (!esAdmin) {
    if (user) return <Navigate to="/perfil?tab=torneos" replace />;
    return <Navigate to="/login" replace />;
  }

  return (
    <>
      <AdminNav />
      <Suspense fallback={<Cargando />}>{children}</Suspense>
    </>
  );
}
