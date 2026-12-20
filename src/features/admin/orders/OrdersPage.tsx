import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { catalogKeys } from "@/features/catalog/api";
import { shortOrderId } from "@/features/checkout/whatsappMessage";
import { cx } from "@/lib/cx";
import { formatDateTime, formatPrice, pluralize } from "@/lib/format";
import { usePageMeta } from "@/lib/usePageMeta";
import { Button } from "@/ui/Button";
import { ConfirmDialog } from "@/ui/ConfirmDialog";
import { AdminPageHeader } from "../AdminLayout";
import { adminKeys, fetchOrderCounts, fetchOrders, setOrderStatus, type AdminOrder, type OrderStatus } from "../api";
import { customerWhatsAppUrl } from "../customerContact";

const TABS: { key: OrderStatus | "all"; label: string }[] = [
  { key: "pending", label: "Por confirmar" },
  { key: "confirmed", label: "Confirmados" },
  { key: "cancelled", label: "Cancelados" },
  { key: "all", label: "Todos" },
];

const STATUS_STYLE: Record<OrderStatus, { label: string; className: string }> = {
  pending: { label: "Por confirmar", className: "bg-gold-200/60 text-gold-700" },
  confirmed: { label: "Confirmado", className: "bg-success/10 text-success" },
  cancelled: { label: "Cancelado", className: "bg-bone-200 text-ink-500" },
};

function OrderCard({ order, onConfirm, onCancel, busy }: {
  order: AdminOrder;
  onConfirm: () => void;
  onCancel: () => void;
  busy: boolean;
}) {
  const status = STATUS_STYLE[order.status];
  const chat = order.customer_phone ? customerWhatsAppUrl(order.customer_phone, order.customer_name, order.id) : null;
  const pieces = order.items.reduce((s, i) => s + i.quantity, 0);

  return (
    <article className={cx("border border-line bg-bone-50", busy && "opacity-60")}>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line p-4 md:p-5">
        <div>
          <p className="kicker">Folio {shortOrderId(order.id)}</p>
          <h2 className="mt-1 text-xl text-ink-900">{order.customer_name}</h2>
          <p className="text-sm text-ink-500">{formatDateTime(order.created_at)}</p>
        </div>
        <div className="text-right">
          <span className={cx("inline-block rounded-sm px-2 py-0.5 text-xs font-medium", status.className)}>{status.label}</span>
          <p className={cx("tabular mt-2 text-xl", order.status === "cancelled" ? "text-ink-500 line-through" : "text-ink-900")}>
            {formatPrice(order.total)}
          </p>
          <p className="text-xs text-ink-500">{pluralize(pieces, "pieza")}</p>
        </div>
      </header>

      <div className="grid gap-5 p-4 md:grid-cols-[1fr_1.2fr] md:p-5">
        <dl className="space-y-2 text-sm">
          {order.customer_phone && (
            <div>
              <dt className="text-ink-500">WhatsApp</dt>
              <dd className="tabular text-ink-900">{order.customer_phone}</dd>
            </div>
          )}
          <div>
            <dt className="text-ink-500">Entrega</dt>
            <dd className="whitespace-pre-line text-ink-900">{order.shipping_address}</dd>
          </div>
          {order.notes && (
            <div>
              <dt className="text-ink-500">Notas</dt>
              <dd className="whitespace-pre-line text-ink-900">{order.notes}</dd>
            </div>
          )}
        </dl>
        <ul className="divide-y divide-line border-y border-line text-sm md:border-y-0">
          {order.items.map((i, idx) => (
            <li key={idx} className="flex justify-between gap-3 py-2 first:pt-0 md:first:pt-0">
              <span>
                <span className="text-ink-900">{i.product_title}</span>
                <span className="block text-ink-500">
                  {i.size} · {i.color} · {i.quantity} × {formatPrice(i.unit_price)}
                </span>
              </span>
              <span className="tabular shrink-0 text-ink-900">{formatPrice(i.quantity * i.unit_price)}</span>
            </li>
          ))}
        </ul>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3 md:px-5">
        {chat ? (
          <a href={chat} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm text-wine-700 underline-offset-4 hover:underline">
            <MessageCircle className="size-4" /> Escribirle por WhatsApp
          </a>
        ) : (
          <span className="text-sm text-ink-500">
            {order.customer_phone ? "Teléfono no válido para WhatsApp" : `Busca el folio ${shortOrderId(order.id)} en tu WhatsApp`}
          </span>
        )}
        {order.status !== "cancelled" && (
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={onCancel} disabled={busy}>
              Cancelar pedido
            </Button>
            {order.status === "pending" && (
              <Button size="sm" onClick={onConfirm} disabled={busy}>
                Confirmar
              </Button>
            )}
          </div>
        )}
      </footer>
    </article>
  );
}

