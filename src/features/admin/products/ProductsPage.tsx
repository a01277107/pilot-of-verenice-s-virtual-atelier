import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileSpreadsheet, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { catalogKeys } from "@/features/catalog/api";
import { cx } from "@/lib/cx";
import { formatPrice } from "@/lib/format";
import { thumbUrlFor } from "@/lib/images/paths";
import { deleteProductImages } from "@/lib/images/storage";
import { usePageMeta } from "@/lib/usePageMeta";
import { Button, ButtonLink } from "@/ui/Button";
import { ConfirmDialog } from "@/ui/ConfirmDialog";
import { Input } from "@/ui/Field";
import { CATEGORY_LABELS, SEASON_LABELS } from "@/types/shop";
import { AdminPageHeader } from "../AdminLayout";
import { adminKeys, deleteOrHideProduct, fetchAdminProducts, setProductActive, type AdminProductRow } from "../api";
import { downloadTemplate } from "./import/excelFiles";
import { ImportDialog } from "./import/ImportDialog";

type Filter = "all" | "active" | "hidden" | "soldout";
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "Todos" },
  { key: "active", label: "Visibles" },
  { key: "hidden", label: "Ocultos" },
  { key: "soldout", label: "Sin stock" },
];

const matches = (p: AdminProductRow, f: Filter) =>
  f === "all" ||
  (f === "active" && p.is_active) ||
  (f === "hidden" && !p.is_active) ||
  (f === "soldout" && !p.is_jewelry && p.stock === 0);

