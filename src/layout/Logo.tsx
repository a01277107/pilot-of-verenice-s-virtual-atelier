import mark1x from "@/assets/img/logo-mark-64.webp";
import mark2x from "@/assets/img/logo-mark-128.webp";
import { cx } from "@/lib/cx";

interface LogoProps {
  tone?: "wine" | "bone";
  className?: string;
}

/** Gancho en V + nombre. En fondos vino el gancho se pinta en hueso. */
export function Logo({ tone = "wine", className }: LogoProps) {
  return (
    <span className={cx("inline-flex items-center gap-2.5", className)}>
      <img
        src={mark1x}
        srcSet={`${mark1x} 1x, ${mark2x} 2x`}
        alt=""
        width={25}
        height={32}
        className={cx("h-8 w-auto", tone === "bone" && "brightness-0 invert-[.96] sepia-[.15]")}
      />
      <span className="flex flex-col leading-none">
        <span className={cx("font-serif text-[1.375rem] tracking-tight", tone === "wine" ? "text-wine-700" : "text-bone-50")}>
          V’ Boutique
        </span>
        <span className={cx("mt-0.5 font-serif text-[0.8125rem] italic", tone === "wine" ? "text-ink-500" : "text-gold-300")}>
          by Verenice
        </span>
      </span>
    </span>
  );
}