export default function OrdersPage() {
  usePageMeta("Pedidos · Panel");
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<OrderStatus | "all">("pending");
  const [toCancel, setToCancel] = useState<AdminOrder | null>(null);

  const counts = useQuery({ queryKey: ["admin", "orders", "counts"], queryFn: fetchOrderCounts, staleTime: 0 });
  const orders = useInfiniteQuery({
    queryKey: adminKeys.orders(tab),
    queryFn: ({ pageParam }) => fetchOrders(tab, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => last.nextPage,
    staleTime: 0,
  });

  const change = useMutation({
    mutationFn: ({ order, status }: { order: AdminOrder; status: OrderStatus }) => setOrderStatus(order.id, status),
    onSuccess: (_d, { status }) => {
      toast.success(status === "confirmed" ? "Pedido confirmado" : "Pedido cancelado y stock devuelto");
      if (status === "cancelled") queryClient.invalidateQueries({ queryKey: catalogKeys.all });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "No se pudo actualizar el pedido"),
    onSettled: () => {
      setToCancel(null);
      queryClient.invalidateQueries({ queryKey: ["admin", "orders"] });
      queryClient.invalidateQueries({ queryKey: adminKeys.products });
    },
  });

  const list = orders.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <>
      <AdminPageHeader title="Pedidos" />
      <div role="tablist" aria-label="Estado" className="scrollbar-none -mx-5 mb-6 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
        {TABS.map((t) => {
          const n = t.key !== "all" ? counts.data?.[t.key] : undefined;
          return (
            <button
              key={t.key}
              role="tab"
              type="button"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={cx(
                "h-9 shrink-0 rounded-lg border px-3 text-sm",
                tab === t.key ? "border-wine-700 bg-wine-700 text-bone-50" : "border-line bg-bone-50 text-ink-700 hover:border-wine-600",
              )}
            >
              {t.label}
              {n !== undefined && <span className="tabular ml-1.5 opacity-70">{n}</span>}
            </button>
          );
        })}
      </div>

      {orders.isLoading ? (
        <p className="py-12 text-center text-ink-500">Cargando…</p>
      ) : orders.isError ? (
        <p className="py-12 text-center text-danger">No se pudieron cargar los pedidos.</p>
      ) : list.length === 0 ? (
        <p className="py-12 text-center font-serif text-xl text-ink-500 italic">No hay pedidos aquí.</p>
      ) : (
        <div className="space-y-4">
          {list.map((o) => (
            <OrderCard
              key={o.id}
              order={o}
              busy={change.isPending && change.variables?.order.id === o.id}
              onConfirm={() => change.mutate({ order: o, status: "confirmed" })}
              onCancel={() => setToCancel(o)}
            />
          ))}
          {orders.hasNextPage && (
            <div className="pt-2 text-center">
              <Button variant="secondary" onClick={() => orders.fetchNextPage()} disabled={orders.isFetchingNextPage}>
                {orders.isFetchingNextPage ? "Cargando…" : "Ver más pedidos"}
              </Button>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={toCancel !== null}
        title="Cancelar pedido"
        description={`Se cancelará el pedido de ${toCancel?.customer_name ?? ""} y las piezas regresarán al stock. Esta acción no se puede deshacer.`}
        confirmLabel="Cancelar pedido"
        cancelLabel="Volver"
        busy={change.isPending}
        onConfirm={() => toCancel && change.mutate({ order: toCancel, status: "cancelled" })}
        onClose={() => setToCancel(null)}
      />
    </>
  );
}
