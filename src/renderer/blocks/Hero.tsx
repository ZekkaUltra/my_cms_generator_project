import type { HeroProps } from "../types";

/**
 * Builds a CSS `url("…")` value. The quotes keep URLs with spaces or
 * parentheses valid; quotes, backslashes and line breaks are escaped.
 */
function cssUrl(url: string): string {
  const escaped = url.replace(
    /["\\\n\r\f]/g,
    (char) => `\\${char.codePointAt(0)!.toString(16)} `,
  );
  return `url("${escaped}")`;
}

export function Hero({ title, subtitle, imageUrl }: HeroProps) {
  return (
    <section
      className="block-hero"
      style={imageUrl ? { backgroundImage: cssUrl(imageUrl) } : undefined}
    >
      <h1>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
    </section>
  );
}
