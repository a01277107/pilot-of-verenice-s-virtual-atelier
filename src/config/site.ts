// Configuración global. Verenice puede actualizar el WhatsApp aquí.
export const SITE = {
  name: "V' Boutique",
  tagline: "by Verenice",
  // Reemplazar con número real (formato internacional, sin +, sin espacios)
  whatsappNumber: "5215555555555",
};

export const buildWhatsAppUrl = (message: string) =>
  `https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent(message)}`;
