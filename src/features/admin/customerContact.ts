import { shortOrderId } from "@/features/checkout/whatsappMessage";

/** Número para wa.me: 10 dígitos mexicanos → 52 + número; si ya trae lada, se respeta. */
export function toWhatsAppNumber(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `52${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return null;
}

/** Enlace para que Verenice escriba a la clienta sobre su pedido. */
export function customerWhatsAppUrl(phone: string, name: string, orderId: string): string | null {
  const number = toWhatsAppNumber(phone);
  if (!number) return null;
  const firstName = name.trim().split(/\s+/)[0] ?? "";
  const text = `Hola ${firstName}, te escribe Verenice de V’ Boutique por tu pedido ${shortOrderId(orderId)}.`;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
