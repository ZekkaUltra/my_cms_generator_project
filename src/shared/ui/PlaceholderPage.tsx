interface PlaceholderPageProps {
  title: string;
  description: string;
}

/** Temporary screen for features that are planned but not built yet. */
export function PlaceholderPage({ title, description }: PlaceholderPageProps) {
  return (
    <div>
      <h1>{title}</h1>
      <p className="muted">{description}</p>
      <p className="muted">Not built yet.</p>
    </div>
  );
}
