import type { HeroProps } from "../types";

export function Hero({ title, subtitle, imageUrl }: HeroProps) {
  return (
    <section
      className="block-hero"
      style={imageUrl ? { backgroundImage: `url(${imageUrl})` } : undefined}
    >
      <h1>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
    </section>
  );
}
