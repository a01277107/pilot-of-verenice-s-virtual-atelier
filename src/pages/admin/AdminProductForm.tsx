import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { deleteProductImages, uploadProductImage } from "@/lib/images/storage";
import { formatBytes } from "@/lib/images/compress";
import { catalogKeys } from "@/features/catalog/api";
import { useNavigate, useParams } from "react-router";
import { AdminLayout } from "@/components/AdminLayout";
import { supabase } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Trash2, Plus, Upload } from "lucide-react";
import { CATEGORY_LABELS, ProductCategory, Season, SEASON_LABELS } from "@/types/shop";
import { ConfirmationModal } from "@/components/ConfirmationModal";

interface VariantInput { id?: string; size: string; color: string; stock: number; }
interface ExistingVariant { id: string; size: string; color: string; stock: number; }

const AdminProductForm = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const editing = !!id;
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState<"flat" | "ai" | null>(null);

  const [form, setForm] = useState({
    title: "", description: "", price: 0,
    category: "blusas" as ProductCategory,
    season: "primavera_verano" as Season | "",
    flat_image_url: "", ai_image_url: "",
    is_jewelry: false, is_christmas: false, is_active: true,
  });
  const [variants, setVariants] = useState<VariantInput[]>([
    { size: "", color: "", stock: 0 },
  ]);
  const [showModal, setShowModal] = useState(false);
  const [variantToDelete, setVariantToDelete] = useState<number | null>(null);
  const queryClient = useQueryClient();
  // Imágenes guardadas al abrir el formulario y las subidas en esta sesión:
  // permiten borrar del bucket lo que quede sin usar.
  const savedImages = useRef<string[]>([]);
  const uploadedImages = useRef<string[]>([]);

  const requestDeleteVariant = (index: number) => {
    setVariantToDelete(index);
    setShowModal(true);
  };

  const closeDeleteVariantModal = () => {
    if (loading) return;
    setShowModal(false);
    setVariantToDelete(null);
  };

  const confirmDeleteVariant = () => {
    if (variantToDelete === null) return;
    setVariants((current) => current.filter((_, idx) => idx !== variantToDelete));
    setShowModal(false);
    setVariantToDelete(null);
  };

  useEffect(() => {
    document.title = editing ? "Editar producto" : "Nuevo producto";
    if (editing && id) {
      (async () => {
        const { data: p } = await supabase.from("products").select("*").eq("id", id).maybeSingle();
        const { data: v } = await supabase.from("product_variants").select("*").eq("product_id", id);
        if (p) savedImages.current = [p.flat_image_url, p.ai_image_url].filter((u): u is string => Boolean(u));
        if (p) setForm({
          title: p.title, description: p.description || "", price: Number(p.price),
          category: p.category, season: p.season || "",
          flat_image_url: p.flat_image_url || "", ai_image_url: p.ai_image_url || "",
          is_jewelry: p.is_jewelry, is_christmas: p.is_christmas, is_active: p.is_active,
        });
        if (v && v.length) setVariants(v.map((x: ExistingVariant) => ({ id: x.id, size: x.size, color: x.color, stock: x.stock })));
      })();
    }
  }, [id, editing]);

  const upload = async (file: File, kind: "flat" | "ai") => {
    setUploading(kind);
    try {
      const result = await uploadProductImage(file);
      uploadedImages.current.push(result.url);
      setForm(f => ({ ...f, [kind === "flat" ? "flat_image_url" : "ai_image_url"]: result.url }));
      toast.success(`Imagen optimizada: ${formatBytes(result.originalBytes)} → ${formatBytes(result.full.blob.size)}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo subir la imagen");
    } finally {
      setUploading(null);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const payload = {
      title: form.title,
      description: form.description || null,
      price: form.price,
      category: form.category,
      season: form.is_jewelry ? null : (form.season || null),
      flat_image_url: form.flat_image_url || null,
      ai_image_url: form.ai_image_url || null,
      is_jewelry: form.is_jewelry,
      is_christmas: form.is_christmas,
      is_active: form.is_active,
    };

    let productId = id;
    if (editing) {
      const { error } = await supabase.from("products").update(payload).eq("id", id!);
      if (error) { toast.error(error.message); setLoading(false); return; }
    } else {
      const { data, error } = await supabase.from("products").insert(payload).select().single();
      if (error) { toast.error(error.message); setLoading(false); return; }
      productId = data.id;
    }

    // Variantes: actualizamos/insertamos por llave única (product_id, size, color)
    // y retiramos las obsoletas sin romper historial (FK en order_items).
    const normalized = variants
      .map((v) => ({
        size: v.size.trim(),
        color: v.color.trim(),
        stock: Math.max(0, Number(v.stock) || 0),
      }))
      .filter((v) => v.size && v.color);

    const desiredByKey = new Map<string, { size: string; color: string; stock: number }>();
    for (const v of normalized) {
      const key = `${v.size.toLowerCase()}::${v.color.toLowerCase()}`;
      if (desiredByKey.has(key)) {
        toast.error(`Variante duplicada: ${v.size} / ${v.color}`);
        setLoading(false);
        return;
      }
      desiredByKey.set(key, v);
    }

    const { data: existingVariants, error: existingError } = await supabase
      .from("product_variants")
      .select("id, size, color")
      .eq("product_id", productId!);

    if (existingError) {
      toast.error("No se pudieron consultar variantes existentes: " + existingError.message);
      setLoading(false);
      return;
    }

    const desiredRows = Array.from(desiredByKey.values()).map((v) => ({
      product_id: productId!,
      size: v.size,
      color: v.color,
      stock: v.stock,
    }));

    if (desiredRows.length) {
      const { data: upsertedRows, error: upsertError } = await supabase
        .from("product_variants")
        .upsert(desiredRows, { onConflict: "product_id,size,color" })
        .select("id, size, color");

      if (upsertError) {
        toast.error("Error en variantes: " + upsertError.message);
        setLoading(false);
        return;
      }

      const keepIds = new Set((upsertedRows || []).map((x: { id: string }) => x.id));
      const stale = (existingVariants || []).filter((x: { id: string }) => !keepIds.has(x.id));

      for (const row of stale) {
        const { error: deleteError } = await supabase
          .from("product_variants")
          .delete()
          .eq("id", row.id);

        if (deleteError) {
          const { error: retireError } = await supabase
            .from("product_variants")
            .update({ stock: 0 })
            .eq("id", row.id);

          if (retireError) {
            toast.error(`No se pudo retirar la variante ${row.size}/${row.color}: ${retireError.message}`);
            setLoading(false);
            return;
          }
        }
      }
    } else {
      // Si no quedaron variantes en el formulario, intentamos eliminar; si hay historial, solo agotamos stock.
      for (const row of existingVariants || []) {
        const { error: deleteError } = await supabase
          .from("product_variants")
          .delete()
          .eq("id", row.id);

        if (deleteError) {
          const { error: retireError } = await supabase
            .from("product_variants")
            .update({ stock: 0 })
            .eq("id", row.id);

          if (retireError) {
            toast.error(`No se pudo retirar la variante ${row.size}/${row.color}: ${retireError.message}`);
            setLoading(false);
            return;
          }
        }
      }
    }

    // Limpia del bucket las imágenes reemplazadas o subidas y no usadas.
    const inUse = new Set([payload.flat_image_url, payload.ai_image_url]);
    const unused = [...savedImages.current, ...uploadedImages.current].filter((u) => !inUse.has(u));
    uploadedImages.current = [];
    deleteProductImages(unused).catch(() => {});
    queryClient.invalidateQueries({ queryKey: catalogKeys.all });

    toast.success(editing ? "Producto actualizado" : "Producto creado");
    setLoading(false);
    navigate("/admin");
  };

  return (
    <AdminLayout>
      <h1 className="font-serif text-3xl text-primary mb-6">
        {editing ? "Editar producto" : "Nuevo producto"}
      </h1>

      <form onSubmit={submit} className="space-y-6 max-w-3xl">
        <div className="grid md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <Label>Título *</Label>
            <Input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div>
            <Label>Precio (MXN) *</Label>
            <Input type="number" min={0} step="0.01" value={form.price}
              onChange={e => setForm({ ...form, price: parseFloat(e.target.value) || 0 })} required />
          </div>
          <div>
            <Label>Categoría *</Label>
            <Select value={form.category} onValueChange={(v: ProductCategory) => setForm({ ...form, category: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                  <SelectItem key={k} value={k}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {!form.is_jewelry && (
            <div>
              <Label>Temporada</Label>
              <Select value={form.season} onValueChange={(v: Season) => setForm({ ...form, season: v })}>
                <SelectTrigger><SelectValue placeholder="Selecciona" /></SelectTrigger>
                <SelectContent>
                  {Object.entries(SEASON_LABELS).map(([k, label]) => (
                    <SelectItem key={k} value={k}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div className="md:col-span-2">
            <Label>Descripción</Label>
            <Textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={3} />
          </div>
        </div>

        {/* Imágenes */}
        <div>
          <Label>Foto plana (prenda) *</Label>
          <div className="mt-2 border border-dashed border-border p-4 text-center">
            {form.flat_image_url ? (
              <img src={form.flat_image_url} alt="" className="max-h-40 mx-auto" />
            ) : <p className="text-xs text-muted-foreground">Sube la foto plana de la prenda</p>}
            <Input type="file" accept="image/*" className="mt-3"
              onChange={e => e.target.files?.[0] && upload(e.target.files[0], "flat")} disabled={uploading === "flat"} />
          </div>
        </div>

        {/* Flags */}
        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2">
            <Switch checked={form.is_jewelry} onCheckedChange={v => setForm({ ...form, is_jewelry: v })} />
            <span className="text-sm">Es joyería (sin compra directa)</span>
          </label>
          <label className="flex items-center gap-2">
            <Switch checked={form.is_christmas} onCheckedChange={v => setForm({ ...form, is_christmas: v })} />
            <span className="text-sm">Edición Navideña</span>
          </label>
          <label className="flex items-center gap-2">
            <Switch checked={form.is_active} onCheckedChange={v => setForm({ ...form, is_active: v })} />
            <span className="text-sm">Visible en tienda</span>
          </label>
        </div>

        {/* Variantes */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <Label className="text-base">Stock por talla y color</Label>
            <Button type="button" size="sm" variant="outline"
              onClick={() => setVariants([...variants, { size: "", color: "", stock: 0 }])}>
              <Plus className="h-4 w-4 mr-1" /> Agregar
            </Button>
          </div>
          <div className="space-y-2">
            {variants.map((v, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 items-center">
                <Input className="col-span-4" placeholder="Talla (S, M, L, Única…)" value={v.size}
                  onChange={e => { const n = [...variants]; n[i].size = e.target.value; setVariants(n); }} />
                <Input className="col-span-4" placeholder="Color" value={v.color}
                  onChange={e => { const n = [...variants]; n[i].color = e.target.value; setVariants(n); }} />
                <Input className="col-span-3" type="number" min={0} placeholder="Stock" value={v.stock}
                  onChange={e => { const n = [...variants]; n[i].stock = parseInt(e.target.value) || 0; setVariants(n); }} />
                <Button type="button" size="icon" variant="ghost" className="col-span-1"
                  onClick={() => requestDeleteVariant(i)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex gap-3">
          <Button type="submit" disabled={loading} className="bg-primary text-primary-foreground uppercase tracking-widest text-xs">
            {loading ? "Guardando…" : (editing ? "Actualizar" : "Crear producto")}
          </Button>
          <Button type="button" variant="outline" onClick={() => { deleteProductImages(uploadedImages.current).catch(() => {}); navigate("/admin"); }}>Cancelar</Button>
        </div>

        <ConfirmationModal
          isOpen={showModal}
          onClose={closeDeleteVariantModal}
          onConfirm={confirmDeleteVariant}
          title="Eliminar variante"
          description="¿Seguro que deseas eliminar esta variante de talla y color?"
        />
      </form>
    </AdminLayout>
  );
};

export default AdminProductForm;
