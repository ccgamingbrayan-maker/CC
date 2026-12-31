import { Link, useLocation } from "react-router-dom";
import { Inbox, Layers, Package, ShoppingBag, Tags, TicketPercent, Trophy, Users } from "lucide-react";
import "./AdminNav.css";

const SECCIONES = [
  { ruta: "/admin/pedidos", texto: "Pedidos", Icono: ShoppingBag },
  { ruta: "/admin/agregar", texto: "Cartas", Icono: Layers },
  { ruta: "/admin/agregar?tab=accesorios", texto: "Accesorios", Icono: Package },
  { ruta: "/admin/precios", texto: "Precios", Icono: Tags },
  { ruta: "/admin/cupones", texto: "Cupones", Icono: TicketPercent },
  { ruta: "/admin/torneos", texto: "Torneos", Icono: Trophy },
  { ruta: "/admin/clientes", texto: "Clientes", Icono: Users },
  { ruta: "/admin/solicitudes", texto: "Solicitudes", Icono: Inbox },
];

// Único menú de administración: RutaAdmin lo muestra en todas las páginas de /admin.
export default function AdminNav() {
  const { pathname, search } = useLocation();
  const accesorios = new URLSearchParams(search).get("tab") === "accesorios";
  const actual = pathname === "/admin/agregar" && accesorios ? `${pathname}?tab=accesorios` : pathname;

  return (
    <nav className="admin-nav" aria-label="Administración">
      <div className="admin-nav-inner">
        {SECCIONES.map(({ ruta, texto, Icono }) => (
          <Link key={ruta} to={ruta} aria-current={ruta === actual ? "page" : undefined}>
            <Icono size={16} aria-hidden="true" />
            {texto}
          </Link>
        ))}
      </div>
    </nav>
  );
}
