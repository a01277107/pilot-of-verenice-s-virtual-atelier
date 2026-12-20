// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { ADMIN_ID, PRODUCT, USER_ID, VARIANT, createTestDatabase, orderSql } from "./shim";

type Db = Awaited<ReturnType<typeof createTestDatabase>>;
type OrderResult = { r: { order_id: string; total: number; items: { quantity: number; unit_price: number }[] } };

let t: Db;
const anon = (sql: string) => t.as("anon", null, sql);
const admin = (sql: string) => t.as("authenticated", ADMIN_ID, sql);
const user = (sql: string) => t.as("authenticated", USER_ID, sql);
const count = async (run: Promise<{ rows: unknown[] }>) => ((await run).rows[0] as { c: number }).c;

beforeAll(async () => {
  t = await createTestDatabase();
}, 60_000);

describe("create_order_with_items", () => {
  let firstOrderId = "";

  it("crea el pedido con precios del servidor y descuenta stock", async () => {
    const { rows } = await t.as<OrderResult>("anon", null, orderSql([{ variant_id: VARIANT.active, quantity: 2 }]));
    expect(Number(rows[0].r.total)).toBe(200);
    expect(rows[0].r.items).toHaveLength(1);
    expect(await t.stockOf(VARIANT.active)).toBe(3);
    firstOrderId = rows[0].r.order_id;
  });

  it.each([
    ["agrupa variantes repetidas antes de validar stock", [{ variant_id: VARIANT.active, quantity: 2 }, { variant_id: VARIANT.active, quantity: 2 }], /Stock insuficiente/],
    ["rechaza productos ocultos", [{ variant_id: VARIANT.hidden, quantity: 1 }], /no está disponible/],
    ["rechaza joyería", [{ variant_id: VARIANT.jewelry, quantity: 1 }], /no está disponible/],
    ["rechaza carrito vacío", [], /no tiene productos/],
    ["rechaza cantidad 0", [{ variant_id: VARIANT.active, quantity: 0 }], /inválido/],
    ["rechaza cantidad negativa", [{ variant_id: VARIANT.active, quantity: -3 }], /inválido/],
    ["rechaza ids basura", [{ variant_id: "x", quantity: 1 }], /inválido/],
    ["limita cantidad por variante", [{ variant_id: VARIANT.active, quantity: 21 }], /máxima/],
  ])("%s", async (_label, items, error) => {
    await expect(anon(orderSql(items, { phone: "5550001111" }))).rejects.toThrow(error);
  });

  it("valida datos del cliente", async () => {
    const items = [{ variant_id: VARIANT.active, quantity: 1 }];
    await expect(anon(orderSql(items, { phone: "abc" }))).rejects.toThrow(/Teléfono/);
    await expect(anon(orderSql(items, { phone: "5550001111", name: "a".repeat(500) }))).rejects.toThrow(/Nombre/);
  });

  it("limita a 3 pedidos pendientes por teléfono aunque cambie el formato", async () => {
    const items = [{ variant_id: VARIANT.active, quantity: 1 }];
    await anon(orderSql(items, { phone: "+52 (772) 111-0558" }));
    await anon(orderSql(items));
    await expect(anon(orderSql(items, { phone: "7721110558" }))).rejects.toThrow(/pendientes/);
    expect(await t.stockOf(VARIANT.active)).toBe(1);
  });

  describe("set_order_status", () => {
    it("solo lo ejecuta un admin", async () => {
      await expect(anon(`SELECT public.set_order_status('${firstOrderId}', 'cancelled')`)).rejects.toThrow(/permission denied/);
      await expect(user(`SELECT public.set_order_status('${firstOrderId}', 'cancelled')`)).rejects.toThrow(/No autorizado/);
    });

    it("no permite editar pedidos directamente", async () => {
      const res = await admin(`UPDATE orders SET total = 1 WHERE id = '${firstOrderId}'`);
      expect(res.affectedRows).toBe(0);
    });

    it("cancelar devuelve el stock una sola vez y es definitivo", async () => {
      const before = await t.stockOf(VARIANT.active);
      await admin(`SELECT public.set_order_status('${firstOrderId}', 'confirmed')`);
      await admin(`SELECT public.set_order_status('${firstOrderId}', 'cancelled')`);
      expect(await t.stockOf(VARIANT.active)).toBe(before + 2);
      await admin(`SELECT public.set_order_status('${firstOrderId}', 'cancelled')`);
      expect(await t.stockOf(VARIANT.active)).toBe(before + 2);
      await expect(admin(`SELECT public.set_order_status('${firstOrderId}', 'pending')`)).rejects.toThrow(/reactivarse/);
      await expect(admin(`SELECT public.set_order_status('${firstOrderId}', 'shipped')`)).rejects.toThrow(/inválido/);
    });
  });
});

