import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from "react";
import { Link, type LinkProps } from "react-router";
import { cx } from "@/lib/cx";

type Variant = "primary" | "secondary" | "ghost" | "onWine" | "cream";
type Size = "sm" | "md" | "lg";

interface StyleProps {
  variant?: Variant;
  size?: Size;
  block?: boolean;
}

const VARIANTS: Record<Variant, string> = {
  primary: "bg-wine-700 text-bone-50 hover:bg-wine-800 active:bg-wine-900",
  secondary: "border border-wine-700/70 text-wine-700 hover:bg-wine-50 active:bg-wine-100",
  ghost: "text-ink-700 hover:bg-bone-200 active:bg-bone-300",
  onWine: "border border-gold-300/70 text-bone-50 hover:bg-bone-50/10 active:bg-bone-50/15",
  /** Sólido crema sobre fondos vino: la acción principal de la banda de joyería. */
  cream: "bg-cream text-wine-950 hover:bg-bone-200 active:bg-bone-300",
};

const SIZES: Record<Size, string> = {
  sm: "min-h-9 rounded-lg px-4 py-2 text-sm",
  md: "min-h-11 rounded-xl px-6 py-3 text-sm tracking-wide",
  lg: "min-h-12 rounded-xl px-8 py-3.5 text-sm tracking-wide",
};

export function buttonClasses({ variant = "primary", size = "md", block }: StyleProps, className?: string) {
  return cx(
    "inline-flex select-none items-center justify-center gap-2 font-medium whitespace-nowrap",
    "transition-colors duration-150 disabled:pointer-events-none disabled:opacity-45",
    "aria-disabled:pointer-events-none aria-disabled:opacity-45",
    VARIANTS[variant],
    SIZES[size],
    block && "w-full",
    className,
  );
}

export function Button({
  variant,
  size,
  block,
  className,
  type = "button",
  ...props
}: StyleProps & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type={type} className={buttonClasses({ variant, size, block }, className)} {...props} />;
}

export function ButtonLink({ variant, size, block, className, ...props }: StyleProps & LinkProps) {
  return <Link className={buttonClasses({ variant, size, block }, className)} {...props} />;
}

/** Enlace externo (WhatsApp) con aspecto de botón. */
export function ButtonAnchor({
  variant,
  size,
  block,
  className,
  ...props
}: StyleProps & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant, size, block }, className)} {...props} />
  );
}

/** Enlace de texto subrayado con filete dorado. */
export function TextLink({ className, ...props }: LinkProps) {
  return (
    <Link
      className={cx(
        "font-medium text-wine-700 underline decoration-gold-400 decoration-1 underline-offset-[5px]",
        "transition-colors hover:text-wine-800 hover:decoration-wine-700",
        className,
      )}
      {...props}
    />
  );
}
