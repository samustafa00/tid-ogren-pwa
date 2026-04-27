import { useEffect, useState } from "react";
import { PLACEHOLDER_SIGN_PATH } from "../utils/slug";

interface ImageWithFallbackProps {
  src: string;
  alt: string;
  className?: string;
}

const INLINE_PLACEHOLDER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480">
      <rect width="480" height="480" rx="32" fill="#e5e7eb"/>
      <circle cx="240" cy="184" r="78" fill="#bfdbfe"/>
      <path d="M154 344c20-56 58-84 112-84 50 0 88 28 112 84" fill="none" stroke="#2563eb" stroke-width="24" stroke-linecap="round"/>
      <text x="240" y="414" text-anchor="middle" font-family="Arial, sans-serif" font-size="28" font-weight="700" fill="#475569">Görsel yüklenemedi</text>
    </svg>
  `);

type ImageFallbackMode = "primary" | "placeholder" | "inline";

export function ImageWithFallback({ src, alt, className }: ImageWithFallbackProps) {
  const [mode, setMode] = useState<ImageFallbackMode>("primary");

  useEffect(() => {
    setMode("primary");
  }, [src]);

  const imageSrc = mode === "primary" ? src : mode === "placeholder" ? PLACEHOLDER_SIGN_PATH : INLINE_PLACEHOLDER;

  function handleError() {
    setMode((current) => {
      if (current === "primary") return "placeholder";
      if (current === "placeholder") return "inline";
      return current;
    });
  }

  return (
    <img
      src={imageSrc || INLINE_PLACEHOLDER}
      alt={alt}
      className={className}
      loading="eager"
      onError={handleError}
    />
  );
}
