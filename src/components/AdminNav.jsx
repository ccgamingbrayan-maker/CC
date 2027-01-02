import { Link, useLocation } from "react-router-dom";
import { Boxes, Inbox, ShoppingBag, TicketPercent, Trophy, Users, Wallet } from "lucide-react";
import "./AdminNav.css";

const SECCIONES = [
  { ruta: "/admin/pedidos", texto: "Pedidos", Icono: ShoppingBag },
  { ruta: "/admin/inventario", texto: "Inventario", Icono: Boxes },
  { ruta: "/admin/cupones", texto: "Cupones", Icono: TicketPercent },
  { ruta: "/admin/torneos", texto: "Torneos", Icono: Trophy },
  { ruta: "/admin/clientes", texto: "Clientes", Icono: Users },
  { ruta: "/admin/solicitudes", texto: "Solicitudes", Icono: Inbox },
  { ruta: "/admin/finanzas", texto: "Finanzas", Icono: Wallet },
];

// Único menú de administración: RutaAdmin lo muestra en todas las páginas de /admin.
export default function AdminNav() {
  const { pathname } = useLocation();
  // Precios se abre desde Inventario.
  const actual = pathname === "/admin/precios" ? "/admin/inventario" : pathname;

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