export default function ProductsPage() {
  usePageMeta("Productos · Panel");
  const queryClient = useQueryClient();
  const { data: products = [], isLoading, isError } = useQuery({
    queryKey: adminKeys.products,
    queryFn: fetchAdminProducts,
    staleTime: 0,
  });
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [toDelete, setToDelete] = useState<AdminProductRow | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: adminKeys.products });
    queryClient.invalidateQueries({ queryKey: catalogKeys.all });
  };

  const toggle = useMutation({
    mutationFn: (p: AdminProductRow) => setProductActive(p.id, !p.is_active),
    onSuccess: (_d, p) => toast.success(p.is_active ? "Producto oculto" : "Producto visible en la tienda"),
    onError: () => toast.error("No se pudo cambiar la visibilidad"),
    onSettled: refresh,
  });

  const remove = useMutation({
    mutationFn: async (p: AdminProductRow) => {
      const result = await deleteOrHideProduct(p.id);
      if (result === "deleted") await deleteProductImages([p.flat_image_url, p.ai_image_url]).catch(() => {});
      return result;
    },
    onSuccess: (result) =>
      toast.success(result === "deleted" ? "Producto eliminado" : "Tiene pedidos registrados: se ocultó en lugar de borrarse"),
    onError: () => toast.error("No se pudo eliminar"),
    onSettled: () => {
      setToDelete(null);
      refresh();
    },
  });

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => matches(p, filter) && (!q || p.title.toLowerCase().includes(q)));
  }, [products, filter, search]);

  return (
    <>
      <AdminPageHeader title="Productos">
        <Button variant="ghost" onClick={() => downloadTemplate().catch(() => toast.error("No se pudo generar la plantilla"))}>
          <FileSpreadsheet className="size-4" />
          <span className="sm:hidden">Plantilla</span>
          <span className="hidden sm:inline">Descargar plantilla</span>
        </Button>
        <Button variant="secondary" onClick={() => setImportOpen(true)}>
          <Upload className="size-4" /> Cargar desde Excel
        </Button>
        <ButtonLink to="/admin/nuevo">
          <Plus className="size-4" /> Nuevo producto
        </ButtonLink>
      </AdminPageHeader>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={cx(
                "h-9 rounded-lg border px-3 text-sm",
                filter === f.key ? "border-wine-700 bg-wine-700 text-bone-50" : "border-line bg-bone-50 text-ink-700 hover:border-wine-600",
              )}
            >
              {f.label}
              <span className="tabular ml-1.5 opacity-70">{products.filter((p) => matches(p, f.key)).length}</span>
            </button>
          ))}
        </div>
        <Input type="search" placeholder="Buscar por nombre" value={search} onChange={(e) => setSearch(e.target.value)} className="sm:w-64" />
      </div>

      {isLoading ? (
        <p className="py-12 text-center text-ink-500">Cargando…</p>
      ) : isError ? (
        <p className="py-12 text-center text-danger">No se pudieron cargar los productos.</p>
      ) : visible.length === 0 ? (
        <p className="py-12 text-center font-serif text-xl text-ink-500 italic">
          {products.length === 0 ? "Aún no hay productos. Crea el primero." : "Ningún producto coincide."}
        </p>
      ) : (
        <ul className="divide-y divide-line border border-line bg-bone-50">
          {visible.map((p) => {
            const img = thumbUrlFor(p.ai_image_url || p.flat_image_url);
            const busy = (toggle.isPending && toggle.variables?.id === p.id) || (remove.isPending && remove.variables?.id === p.id);
            return (
              <li key={p.id} className={cx("flex items-center gap-4 p-3 sm:p-4", busy && "opacity-60")}>
                {img ? (
                  <img src={img} alt="" loading="lazy" className="aspect-[4/5] w-14 shrink-0 bg-bone-200 object-cover" />
                ) : (
                  <div className="aspect-[4/5] w-14 shrink-0 bg-bone-200" />
                )}
                <div className="min-w-0 flex-1">
                  <Link to={`/admin/editar/${p.id}`} className="font-medium text-ink-900 hover:text-wine-700">
                    {p.title}
                  </Link>
                  <p className="mt-0.5 truncate text-sm text-ink-500">
                    {CATEGORY_LABELS[p.category]}
                    {p.season && ` · ${SEASON_LABELS[p.season]}`}
                    {p.is_christmas && " · Navidad"}
                  </p>
                  <p className="tabular mt-0.5 text-sm">
                    {!p.is_jewelry && <span className="text-ink-900">{formatPrice(p.price)}</span>}
                    {!p.is_jewelry && (
                      <span className={cx("ml-3", p.stock === 0 ? "text-danger" : "text-ink-500")}>
                        {p.variantCount === 0 ? "Sin tallas" : p.stock === 0 ? "Sin stock" : `${p.stock} en stock`}
                      </span>
                    )}
                    {p.is_jewelry && <span className="text-ink-500">Joyería · sin venta en línea</span>}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggle.mutate(p)}
                  disabled={busy}
                  className={cx(
                    "hidden h-8 shrink-0 rounded-lg px-2.5 text-xs font-medium sm:inline-block",
                    p.is_active ? "bg-success/10 text-success" : "bg-bone-200 text-ink-500",
                  )}
                  title="Cambiar visibilidad en la tienda"
                >
                  {p.is_active ? "Visible" : "Oculto"}
                </button>
                <div className="flex shrink-0 items-center">
                  <Link to={`/admin/editar/${p.id}`} aria-label={`Editar ${p.title}`} className="grid size-10 place-items-center text-ink-500 hover:text-wine-700">
                    <Pencil className="size-4" />
                  </Link>
                  <button
                    type="button"
                    aria-label={`Eliminar ${p.title}`}
                    disabled={busy}
                    onClick={() => setToDelete(p)}
                    className="grid size-10 place-items-center text-ink-500 hover:text-danger"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {importOpen && <ImportDialog onClose={() => setImportOpen(false)} />}

      <ConfirmDialog
        open={toDelete !== null}
        title="Eliminar producto"
        description={`¿Eliminar «${toDelete?.title ?? ""}»? Si ya tiene pedidos, se ocultará de la tienda en lugar de borrarse.`}
        confirmLabel="Eliminar"
        busy={remove.isPending}
        onConfirm={() => toDelete && remove.mutate(toDelete)}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}
