import { describe, expect, it } from "vitest";
import { validateCheckout } from "./validation";

const ok = { name: "Ana López", address: "Calle 1 #20, Centro", notes: "" };

describe("validateCheckout", () => {
  it("acepta un formulario completo", () => {
    expect(validateCheckout(ok)).toEqual({});
  });

  it("marca los campos faltantes", () => {
    const e = validateCheckout({ name: " ", address: "", notes: "" });
    expect(Object.keys(e).sort()).toEqual(["address", "name"]);
  });

  it("respeta los límites de longitud del servidor", () => {
    expect(validateCheckout({ ...ok, address: "x".repeat(501) }).address).toBeDefined();
    expect(validateCheckout({ ...ok, notes: "x".repeat(1001) }).notes).toBeDefined();
  });
});
