import { describe, expect, it } from "vitest";
import { validateCheckout } from "./validation";

const ok = { name: "Ana López", phone: "772 111 0558", address: "Calle 1 #20, Centro", notes: "" };

describe("validateCheckout", () => {
  it("acepta un formulario completo", () => {
    expect(validateCheckout(ok)).toEqual({});
    expect(validateCheckout({ ...ok, phone: "+52 (772) 111-0558" })).toEqual({});
  });

  it("marca los campos faltantes", () => {
    const e = validateCheckout({ name: " ", phone: "", address: "", notes: "" });
    expect(Object.keys(e).sort()).toEqual(["address", "name", "phone"]);
  });

  it("exige al menos 10 dígitos de teléfono", () => {
    expect(validateCheckout({ ...ok, phone: "111 0558" }).phone).toBeDefined();
    expect(validateCheckout({ ...ok, phone: "abc" }).phone).toBeDefined();
  });

  it("respeta los límites de longitud del servidor", () => {
    expect(validateCheckout({ ...ok, address: "x".repeat(501) }).address).toBeDefined();
    expect(validateCheckout({ ...ok, notes: "x".repeat(1001) }).notes).toBeDefined();
  });
});