describe("RLS", () => {
  it("anon ve solo productos activos y sus variantes", async () => {
    expect(await count(anon("SELECT count(*)::int c FROM products"))).toBe(2);
    expect(await count(anon(`SELECT count(*)::int c FROM product_variants WHERE product_id = '${PRODUCT.hidden}'`))).toBe(0);
    expect(await count(anon(`SELECT count(*)::int c FROM product_variants WHERE product_id = '${PRODUCT.active}'`))).toBe(1);
  });

  it("admin ve todo el catálogo", async () => {
    expect(await count(admin("SELECT count(*)::int c FROM products"))).toBe(3);
    expect(await count(admin("SELECT count(*)::int c FROM product_variants"))).toBe(3);
  });

  it("solo admin ve pedidos", async () => {
    expect(await count(anon("SELECT count(*)::int c FROM orders"))).toBe(0);
    expect(await count(user("SELECT count(*)::int c FROM orders"))).toBe(0);
    expect(await count(admin("SELECT count(*)::int c FROM orders"))).toBeGreaterThan(0);
  });

  it("solo admin cambia site_settings", async () => {
    expect((await user("UPDATE site_settings SET value = 'false' WHERE key = 'christmas_enabled'")).affectedRows).toBe(0);
    expect((await admin("UPDATE site_settings SET value = 'false' WHERE key = 'christmas_enabled'")).affectedRows).toBe(1);
  });

  it("un usuario no puede darse rol admin", async () => {
    await expect(user(`INSERT INTO user_roles (user_id, role) VALUES ('${USER_ID}', 'admin')`)).rejects.toThrow(/row-level security/);
  });

  it("has_role se evalúa una vez por consulta (InitPlan)", async () => {
    const plan = await anon("EXPLAIN SELECT id FROM products WHERE is_active");
    expect(plan.rows.map((r) => (r as Record<string, string>)["QUERY PLAN"]).join("\n")).toMatch(/InitPlan/);
  });
});

describe("storage", () => {
  it("el bucket de productos acepta solo WebP/JPEG de hasta 1 MB", async () => {
    const { rows } = await t.db.query<{ file_size_limit: string; allowed_mime_types: string[] }>(
      "SELECT file_size_limit, allowed_mime_types FROM storage.buckets WHERE id = 'products'",
    );
    expect(Number(rows[0].file_size_limit)).toBe(1_048_576);
    expect(rows[0].allowed_mime_types).toEqual(["image/webp", "image/jpeg"]);
  });
});

describe("limpieza de pruebas de carga", () => {
  it("el SQL de loadtests/README.md devuelve el stock y cancela los pedidos de k6", async () => {
    const readme = fs.readFileSync(path.resolve(import.meta.dirname, "../../loadtests/README.md"), "utf8");
    const cleanup = readme.slice(readme.indexOf("Limpieza en staging")).match(/```sql\n([\s\S]*?)```/)![1];

    const before = await t.stockOf(VARIANT.active);
    await anon(
      `SELECT public.create_order_with_items('Prueba de carga', '7719990000', 'Dirección de prueba', 'k6 load test', '${JSON.stringify([{ variant_id: VARIANT.active, quantity: 1 }])}'::jsonb)`,
    );
    expect(await t.stockOf(VARIANT.active)).toBe(before - 1);

    await t.db.exec(cleanup);
    expect(await t.stockOf(VARIANT.active)).toBe(before);
    const { rows } = await t.db.query<{ status: string }>("SELECT status FROM public.orders WHERE notes = 'k6 load test'");
    expect(rows.map((r) => r.status)).toEqual(["cancelled"]);
  });
});

