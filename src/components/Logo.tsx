import logoV from "@/assets/logo-v.png";
import { SITE } from "@/config/site";

interface LogoProps {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
}

export const Logo = ({ size = "md", showText = true }: LogoProps) => {
  const sizes = { sm: "h-9", md: "h-12", lg: "h-20" };
  return (
    <div className="flex items-center gap-3">
      <img
        src={logoV}
        alt="V' Boutique logo"
        className={`${sizes[size]} w-auto object-contain`}
        width={512}
        height={512}
      />
      {showText && (
        <div className="flex flex-col leading-none">
          <span className="font-serif text-xl md:text-2xl text-primary tracking-tight">
            {SITE.name}
          </span>
          <span className="font-sans text-[10px] md:text-xs uppercase tracking-[0.25em] text-muted-foreground">
            {SITE.tagline}
          </span>
        </div>
      )}
    </div>
  );
};
