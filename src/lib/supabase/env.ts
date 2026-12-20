const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) {
  throw new Error("Faltan VITE_SUPABASE_URL o VITE_SUPABASE_PUBLISHABLE_KEY en el entorno.");
}

export const SUPABASE_URL: string = url;
/** Clave publicable: es pública por diseño, la seguridad la dan las políticas RLS. */
export const SUPABASE_PUBLISHABLE_KEY: string = key;
