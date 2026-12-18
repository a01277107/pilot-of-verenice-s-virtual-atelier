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
  /**
   * Datos del aviso de privacidad (LFPDPPP). El domicilio es obligatorio por ley:
   * mientras sea null, el aviso omite esa línea. Complétalo antes de publicar.
   */
  privacy: {
    /** Nombre completo de la persona responsable de los datos. */
    responsible: "Verenice Escamilla Arteaga" as string,
    /** Domicilio para oír y recibir notificaciones, p. ej. "Calle, número, colonia, C.P., municipio, estado". */
    domicile: "Santos Degollado #59, Col. Centro, C.P. 42730, Progreso de Obregón, Hidalgo" as string | null,
    updatedAt: "17 de diciembre de 2026",
  },
} as const;

export const buildWhatsAppUrl = (message: string) =>
  `https://wa.me/${SITE.whatsappNumber}?text=${encodeURIComponent(message)}`;
