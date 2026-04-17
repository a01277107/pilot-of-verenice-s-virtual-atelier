import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AdminLayout } from "@/components/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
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

interface VariantInput { id?: string; size: string; color: string; stock: number; }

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

  useEffect(() => {
    document.title = editing ? "Editar producto" : "Nuevo producto";
    if (editing && id) {
      (async () => {
        const { data: p } = await supabase.from("products").select("*").eq("id", id).maybeSingle();
        const { data: v } = await supabase.from("product_variants").select("*").eq("product_id", id);
        if (p) setForm({
          title: p.title, description: p.description || "", price: Number(p.price),
          category: p.category, season: p.season || "",
          flat_image_url: p.flat_image_url || "", ai_image_url: p.ai_image_url || "",
          is_jewelry: p.is_jewelry, is_christmas: p.is_christmas, is_active: p.is_active,
        });
        if (v && v.length) setVariants(v.map((x: any) => ({ id: x.id, size: x.size, color: x.color, stock: x.stock })));
      })();
    }
  }, [id, editing]);

  const upload = async (file: File, kind: "flat" | "ai") => {
    setUploading(kind);
    const ext = file.name.split(".").pop();
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("products").upload(path, file);
    if (error) { toast.error(error.message); setUploading(null); return; }
    const { data } = supabase.storage.from("products").getPublicUrl(path);
    setForm(f => ({ ...f, [kind === "flat" ? "flat_image_url" : "ai_image_url"]: data.publicUrl }));
    setUploading(null);
    toast.success("Imagen cargada");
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

    // Variantes (sólo si no es joyería con stock irrelevante; pero igual permitimos)
    const validVariants = variants.filter(v => v.size && v.color);
    // Borrar variantes existentes y reinsertarlas (más simple)
    if (editing) {
      await supabase.from("product_variants").delete().eq("product_id", productId!);
    }
    if (validVariants.length) {
      const { error } = await supabase.from("product_variants")
        .insert(validVariants.map(v => ({
          product_id: productId, size: v.size, color: v.color, stock: v.stock,
        })));
      if (error) { toast.error("Error en variantes: " + error.message); setLoading(false); return; }
    }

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
        <div className="grid md:grid-cols-2 gap-4">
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
          <div>
            <Label className="flex items-center gap-2">
              <span>Imagen Fashn.ai (modelado virtual)</span>
              <span className="text-[10px] uppercase tracking-widest bg-accent text-accent-foreground px-1.5 py-0.5">Próx. integración</span>
            </Label>
            <div className="mt-2 border border-dashed border-border p-4 text-center">
              {form.ai_image_url ? (
                <img src={form.ai_image_url} alt="" className="max-h-40 mx-auto" />
              ) : <p className="text-xs text-muted-foreground">Por ahora súbela manualmente. Pronto la generará Fashn.ai automáticamente.</p>}
              <Input type="file" accept="image/*" className="mt-3"
                onChange={e => e.target.files?.[0] && upload(e.target.files[0], "ai")} disabled={uploading === "ai"} />
            </div>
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
                  onClick={() => setVariants(variants.filter((_, idx) => idx !== i))}>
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
          <Button type="button" variant="outline" onClick={() => navigate("/admin")}>Cancelar</Button>
        </div>
      </form>
    </AdminLayout>
  );
};

export default AdminProductForm;
