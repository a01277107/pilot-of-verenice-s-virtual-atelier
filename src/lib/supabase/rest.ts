import { PostgrestClient } from "@supabase/postgrest-js";
import type { Database } from "./database.types";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./env";

/**
 * Cliente ligero para la tienda pública: solo la API REST (tablas y RPC) como
 * visitante anónimo. Pesa una fracción de supabase-js porque no incluye auth,
 * storage ni realtime; el cliente completo solo se descarga en /admin.
 */
export const db = new PostgrestClient<Database>(`${SUPABASE_URL}/rest/v1`, {
  headers: {
    apikey: SUPABASE_PUBLISHABLE_KEY,
    Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
  },
});
