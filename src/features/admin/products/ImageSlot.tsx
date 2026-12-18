import { ImagePlus, X } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { formatBytes } from "@/lib/images/compress";
import { thumbUrlFor } from "@/lib/images/paths";
import { uploadProductImage } from "@/lib/images/storage";

interface ImageSlotProps {
  label: string;
  hint: string;
  value: string | null;
  onChange: (url: string | null) => void;
  /** Avisa de cada imagen subida para poder borrarla si no se guarda. */
  onUploaded: (url: string) => void;
}

export function ImageSlot({ label, hint, value, onChange, onUploaded }: ImageSlotProps) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [stats, setStats] = useState<string | null>(null);

  const handle = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setStats(null);
    try {
      const result = await uploadProductImage(file);
      onUploaded(result.url);
      onChange(result.url);
      setStats(`${formatBytes(result.originalBytes)} → ${formatBytes(result.full.blob.size)} (${result.full.width}×${result.full.height})`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo subir la imagen");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <p className="text-sm font-medium text-ink-900">{label}</p>
      <p className="mt-0.5 text-sm text-ink-500">{hint}</p>
      <div className="mt-3 flex items-start gap-4">
        <div className="relative w-28 shrink-0">
          {value ? (
            <>
              <img src={thumbUrlFor(value) ?? value} alt="" className="aspect-[4/5] w-full bg-bone-200 object-cover" />
              <button
                type="button"
                onClick={() => {
                  onChange(null);
                  setStats(null);
                }}
                aria-label={`Quitar ${label.toLowerCase()}`}
                className="absolute top-1 right-1 grid size-7 place-items-center rounded-full bg-bone-50/90 text-ink-700 hover:text-danger"
              >
                <X className="size-4" />
              </button>
            </>
          ) : (
            <div className="grid aspect-[4/5] w-full place-items-center border border-dashed border-ink-300 bg-bone-50 text-ink-300">
              <ImagePlus className="size-6" />
            </div>
          )}
          {busy && (
            <div className="absolute inset-0 grid place-items-center bg-bone-50/80 text-xs text-ink-700">Optimizando…</div>
          )}
        </div>
        <div className="space-y-2 pt-1">
          <label
            htmlFor={id}
            className="inline-flex h-9 cursor-pointer items-center rounded-sm border border-wine-700/70 px-3.5 text-sm font-medium text-wine-700 hover:bg-wine-50"
          >
            {value ? "Cambiar foto" : "Subir foto"}
          </label>
          <input
            id={id}
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              handle(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {stats && <p className="tabular text-xs text-success">Optimizada: {stats}</p>}
          <p className="text-xs text-ink-500">Se reduce automáticamente antes de subirse.</p>
        </div>
      </div>
    </div>
  );
}
