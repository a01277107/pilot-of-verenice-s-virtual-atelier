import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AdminLayout } from "@/components/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Plus, Edit2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Product, CATEGORY_LABELS } from "@/types/shop";
import { ConfirmationModal } from "@/components/ConfirmationModal";

const AdminProducts = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase.from("products").select("*").order("created_at", { ascending: false });
    if (data) setProducts(data as Product[]);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const remove = async (id: string) => {
    setActingId(id);
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) {
      // Si tiene historial asociado (p. ej. variantes ligadas a pedidos), ocultamos en vez de borrar.
      const { error: hideError } = await supabase.from("products").update({ is_active: false }).eq("id", id);
      if (hideError) {
        toast.error(error.message);
      } else {
        toast.success("No se pudo eliminar por historial; producto ocultado.");
      }
    } else {
      toast.success("Eliminado");
    }
    setActingId(null);
    load();
  };

  const requestDelete = (product: Product) => {
    setProductToDelete(product);
    setShowModal(true);
  };

  const closeDeleteModal = () => {
    if (actingId) return;
    setShowModal(false);
    setProductToDelete(null);
  };

  const confirmDelete = async () => {
    if (!productToDelete) return;
    await remove(productToDelete.id);
    setShowModal(false);
    setProductToDelete(null);
  };

  const toggleActive = async (p: Product) => {
    setActingId(p.id);
    const { error } = await supabase.from("products").update({ is_active: !p.is_active }).eq("id", p.id);
    if (error) {
      toast.error("No se pudo actualizar estado: " + error.message);
      setActingId(null);
      return;
    }
    toast.success(!p.is_active ? "Producto activado" : "Producto ocultado");
    setActingId(null);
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
                      <button
                        onClick={() => toggleActive(p)}
                        disabled={actingId === p.id}
                        className={`text-xs uppercase tracking-widest px-2 py-1 disabled:opacity-60 ${p.is_active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                      >
                        {p.is_active ? "Activo" : "Oculto"}
                      </button>
                    </td>
                    <td className="p-3 text-right">
                      <div className="flex gap-2 justify-end">
                        <Button asChild size="sm" variant="ghost" disabled={actingId === p.id}><Link to={`/admin/editar/${p.id}`}><Edit2 className="h-4 w-4" /></Link></Button>
                        <Button size="sm" variant="ghost" disabled={actingId === p.id} onClick={() => requestDelete(p)}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmationModal
        isOpen={showModal}
        onClose={closeDeleteModal}
        onConfirm={confirmDelete}
        title="Eliminar producto"
        description={`¿Seguro que deseas eliminar \"${productToDelete?.title ?? "este producto"}\"? Esta acción puede ocultarlo si tiene historial asociado.`}
      />
    </AdminLayout>
  );
};

export default AdminProducts;
