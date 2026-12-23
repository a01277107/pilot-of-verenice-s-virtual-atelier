// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { CATEGORIES, SEASONS } from "../../src/features/admin/products/import/importSheet";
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

describe("import_products", () => {
  type ImportResult = { r: { products: number; variants: number; skipped: string[] } };
  const row = (sku: string, size: string, color: string, extra: Record<string, unknown> = {}) => ({
    sku, title: `Blusa ${sku}`, description: null, price: 450, category: "blusas", season: "primavera_verano",
    is_jewelry: false, is_christmas: false, size, color, stock: 3, ...extra,
  });
  // Los datos van como literal JSON; las comillas simples se escapan para SQL.
  const importSql = (rows: unknown[]) =>
    `SELECT public.import_products('${JSON.stringify(rows).replaceAll("'", "''")}'::jsonb) AS r`;
  const products = async (where = "sku IS NOT NULL") =>
    (await imp.db.query<{ sku: string; is_active: boolean; variants: number }>(
      `SELECT sku, is_active, (SELECT count(*)::int FROM product_variants v WHERE v.product_id = p.id) AS variants
         FROM products p WHERE ${where} ORDER BY sku`,
    )).rows;
  let imp: Db;

  beforeAll(async () => {
    imp = await createTestDatabase();
  }, 60_000);

  it("la plantilla usa los mismos valores que los enums de la base", async () => {
    const { rows } = await imp.db.query<{ c: string[]; s: string[] }>(
      "SELECT enum_range(NULL::product_category)::text[] AS c, enum_range(NULL::season)::text[] AS s",
    );
    expect(rows[0].c).toEqual(CATEGORIES);
    expect(rows[0].s).toEqual(SEASONS);
  });

  it("crea productos inactivos con sus variantes y normaliza el código", async () => {
    const { rows } = await imp.as<ImportResult>("authenticated", ADMIN_ID, importSql([
      row("vb-001", "CH", "Hueso", { title: "Blusa VB-001" }),
      row("VB-001", "M", "Hueso"),
      row("VB-002", "Única", "Oro", { title: "Anillo O'Hara", category: "joyeria_oro", season: null, is_jewelry: true, price: 0 }),
    ]));
    expect(rows[0].r).toEqual({ products: 2, variants: 3, skipped: [] });
    expect(await products()).toEqual([
      { sku: "VB-001", is_active: false, variants: 2 },
      { sku: "VB-002", is_active: false, variants: 1 },
    ]);
  });

  it("salta los códigos que ya existen sin tocarlos", async () => {
    const { rows } = await imp.as<ImportResult>("authenticated", ADMIN_ID, importSql([
      row("VB-001", "G", "Vino", { title: "Otro nombre" }),
      row("VB-003", "M", "Negro"),
    ]));
    expect(rows[0].r).toEqual({ products: 1, variants: 1, skipped: ["VB-001"] });
    const { rows: kept } = await imp.db.query<{ title: string }>("SELECT title FROM products WHERE sku = 'VB-001'");
    expect(kept).toEqual([{ title: "Blusa VB-001" }]);
    expect((await products("sku = 'VB-001'"))[0].variants).toBe(2);
  });

  it.each([
    ["precio negativo", [row("VB-010", "M", "Rojo", { price: -1 })], /precio inválido/],
    ["precio 0 en ropa", [row("VB-010", "M", "Rojo", { price: 0 })], /precio inválido/],
    ["precio como texto", [row("VB-010", "M", "Rojo", { price: "450" })], /precio inválido/],
    ["categoría fuera del enum", [row("VB-010", "M", "Rojo", { category: "faldas" })], /categoría inválida/],
    ["temporada fuera del enum", [row("VB-010", "M", "Rojo", { season: "verano" })], /temporada inválida/],
    ["stock decimal", [row("VB-010", "M", "Rojo", { stock: 1.5 })], /stock inválido/],
    ["stock negativo", [row("VB-010", "M", "Rojo", { stock: -2 })], /stock inválido/],
    ["joyería con categoría de ropa", [row("VB-010", "U", "Oro", { is_jewelry: true, season: null })], /no coincide/],
    ["código con espacios", [row("VB 010", "M", "Rojo")], /código inválido/],
    ["combinación repetida", [row("VB-010", "M", "Rojo"), row("VB-010", "m", "rojo")], /repetida/],
    ["datos distintos en el mismo código", [row("VB-010", "M", "Rojo"), row("VB-010", "G", "Rojo", { price: 500 })], /datos distintos/],
  ])("rechaza %s", async (_label, rows, error) => {
    await expect(imp.as("authenticated", ADMIN_ID, importSql(rows))).rejects.toThrow(error);
  });

  it("si una fila es inválida no guarda nada del lote", async () => {
    const before = await products("true");
    await expect(imp.as("authenticated", ADMIN_ID, importSql([
      row("VB-020", "M", "Rojo"),
      row("VB-021", "M", "Rojo"),
      row("VB-022", "M", "Rojo", { stock: "muchos" }),
    ]))).rejects.toThrow(/Fila 3 \(VB-022\): stock inválido/);
    expect(await products("true")).toEqual(before);
  });

  it("deshace los productos ya insertados si falla uno posterior", async () => {
    const before = await products("true");
    // Trigger solo de prueba: simula un error de la base a mitad del guardado.
    await imp.db.exec(`
      CREATE FUNCTION public.boom() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN IF NEW.sku = 'VB-BOOM' THEN RAISE EXCEPTION 'falla simulada'; END IF; RETURN NEW; END $$;
      CREATE TRIGGER boom BEFORE INSERT ON public.products FOR EACH ROW EXECUTE FUNCTION public.boom();`);
    try {
      await expect(imp.as("authenticated", ADMIN_ID, importSql([
        row("VB-040", "M", "Rojo"),
        row("VB-041", "M", "Rojo"),
        row("VB-BOOM", "M", "Rojo"),
      ]))).rejects.toThrow(/falla simulada/);
    } finally {
      await imp.db.exec("DROP TRIGGER boom ON public.products; DROP FUNCTION public.boom();");
    }
    expect(await products("true")).toEqual(before);
  });

  it("rechaza lotes de más de 500 filas", async () => {
    const before = await products("true");
    const rows = Array.from({ length: 501 }, (_, i) => row(`VB-${1000 + i}`, "M", "Rojo"));
    await expect(imp.as("authenticated", ADMIN_ID, importSql(rows))).rejects.toThrow(/Máximo 500 filas/);
    expect(await products("true")).toEqual(before);
  });

  it("acepta exactamente el límite de 500 filas", async () => {
    const rows = Array.from({ length: 500 }, (_, i) => row(`LOTE-${Math.floor(i / 5)}`, `T${i % 5}`, "Rojo"));
    const { rows: res } = await imp.as<ImportResult>("authenticated", ADMIN_ID, importSql(rows));
    expect(res[0].r).toEqual({ products: 100, variants: 500, skipped: [] });
  });

  it("solo un admin puede importar", async () => {
    const rows = [row("VB-030", "M", "Rojo")];
    await expect(imp.as("authenticated", USER_ID, importSql(rows))).rejects.toThrow(/No autorizado/);
    await expect(imp.as("anon", null, importSql(rows))).rejects.toThrow(/permission denied/);
    expect(await products("sku = 'VB-030'")).toEqual([]);
  });

  it("el código es único y opcional", async () => {
    await imp.db.exec("INSERT INTO products (title, price, category) VALUES ('Sin código', 10, 'blusas'), ('Sin código 2', 10, 'blusas')");
    await expect(
      imp.db.exec("INSERT INTO products (sku, title, price, category) VALUES ('VB-002', 'Duplicado', 10, 'blusas')"),
    ).rejects.toThrow(/products_sku_key/);
    await expect(
      imp.db.exec("INSERT INTO products (sku, title, price, category) VALUES ('vb-099', 'Minúsculas', 10, 'blusas')"),
    ).rejects.toThrow(/products_sku_format/);
  });
});
