import { ChevronLeft } from "lucide-react";
import { useLocation, useNavigate } from "react-router";
import { cx } from "@/lib/cx";

interface BackButtonProps {
  /** A dónde ir si se entró directo a esta pantalla (enlace compartido, pestaña nueva). */
  fallback: string;
  label?: string;
  tone?: "ink" | "bone";
  className?: string;
}

/** Regresa a la pantalla anterior de la tienda; si no hay, va a `fallback`. */
export function BackButton({ fallback, label = "Regresar", tone = "ink", className }: BackButtonProps) {
  const navigate = useNavigate();
  const location = useLocation();
  // React Router marca con key "default" la primera pantalla de la visita.
  const canGoBack = location.key !== "default";

  return (
    <button
      type="button"
      onClick={() => (canGoBack ? navigate(-1) : navigate(fallback))}
      className={cx(
        "-ml-2 inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm transition-colors",
        tone === "ink" ? "text-ink-500 hover:text-wine-700" : "text-bone-100/85 hover:text-bone-50",
        className,
      )}
    >
      <ChevronLeft className="size-4" aria-hidden />
      {label}
    </button>
  );
}
