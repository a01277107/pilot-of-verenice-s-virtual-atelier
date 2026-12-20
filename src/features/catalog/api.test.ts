import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CatalogFilter } from "./api";

/** Registra cada filtro que fetchCatalogPage le pide a PostgREST. */
const calls: [string, ...unknown[]][] = [];
vi.mock("@/lib/supabase/rest", () => {
  const builder: Record<string, unknown> = {};
  for (const m of ["from", "select", "eq", "order"]) {
    builder[m] = (...args: unknown[]) => {
      calls.push([m, ...args]);
      return builder;
    };
  }
  builder.range = async () => ({ data: [], error: null });
  return { db: builder };
});

const { fetchCatalogPage } = await import("./api");
const eqs = () => calls.filter((c) => c[0] === "eq").map((c) => c.slice(1));

describe("fetchCatalogPage", () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it("una temporada incluye piezas navideñas y respeta el tipo", async () => {
    const filter: CatalogFilter = { kind: "season", season: "otono_invierno" };
    await fetchCatalogPage(filter, "sueter", 0);
    expect(eqs()).toEqual([
      ["is_active", true],
      ["season", "otono_invierno"],
      ["is_jewelry", false],
      ["category", "sueter"],
    ]);
  });

  it("navidad filtra solo por is_christmas", async () => {
    await fetchCatalogPage({ kind: "christmas" }, null, 0);
    expect(eqs()).toContainEqual(["is_christmas", true]);
    expect(eqs()).not.toContainEqual(["season", expect.anything()]);
  });
});
