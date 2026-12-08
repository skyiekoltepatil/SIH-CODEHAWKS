import { useState } from "react";

/**
 * Computes 2-letter user initials using the 1st letter of the first name
 * and the last letter of the last name (or 1st + last letter of a single word).
 * Example: "Bhushan Kolte" -> "BE".
 */
export function getUserInitials(name, fallbackEmail = "") {
  const cleaned = String(name || "").trim();
  const source =
    cleaned && !cleaned.includes("@")
      ? cleaned
      : String(fallbackEmail || cleaned || "")
          .split("@")[0]
          .replace(/[._-]+/g, " ")
          .trim();

  if (!source) return "U";

  const parts = source.split(/\s+/).filter(Boolean);
  const firstWord = parts[0];
  const lastWord = parts[parts.length - 1];

  if (parts.length >= 2) {
    return `${firstWord[0]}${lastWord[lastWord.length - 1]}`.toUpperCase();
  }
  return firstWord.length > 1
    ? `${firstWord[0]}${firstWord[firstWord.length - 1]}`.toUpperCase()
    : firstWord[0].toUpperCase();
}

/**
 * Renders the user's uploaded photo when valid, automatically falling back
 * to clean centered initials (never a hardcoded demo portrait).
 */
export function UserAvatar({
  src,
  name,
  email = "",
  alt = "",
  className = "h-8 w-8 text-[12px]",
  style = undefined,
}) {
  const [failedSrc, setFailedSrc] = useState(null);
  const showImage = Boolean(src && src !== failedSrc);
  const initials = getUserInitials(name, email);

  if (showImage) {
    return (
      <img
        src={src}
        alt={alt || name || "User avatar"}
        className={`rounded-full object-cover ${className}`}
        style={style}
        onError={() => setFailedSrc(src)}
      />
    );
  }

  return (
    <span
      role="img"
      aria-label={alt || name || "User avatar"}
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#1f3d73] to-[#2b54a0] font-bold tracking-wide text-white select-none ${className}`}
      style={style}
    >
      {initials}
    </span>
  );
}
