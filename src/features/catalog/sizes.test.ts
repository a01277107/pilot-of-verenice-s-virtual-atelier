import { describe, expect, it } from "vitest";
import { compareSizes } from "./sizes";

describe("compareSizes", () => {
  it("ordena tallas en letras de chica a grande", () => {
    expect(["G", "CH", "M", "XG", "Única"].sort(compareSizes)).toEqual(["CH", "M", "G", "XG", "Única"]);
    expect(["L", "S", "XL", "M"].sort(compareSizes)).toEqual(["S", "M", "L", "XL"]);
  });

  it("ordena tallas numéricas", () => {
    expect(["10", "5", "7.5", "28"].sort(compareSizes)).toEqual(["5", "7.5", "10", "28"]);
  });

  it("pone primero las tallas conocidas y luego el resto", () => {
    expect(["Petite", "M", "Ajustable"].sort(compareSizes)).toEqual(["M", "Ajustable", "Petite"]);
  });
});
