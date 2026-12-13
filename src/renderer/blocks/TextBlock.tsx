import type { TextProps } from "../types";

export function TextBlock({ content }: TextProps) {
  // Plain text for now. If you later store rich text (HTML/Markdown),
  // sanitize it before rendering to avoid XSS.
  return (
    <section className="block-text">
      {content.split("\n\n").map((paragraph, i) => (
        <p key={i}>{paragraph}</p>
      ))}
    </section>
  );
}
