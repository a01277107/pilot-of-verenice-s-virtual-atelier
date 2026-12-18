/** Mismas reglas que create_order_with_items, para avisar antes de enviar. */

export interface CheckoutForm {
  name: string;
  phone: string;
  address: string;
  notes: string;
}

export type CheckoutErrors = Partial<Record<keyof CheckoutForm, string>>;

export const LIMITS = { name: 120, phone: 25, address: 500, notes: 1000 } as const;

export function validateCheckout(form: CheckoutForm): CheckoutErrors {
  const errors: CheckoutErrors = {};
  const name = form.name.trim();
  const phone = form.phone.trim();
  const digits = phone.replace(/\D/g, "");
  const address = form.address.trim();

  if (name.length < 2) errors.name = "Escribe tu nombre.";
  else if (name.length > LIMITS.name) errors.name = "El nombre es demasiado largo.";

  if (!/^\+?[0-9 ()-]{7,25}$/.test(phone) || digits.length < 10 || digits.length > 15)
    errors.phone = "Escribe un número de 10 dígitos, por ejemplo 772 111 0558.";

  if (address.length < 5) errors.address = "Escribe la dirección de entrega.";
  else if (address.length > LIMITS.address) errors.address = "La dirección es demasiado larga.";

  if (form.notes.trim().length > LIMITS.notes) errors.notes = "Las notas son demasiado largas.";
  return errors;
}
