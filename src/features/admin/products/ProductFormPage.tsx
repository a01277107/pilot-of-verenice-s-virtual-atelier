import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, Plus, X } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { catalogKeys } from "@/features/catalog/api";
import { deleteProductImages } from "@/lib/images/storage";
import { usePageMeta } from "@/lib/usePageMeta";
import { Button } from "@/ui/Button";
import { Field, Input, Select, Textarea } from "@/ui/Field";
import { Switch } from "@/ui/Switch";
import { CATEGORY_LABELS, SEASON_LABELS, type ProductCategory, type Season } from "@/types/shop";
import { adminKeys, fetchProductForEdit, saveProduct } from "../api";
import { ImageSlot } from "./ImageSlot";
import {
  emptyProductForm,
  newVariantRow,
  parseProductForm,
  type ProductFormErrors,
  type ProductFormState,
} from "./productForm";

const CLOTHING = (Object.keys(CATEGORY_LABELS) as ProductCategory[]).filter((c) => !c.startsWith("joyeria"));
const JEWELRY = (Object.keys(CATEGORY_LABELS) as ProductCategory[]).filter((c) => c.startsWith("joyeria"));

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border border-line bg-bone-50 p-5 md:p-6">
      <h2 className="mb-5 text-2xl text-ink-900">{title}</h2>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

type EditableProduct = NonNullable<Awaited<ReturnType<typeof fetchProductForEdit>>>;

function formFromProduct(p: EditableProduct): ProductFormState {
  return {
    title: p.title,
    description: p.description ?? "",
    price: String(Number(p.price)),
    category: p.category,
    season: p.season ?? "",
    flat_image_url: p.flat_image_url,
    ai_image_url: p.ai_image_url,
    is_jewelry: p.is_jewelry,
    is_christmas: p.is_christmas,
    is_active: p.is_active,
    variants: p.product_variants.length
      ? p.product_variants.map((v) => ({ key: v.id, size: v.size, color: v.color, stock: String(v.stock) }))
      : [newVariantRow()],
  };
}

/** Carga el producto (si se edita) y monta el formulario ya con sus datos. */
export default function ProductFormPage() {
  const { id } = useParams();
  usePageMeta(id ? "Editar producto · Panel" : "Nuevo producto · Panel");
  const existing = useQuery({
    queryKey: adminKeys.product(id ?? ""),
    queryFn: () => fetchProductForEdit(id!),
    enabled: Boolean(id),
    staleTime: 0,
    gcTime: 0,
  });

  if (!id) return <ProductForm />;
  if (existing.isLoading) return <p className="py-12 text-center text-ink-500">Cargando…</p>;
  if (!existing.data) return <p className="py-12 text-center text-danger">No se encontró el producto.</p>;
  return <ProductForm key={id} id={id} product={existing.data} />;
}

