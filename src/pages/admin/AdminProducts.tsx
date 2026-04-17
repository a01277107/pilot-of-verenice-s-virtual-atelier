import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AdminLayout } from "@/components/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Plus, Edit2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Product, CATEGORY_LABELS } from "@/types/shop";

const AdminProducts = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("products").select("*").order("created_at", { ascending: false });
    if (data) setProducts(data as Product[]);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const remove = async (id: string) => {
    if (!confirm("¿Eliminar este producto?")) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Eliminado"); load(); }
  };

  const toggleActive = async (p: Product) => {
    await supabase.from("products").update({ is_active: !p.is_active }).eq("id", p.id);
    load();
  };

  return (
    <AdminLayout>
      <div className="flex items-center justify-between mb-6">
        <h1 className="font-serif text-3xl text-primary">Productos</h1>
        <Button asChild className="bg-primary text-primary-foreground">
          <Link to="/admin/nuevo"><Plus className="h-4 w-4 mr-2" /> Nuevo producto</Link>
        </Button>
      </div>

      {loading ? <p>Cargando…</p> : products.length === 0 ? (
        <p className="text-muted-foreground italic py-12 text-center">
          Aún no hay productos. Crea el primero.
        </p>
      ) : (
        <div className="bg-card border border-border overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-secondary text-left">
              <tr>
                <th className="p-3">Imagen</th>
                <th className="p-3">Título</th>
                <th className="p-3">Categoría</th>
                <th className="p-3">Precio</th>
                <th className="p-3">Estado</th>
                <th className="p-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {products.map(p => {
                const img = p.ai_image_url || p.flat_image_url;
                return (
                  <tr key={p.id} className="border-t border-border">
                    <td className="p-3">
                      {img ? <img src={img} alt="" className="w-12 h-14 object-cover" /> : <div className="w-12 h-14 bg-muted" />}
                    </td>
                    <td className="p-3 font-medium">{p.title}</td>
                    <td className="p-3 text-muted-foreground">{CATEGORY_LABELS[p.category]}</td>
                    <td className="p-3">${Number(p.price).toLocaleString("es-MX")}</td>
                    <td className="p-3">
                      <button onClick={() => toggleActive(p)} className={`text-xs uppercase tracking-widest px-2 py-1 ${p.is_active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                        {p.is_active ? "Activo" : "Oculto"}
                      </button>
                    </td>
                    <td className="p-3 text-right">
                      <div className="flex gap-2 justify-end">
                        <Button asChild size="sm" variant="ghost"><Link to={`/admin/editar/${p.id}`}><Edit2 className="h-4 w-4" /></Link></Button>
                        <Button size="sm" variant="ghost" onClick={() => remove(p.id)}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </AdminLayout>
  );
};

export default AdminProducts;
