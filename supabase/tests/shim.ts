import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import path from "node:path";

/**
 * Base de datos Postgres en memoria (PGlite) con lo mínimo que Supabase provee
 * (roles anon/authenticated, auth.uid(), storage) para aplicar las migraciones
 * reales del repo y probar RLS y funciones sin tocar el proyecto en la nube.
 */
const SUPABASE_SHIM = `
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
GRANT USAGE ON SCHEMA public, auth TO anon, authenticated;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
CREATE SCHEMA storage;
CREATE TABLE storage.buckets (
  id text PRIMARY KEY, name text, public bool,
  file_size_limit bigint, allowed_mime_types text[]
);
CREATE TABLE storage.objects (id serial, bucket_id text);
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
`;

const MIGRATIONS_DIR = path.resolve(import.meta.dirname, "../migrations");

export const ADMIN_ID = "00000000-0000-0000-0000-00000000000a";
export const USER_ID = "00000000-0000-0000-0000-00000000000b";

export const PRODUCT = {
  active: "10000000-0000-0000-0000-000000000001",
  hidden: "10000000-0000-0000-0000-000000000002",
  jewelry: "10000000-0000-0000-0000-000000000003",
};
export const VARIANT = {
  active: "20000000-0000-0000-0000-000000000001",
  hidden: "20000000-0000-0000-0000-000000000002",
  jewelry: "20000000-0000-0000-0000-000000000003",
};

export interface TestDatabaseOptions {
  /** Corre justo antes de cada migración, para simular estado heredado de producción. */
  beforeMigration?: (file: string, db: PGlite) => Promise<void>;
}

export async function createTestDatabase({ beforeMigration }: TestDatabaseOptions = {}) {
  const db = new PGlite();
  await db.exec(SUPABASE_SHIM);
  const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files) {
    await beforeMigration?.(file, db);
    await db.exec(fs.readFileSync(path.join(MIGRATIONS_DIR, file), "utf8"));
  }
  await db.exec(`
    INSERT INTO auth.users VALUES ('${ADMIN_ID}'), ('${USER_ID}');
    INSERT INTO public.user_roles (user_id, role) VALUES ('${ADMIN_ID}', 'admin');
    INSERT INTO public.products (id, title, price, category, is_active, is_jewelry) VALUES
      ('${PRODUCT.active}', 'Blusa', 100, 'blusas', true, false),
      ('${PRODUCT.hidden}', 'Oculto', 50, 'blusas', false, false),
      ('${PRODUCT.jewelry}', 'Anillo', 900, 'joyeria_oro', true, true);
    INSERT INTO public.product_variants (id, product_id, size, color, stock) VALUES
      ('${VARIANT.active}', '${PRODUCT.active}', 'M', 'Rojo', 5),
      ('${VARIANT.hidden}', '${PRODUCT.hidden}', 'M', 'Rojo', 5),
      ('${VARIANT.jewelry}', '${PRODUCT.jewelry}', 'U', 'Oro', 5);
  `);

  /** Ejecuta SQL como un rol de Supabase (anon, o authenticated con un usuario). */
  const as = async <T = Record<string, unknown>>(role: "anon" | "authenticated", userId: string | null, sql: string) => {
    await db.exec(
      `RESET ROLE; SELECT set_config('request.jwt.claim.sub', '${userId ?? ""}', false); SET ROLE ${role};`,
    );
    try {
      return await db.query<T>(sql);
    } finally {
      await db.exec("RESET ROLE;");
    }
  };

  const stockOf = async (variantId: string) =>
    (await db.query<{ stock: number }>(`SELECT stock FROM product_variants WHERE id = '${variantId}'`)).rows[0].stock;

  return { db, as, stockOf };
}

export const orderSql = (
  items: unknown[],
  { phone = "772 111 0558", name = "Ana", address = "Calle 1, Centro" } = {},
) =>
  `SELECT public.create_order_with_items('${name}', '${phone}', '${address}', NULL, '${JSON.stringify(items)}'::jsonb) AS r`;
