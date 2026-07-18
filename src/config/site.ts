// Configuración global. Verenice 
export const SITE = {
  name: "V' Boutique",
  tagline: "by Verenice",
  //(formato internacional, sin +, sin espacios)
  whatsappNumber: "527721110558",
};

export const buildWhatsAppUrl = (message: string) =>
  `https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent(message)}`;
