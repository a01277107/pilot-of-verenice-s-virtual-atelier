import { describe, expect, it, vi } from "vitest";
import { compressWith, fitWithin, formatBytes, type Encoder } from "./compress";

/** Simula un codificador: el peso crece con los píxeles y la calidad. */
const fakeEncoder = (bytesPerPixelAtQ1: number) =>
  vi.fn<Encoder>(async (_src, width, height, type, quality) => {
    const size = Math.round(width * height * bytesPerPixelAtQ1 * quality);
    return new Blob([new Uint8Array(size)], { type });
  });

describe("fitWithin", () => {
  it("no agranda imágenes pequeñas", () => {
    expect(fitWithin({ width: 800, height: 600 }, 1600)).toEqual({ width: 800, height: 600 });
  });

  it("reduce manteniendo la proporción por el lado más largo", () => {
    expect(fitWithin({ width: 4032, height: 3024 }, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin({ width: 3024, height: 4032 }, 1600)).toEqual({ width: 1200, height: 1600 });
  });
});

describe("compressWith", () => {
  const photo = { width: 4032, height: 3024 }; // foto típica de celular (12 MP)

  it("devuelve el primer intento que cumple el peso objetivo", async () => {
    const encode = fakeEncoder(0.1);
    const out = await compressWith(photo, { maxDimension: 1600, targetBytes: 200_000, type: "image/webp" }, encode);
    expect(out.width).toBe(1600);
    expect(out.blob.size).toBeLessThanOrEqual(200_000);
    expect(out.quality).toBe(0.82);
    expect(encode).toHaveBeenCalledTimes(1);
  });

  it("baja la calidad antes de bajar la resolución", async () => {
    const encode = fakeEncoder(0.12);
    const out = await compressWith(photo, { maxDimension: 1600, targetBytes: 180_000, type: "image/webp" }, encode);
    expect(out.width).toBe(1600);
    expect(out.quality).toBeLessThan(0.82);
    expect(out.blob.size).toBeLessThanOrEqual(180_000);
  });

  it("reduce la resolución si ni con calidad mínima alcanza", async () => {
    const encode = fakeEncoder(0.5);
    const out = await compressWith(photo, { maxDimension: 1600, targetBytes: 180_000, type: "image/webp" }, encode);
    expect(out.width).toBeLessThan(1600);
    expect(out.blob.size).toBeLessThanOrEqual(180_000);
  });

  it("si nunca alcanza el objetivo devuelve el resultado más ligero", async () => {
    const encode = fakeEncoder(50);
    const out = await compressWith(photo, { maxDimension: 1600, targetBytes: 1_000, type: "image/jpeg" }, encode);
    const sizes = await Promise.all(encode.mock.results.map((r) => r.value as Promise<Blob>));
    expect(out.blob.size).toBe(Math.min(...sizes.map((b) => b.size)));
    expect(out.type).toBe("image/jpeg");
  });
});

describe("formatBytes", () => {
  it("formatea en B, KB y MB", () => {
    expect(formatBytes(500)).toBe("500 B");
    expect(formatBytes(150 * 1024)).toBe("150 KB");
    expect(formatBytes(3.2 * 1024 * 1024)).toBe("3.2 MB");
  });
});
