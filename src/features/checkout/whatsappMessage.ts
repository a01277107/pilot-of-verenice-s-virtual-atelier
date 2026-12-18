import { formatPrice } from "@/lib/format";

export interface ServerOrderItem {
  product_title: string;
  size: string;
  color: string;
  quantity: number;
  unit_price: number;
}

/** Respuesta de create_order_with_items: precios y total calculados en la base. */
export interface ServerOrder {
  order_id: string;
  total: number;
  items: ServerOrderItem[];
}

export interface CustomerInfo {
  name: string;
  phone: string;
  address: string;
  notes: string;
}

export function parseServerOrder(data: unknown): ServerOrder {
  const o = data as Partial<ServerOrder> | null;
  if (!o || typeof o.order_id !== "string" || !Array.isArray(o.items)) {
    throw new Error("Respuesta inesperada al crear el pedido.");
  }
  return { order_id: o.order_id, total: Number(o.total), items: o.items };
}

/** Folio corto y legible para conversar por WhatsApp (los primeros 8 caracteres). */
export const shortOrderId = (orderId: string) => orderId.slice(0, 8).toUpperCase();

export function buildOrderMessage(order: ServerOrder, customer: CustomerInfo): string {
  const lines = order.items.map(
    (i) =>
      `• ${i.product_title} — talla ${i.size}, ${i.color} ×${i.quantity}: ${formatPrice(Number(i.unit_price) * i.quantity)}`,
  );
  return [
    `Hola Verenice, acabo de hacer un pedido en la tienda (folio ${shortOrderId(order.order_id)}).`,
    "",
    ...lines,
    "",
    `*Total: ${formatPrice(order.total)} MXN*`,
    "",
    `Nombre: ${customer.name}`,
    `Teléfono: ${customer.phone}`,
    `Entrega: ${customer.address}`,
    ...(customer.notes ? [`Notas: ${customer.notes}`] : []),
    "",
    "¿Me confirmas disponibilidad, pago y envío? Gracias.",
  ].join("\n");
}

export function productQuestionMessage(title: string, url: string): string {
  return `Hola Verenice, tengo una duda sobre «${title}»: ${url}`;
}

export function jewelryVisitMessage(title?: string): string {
  return title
    ? `Hola Verenice, me interesa la pieza «${title}». ¿Podemos agendar una visita para verla en persona?`
    : "Hola Verenice, me gustaría agendar una visita para ver la colección de joyería en oro y plata.";
}