describe("pedidos sin teléfono", () => {
  const items = [{ variant_id: VARIANT.active, quantity: 1 }];
  const order = (name: string, address: string, phone = "NULL") =>
    `SELECT public.create_order_with_items('${name}', ${phone}, '${address}', NULL, '${JSON.stringify(items)}'::jsonb) AS r`;
  let fresh: Db;

  beforeAll(async () => {
    fresh = await createTestDatabase();
  }, 60_000);

  it("acepta teléfono nulo o vacío y lo guarda como NULL", async () => {
    await fresh.as("anon", null, order("Ana López", "Calle 1, Centro"));
    await fresh.as("anon", null, order("Ana López", "Calle 1, Centro", "'  '"));
    const { rows } = await fresh.db.query("SELECT customer_phone FROM public.orders");
    expect(rows).toEqual([{ customer_phone: null }, { customer_phone: null }]);
  });

  it("limita a 3 pendientes por nombre y dirección, sin afectar a otras personas", async () => {
    await fresh.as("anon", null, order("ana  lópez", "CALLE 1,  Centro"));
    await expect(fresh.as("anon", null, order("Ana López", "Calle 1, Centro"))).rejects.toThrow(/pendientes/);
    await fresh.as("anon", null, order("Ana López", "Calle 2, Centro"));
    expect(await fresh.stockOf(VARIANT.active)).toBe(1);
  });
});

describe("sobrecarga heredada de create_order_with_items", () => {
  const DROP_MIGRATION = "20261219120000_drop_legacy_order_overload.sql";
  // Misma firma que existía en producción fuera de las migraciones (creada por Lovable).
  const LEGACY_OVERLOAD = `
    CREATE FUNCTION public.create_order_with_items(
      _customer_name TEXT, _customer_phone TEXT, _items JSONB, _notes TEXT, _shipping_address TEXT
    ) RETURNS UUID LANGUAGE sql AS $$ SELECT gen_random_uuid() $$;
    GRANT EXECUTE ON FUNCTION public.create_order_with_items(TEXT, TEXT, JSONB, TEXT, TEXT) TO anon, authenticated;`;
  // Así llama PostgREST cuando el front usa db.rpc(...): solo argumentos nombrados.
  const namedCall = (items: unknown[]) => `
    SELECT public.create_order_with_items(
      _customer_name => 'Ana', _customer_phone => '772 111 0558', _items => '${JSON.stringify(items)}'::jsonb,
      _notes => NULL, _shipping_address => 'Calle 1, Centro') AS r`;

  let legacy: Db;
  let ambiguousError: unknown;

  beforeAll(async () => {
    legacy = await createTestDatabase({
      beforeMigration: async (file, db) => {
        if (file !== DROP_MIGRATION) return;
        await db.exec(LEGACY_OVERLOAD);
        // Reproduce el error de producción antes de aplicar la migración.
        ambiguousError = await db.query(namedCall([])).then(() => null, (e: unknown) => e);
      },
    });
  }, 60_000);

  it("con las dos versiones la llamada con nombres es ambigua", () => {
    expect(String(ambiguousError)).toMatch(/is not unique|best candidate/);
  });

  it("después de las migraciones solo queda la versión que regresa JSONB", async () => {
    const { rows } = await legacy.db.query<{ args: string; ret: string }>(`
      SELECT pg_get_function_identity_arguments(p.oid) AS args, pg_get_function_result(p.oid) AS ret
        FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
       WHERE n.nspname = 'public' AND p.proname = 'create_order_with_items'`);
    expect(rows).toEqual([
      {
        args: "_customer_name text, _customer_phone text, _shipping_address text, _notes text, _items jsonb",
        ret: "jsonb",
      },
    ]);
  });

  it("un pedido con argumentos nombrados funciona como anon", async () => {
    const { rows } = await legacy.as<OrderResult>("anon", null, namedCall([{ variant_id: VARIANT.active, quantity: 1 }]));
    expect(Number(rows[0].r.total)).toBe(100);
    expect(rows[0].r.items).toHaveLength(1);
    expect(await legacy.stockOf(VARIANT.active)).toBe(4);
  });
});
