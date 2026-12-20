import { AdminGuard } from "./AdminGuard";
import { AdminLayout } from "./AdminLayout";

/** Todo /admin: primero la guarda, luego el layout del panel con la página en su Outlet. */
export default function AdminArea() {
  return (
    <AdminGuard>
      <AdminLayout />
    </AdminGuard>
  );
}
