import { isSafeImageUrl } from "../safeUrl";
import type { HeroProps } from "../types";

export function Hero({ title, subtitle, imageUrl }: HeroProps) {
  return (
    <section
      className="block-hero"
      // Checked again here (not only on save) because the editor preview
      // renders unsaved input; quoted so it can't break out of the CSS value.
      style={
        isSafeImageUrl(imageUrl)
          ? { backgroundImage: `url(${JSON.stringify(imageUrl)})` }
          : undefined
      }
    >
      <h1>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
    </section>
  );
}
