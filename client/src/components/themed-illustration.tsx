import { useState } from "react";

interface ThemedIllustrationProps {
  lightSrc: string;
  darkSrc: string;
  alt: string;
  variant?: "hero" | "soft";
  className?: string;
  fallbackIcon?: React.ReactNode;
}

export function ThemedIllustration({
  lightSrc,
  darkSrc,
  alt,
  variant = "soft",
  className = "",
  fallbackIcon,
}: ThemedIllustrationProps) {
  const [lightFailed, setLightFailed] = useState(false);
  const [darkFailed, setDarkFailed] = useState(false);

  const imgFit =
    variant === "hero" ? "object-cover object-center" : "object-contain";
  const maskClass = variant === "hero" ? "pg-art-hero" : "pg-art-soft";
  const motionClass =
    "h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.03]";

  if (lightFailed && darkFailed) {
    return (
      <div
        className={`flex items-center justify-center text-primary/70 ${className}`}
      >
        {fallbackIcon}
      </div>
    );
  }

  return (
    <div
      className={`pg-illustration relative overflow-hidden ${maskClass} ${className}`}
    >
      <img
        src={lightFailed ? darkSrc : lightSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setLightFailed(true)}
        className={`pg-art-light block dark:hidden ${imgFit} ${motionClass}`}
      />
      <img
        src={darkFailed ? lightSrc : darkSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setDarkFailed(true)}
        className={`pg-art-dark hidden dark:block ${imgFit} ${motionClass}`}
      />
    </div>
  );
}
