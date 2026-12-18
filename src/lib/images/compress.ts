/**
 * Compresión de imágenes en el navegador, sin dependencias.
 *
 * La foto se decodifica una vez, se reduce a un tamaño máximo y se codifica
 * bajando la calidad poco a poco hasta quedar por debajo del peso objetivo. Si ni
 * con la calidad mínima entra, se reduce un 20 % más la resolución y se repite.
 */

export type OutputType = "image/webp" | "image/jpeg";

export interface CompressOptions {
  /** Lado más largo en píxeles. */
  maxDimension: number;
  /** Peso objetivo en bytes. */
  targetBytes: number;
  startQuality?: number;
  minQuality?: number;
  type: OutputType;
}

export interface CompressedImage {
  blob: Blob;
  width: number;
  height: number;
  quality: number;
  type: OutputType;
}

export interface Size {
  width: number;
  height: number;
}

/** Codifica `source` a `width`×`height`. Inyectable para poder probarlo sin canvas. */
export type Encoder = (source: Size, width: number, height: number, type: OutputType, quality: number) => Promise<Blob>;

export function fitWithin({ width, height }: Size, maxDimension: number): Size {
  const longest = Math.max(width, height);
  if (longest <= maxDimension) return { width, height };
  const scale = maxDimension / longest;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

const QUALITY_STEP = 0.08;
const MAX_DOWNSCALES = 4;

export async function compressWith(source: Size, options: CompressOptions, encode: Encoder): Promise<CompressedImage> {
  const { targetBytes, type, startQuality = 0.82, minQuality = 0.5 } = options;
  let { width, height } = fitWithin(source, options.maxDimension);
  let best: CompressedImage | null = null;

  for (let round = 0; round <= MAX_DOWNSCALES; round++) {
    for (let quality = startQuality; quality >= minQuality - 1e-9; quality -= QUALITY_STEP) {
      const q = Math.round(quality * 100) / 100;
      const blob = await encode(source, width, height, type, q);
      const result = { blob, width, height, quality: q, type };
      if (!best || blob.size < best.blob.size) best = result;
      if (blob.size <= targetBytes) return result;
    }
    width = Math.max(1, Math.round(width * 0.8));
    height = Math.max(1, Math.round(height * 0.8));
  }
  return best!;
}

/* ---------------------------------------------------------------------------
 * Implementación para el navegador
 * ------------------------------------------------------------------------- */

const MAX_INPUT_BYTES = 30 * 1024 * 1024;

let webpSupport: Promise<boolean> | null = null;

/** Safari decodifica WebP pero no sabe codificarlo: en ese caso usamos JPEG. */
export function canEncodeWebp(): Promise<boolean> {
  webpSupport ??= new Promise((resolve) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1;
    canvas.toBlob((blob) => resolve(blob?.type === "image/webp"), "image/webp", 0.8);
  });
  return webpSupport;
}

type Decoded = Size & { source: CanvasImageSource; close: () => void };

async function decode(file: Blob): Promise<Decoded> {
  try {
    // Respeta la orientación EXIF de las fotos del celular.
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.decoding = "async";
      img.src = url;
      await img.decode();
      return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => {} };
    } catch {
      throw new Error("No se pudo leer la imagen. Usa una foto JPG, PNG o WebP.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

function canvasEncoder(decoded: Decoded): Encoder {
  const canvas = document.createElement("canvas");
  return (_source, width, height, type, quality) => {
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return Promise.reject(new Error("El navegador no permite procesar imágenes."));
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    if (type === "image/jpeg") {
      // JPEG no tiene transparencia: fondo hueso en lugar de negro.
      ctx.fillStyle = "#f6f1e9";
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(decoded.source, 0, 0, width, height);
    return new Promise((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No se pudo comprimir la imagen."))), type, quality),
    );
  };
}

export interface ImagePreset {
  maxDimension: number;
  targetBytes: number;
}

/** Comprime un archivo a varios tamaños decodificándolo una sola vez. */
export async function compressImageFile<K extends string>(
  file: File,
  presets: Record<K, ImagePreset>,
): Promise<Record<K, CompressedImage>> {
  if (!file.type.startsWith("image/")) throw new Error("El archivo no es una imagen.");
  if (file.size > MAX_INPUT_BYTES) throw new Error("La imagen pesa más de 30 MB.");

  const type: OutputType = (await canEncodeWebp()) ? "image/webp" : "image/jpeg";
  const decoded = await decode(file);
  try {
    const encode = canvasEncoder(decoded);
    const out = {} as Record<K, CompressedImage>;
    // Del más grande al más pequeño; cada uno reutiliza la imagen decodificada.
    const entries = (Object.entries(presets) as [K, ImagePreset][]).sort((a, b) => b[1].maxDimension - a[1].maxDimension);
    for (const [name, preset] of entries) {
      out[name] = await compressWith(decoded, { ...preset, type }, encode);
    }
    return out;
  } finally {
    decoded.close();
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
