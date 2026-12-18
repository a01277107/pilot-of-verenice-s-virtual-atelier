/** Configuración global de la tienda. */
export const SITE = {
  name: "V’ Boutique",
  owner: "Verenice",
  tagline: "by Verenice",
  description:
    "Moda femenina y joyería en oro y plata, seleccionadas a mano por Verenice. Pide en línea y confirma por WhatsApp.",
  /** Formato internacional, sin "+" ni espacios. */
  whatsappNumber: "527721110558",
  whatsappDisplay: "772 111 0558",
} as const;

export const buildWhatsAppUrl = (message: string) =>
  `https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent(message)}`;
