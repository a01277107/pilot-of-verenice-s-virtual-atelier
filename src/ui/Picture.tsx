import { useState, type ImgHTMLAttributes } from "react";
import { cx } from "@/lib/cx";

interface PictureProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> {
  src: string | null | undefined;
  alt: string;
  /** Proporción del recuadro, p. ej. "4/5". Reserva el espacio y evita saltos. */
  ratio?: string;
  /** Imagen principal de la pantalla: se pide primero y sin lazy-load. */
  priority?: boolean;
  frameClassName?: string;
}

/** Imagen con recuadro reservado, carga diferida y aparición suave. */
export function Picture({ src, alt, ratio = "4/5", priority, className, frameClassName, ...props }: PictureProps) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className={cx("relative overflow-hidden bg-bone-200", frameClassName)} style={{ aspectRatio: ratio }}>
      {src ? (
        <img
          src={src}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "auto"}
          onLoad={() => setLoaded(true)}
          className={cx(
            "absolute inset-0 size-full object-cover transition-opacity duration-500",
            loaded ? "opacity-100" : "opacity-0",
            className,
          )}
          {...props}
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center font-serif text-sm text-ink-300 italic">
          Foto próximamente
        </div>
      )}
    </div>
  );
}