function ProductForm({ id, product }: { id?: string; product?: EditableProduct }) {
  const editing = Boolean(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [form, setForm] = useState<ProductFormState>(() => (product ? formFromProduct(product) : emptyProductForm()));
  const [errors, setErrors] = useState<ProductFormErrors>({});
  const [saving, setSaving] = useState(false);
  // Fotos guardadas al abrir y fotos subidas en esta sesión: lo que quede sin
  // usar al guardar (o todo lo subido al cancelar) se borra del almacenamiento.
  const savedImages = useRef<string[]>(
    [product?.flat_image_url, product?.ai_image_url].filter((u): u is string => Boolean(u)),
  );
  const uploaded = useRef<string[]>([]);

  const set =<K extends keyof ProductFormState>(key: K, value: ProductFormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const setVariant = (key: string, field: "size" | "color" | "stock", value: string) =>
    setForm((f) => ({ ...f, variants: f.variants.map((v) => (v.key === key ? { ...v, [field]: value } : v)) }));

  const cancel = () => {
    deleteProductImages(uploaded.current).catch(() => {});
    navigate("/admin");
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const { errors: found, value } = parseProductForm(form);
    setErrors(found);
    if (!value) {
      toast.error("Revisa los campos marcados");
      return;
    }
    setSaving(true);
    try {
      await saveProduct(value.product, value.variants, id);
      const inUse = new Set([value.product.flat_image_url, value.product.ai_image_url]);
      deleteProductImages([...savedImages.current, ...uploaded.current].filter((u) => !inUse.has(u))).catch(() => {});
      uploaded.current = [];
      queryClient.invalidateQueries({ queryKey: ["admin"] });
      queryClient.invalidateQueries({ queryKey: catalogKeys.all });
      toast.success(editing ? "Cambios guardados" : "Producto creado");
      navigate("/admin");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo guardar");
      setSaving(false);
    }
  };

  const seasons = (Object.keys(SEASON_LABELS) as Season[]).filter((s) => s !== "navidad" || form.season === "navidad");

  return (
    <form onSubmit={submit} noValidate className="mx-auto max-w-3xl space-y-6 pb-24">
      <div>
        <Link to="/admin" className="inline-flex items-center gap-1 text-sm text-ink-500 hover:text-wine-700">
          <ChevronLeft className="size-4" /> Productos
        </Link>
        <h1 className="mt-2 text-3xl text-wine-700 md:text-4xl">{editing ? "Editar producto" : "Nuevo producto"}</h1>
      </div>

      <Section title="Tipo">
        <Switch
          label="Es joyería"
          description="Se muestra en Joyería y se pide por visita, sin compra en línea."
          checked={form.is_jewelry}
          onChange={(v) =>
            setForm((f) => ({ ...f, is_jewelry: v, category: v ? "joyeria_oro" : "blusas", is_christmas: v ? false : f.is_christmas }))
          }
        />
      </Section>

      <Section title="Información">
        <Field label="Nombre" error={errors.title}>
          {(a) => <Input {...a} value={form.title} maxLength={140} onChange={(e) => set("title", e.target.value)} />}
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          {!form.is_jewelry && (
            <Field label="Precio (MXN)" error={errors.price}>
              {(a) => (
                <Input
                  {...a}
                  inputMode="decimal"
                  placeholder="0"
                  value={form.price}
                  onChange={(e) => set("price", e.target.value.replace(/[^\d.,]/g, ""))}
                />
              )}
            </Field>
          )}
          <Field label={form.is_jewelry ? "Metal" : "Categoría"}>
            {(a) => (
              <Select {...a} value={form.category} onChange={(e) => set("category", e.target.value as ProductCategory)}>
                {(form.is_jewelry ? JEWELRY : CLOTHING).map((c) => (
                  <option key={c} value={c}>
                    {form.is_jewelry ? CATEGORY_LABELS[c].replace("Joyería ", "") : CATEGORY_LABELS[c]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {!form.is_jewelry && (
            <Field label="Temporada">
              {(a) => (
                <Select {...a} value={form.season} onChange={(e) => set("season", e.target.value as Season | "")}>
                  {seasons.map((s) => (
                    <option key={s} value={s}>
                      {SEASON_LABELS[s]}
                    </option>
                  ))}
                  <option value="">Sin temporada</option>
                </Select>
              )}
            </Field>
          )}
        </div>
        <Field label="Descripción" optional hint="Tela, corte, cuidados. Se muestra en la página del producto.">
          {(a) => (
            <Textarea {...a} rows={4} maxLength={2000} value={form.description} onChange={(e) => set("description", e.target.value)} />
          )}
        </Field>
      </Section>

      <Section title="Fotos">
        {errors.images && <p className="text-sm text-danger">{errors.images}</p>}
        <div className="grid gap-6 sm:grid-cols-2">
          <ImageSlot
            label="Foto de la prenda"
            hint="Sobre fondo liso, de frente."
            value={form.flat_image_url}
            onChange={(url) => set("flat_image_url", url)}
            onUploaded={(url) => uploaded.current.push(url)}
          />
          <ImageSlot
            label="Foto puesta"
            hint="Opcional. Si la subes, es la que se ve primero."
            value={form.ai_image_url}
            onChange={(url) => set("ai_image_url", url)}
            onUploaded={(url) => uploaded.current.push(url)}
          />
        </div>
      </Section>

      {!form.is_jewelry && (
        <Section title="Tallas, colores y stock">
          <div className="space-y-2">
            <div className="grid grid-cols-[1fr_1fr_5rem_2.5rem] gap-2 text-xs font-medium text-ink-500">
              <span>Talla</span>
              <span>Color</span>
              <span>Piezas</span>
              <span />
            </div>
            {form.variants.map((v) => (
              <div key={v.key} className="grid grid-cols-[1fr_1fr_5rem_2.5rem] gap-2">
                <Input aria-label="Talla" placeholder="CH, M, G…" value={v.size} onChange={(e) => setVariant(v.key, "size", e.target.value)} />
                <Input aria-label="Color" placeholder="Hueso" value={v.color} onChange={(e) => setVariant(v.key, "color", e.target.value)} />
                <Input
                  aria-label="Piezas en stock"
                  inputMode="numeric"
                  className="tabular"
                  value={v.stock}
                  onChange={(e) => setVariant(v.key, "stock", e.target.value.replace(/\D/g, ""))}
                />
                <button
                  type="button"
                  aria-label="Quitar fila"
                  onClick={() => setForm((f) => ({ ...f, variants: f.variants.filter((x) => x.key !== v.key) }))}
                  className="grid h-11 place-items-center text-ink-500 hover:text-danger"
                >
                  <X className="size-4" />
                </button>
              </div>
            ))}
          </div>
          {errors.variants && <p className="text-sm text-danger">{errors.variants}</p>}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              const last = form.variants.at(-1);
              set("variants", [...form.variants, newVariantRow("", last?.color ?? "")]);
            }}
          >
            <Plus className="size-4" /> Agregar talla o color
          </Button>
        </Section>
      )}

      <Section title="Publicación">
        <Switch
          label="Visible en la tienda"
          description="Apágalo para ocultarlo sin borrarlo."
          checked={form.is_active}
          onChange={(v) => set("is_active", v)}
        />
        {!form.is_jewelry && (
          <Switch
            label="Edición navideña"
            description="Aparece en la sección Navidad cuando está activa."
            checked={form.is_christmas}
            onChange={(v) => set("is_christmas", v)}
          />
        )}
      </Section>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bone-50/95 backdrop-blur-sm">
        <div className="container flex max-w-3xl justify-end gap-3 py-3">
          <Button variant="ghost" onClick={cancel} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Guardando…" : editing ? "Guardar cambios" : "Crear producto"}
          </Button>
        </div>
      </div>
    </form>
  );
}
