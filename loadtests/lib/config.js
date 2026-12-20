// Configuración común de las pruebas de carga. Todo llega por variables de entorno
// (k6 run -e NOMBRE=valor), nunca se escriben claves en estos archivos.

export const BASE_URL = (__ENV.BASE_URL || "http://localhost:4173").replace(/\/$/, "");
export const SUPABASE_URL = (__ENV.SUPABASE_URL || "").replace(/\/$/, "");
export const SUPABASE_KEY = __ENV.SUPABASE_KEY || "";

if (!SUPABASE_URL || !SUPABASE_KEY) {
  throw new Error("Faltan SUPABASE_URL y SUPABASE_KEY (la clave publicable). Ver loadtests/README.md");
}

export const REST = `${SUPABASE_URL}/rest/v1`;

/** Cabeceras que manda la tienda como visitante anónimo. */
export const apiHeaders = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  "Accept-Profile": "public",
};

/** Mismas columnas y orden que src/features/catalog/api.ts. */
export const SUMMARY_COLUMNS =
  "id,title,price,category,season,flat_image_url,ai_image_url,is_christmas,is_jewelry,created_at";
export const PAGE_SIZE = 24;

/** Pausa de "persona leyendo": entre min y max segundos. */
export const think = (min, max) => min + Math.random() * (max - min);
