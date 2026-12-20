import { describe, expect, it } from "vitest";
import { customerWhatsAppUrl, toWhatsAppNumber } from "./customerContact";

describe("toWhatsAppNumber", () => {
  it("agrega la lada de México a números de 10 dígitos", () => {
    expect(toWhatsAppNumber("772 111 0558")).toBe("527721110558");
  });

  it("respeta números que ya traen lada", () => {
    expect(toWhatsAppNumber("+52 (772) 111-0558")).toBe("527721110558");
    expect(toWhatsAppNumber("+1 555 123 4567")).toBe("15551234567");
  });

  it("rechaza números incompletos", () => {
    expect(toWhatsAppNumber("111 0558")).toBeNull();
  });
});

describe("customerWhatsAppUrl", () => {
  it("saluda por el primer nombre y menciona el folio", () => {
    const url = customerWhatsAppUrl("7721110558", "Ana López", "ac851308-2e63")!;
    expect(url.startsWith("https://wa.me/527721110558?text=")).toBe(true);
    expect(decodeURIComponent(url)).toContain("Hola Ana, te escribe Verenice");
    expect(decodeURIComponent(url)).toContain("AC851308");
  });
});
