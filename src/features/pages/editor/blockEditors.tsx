import { useId, type ComponentType } from "react";
import type { BlockPropsMap, BlockType, HeroProps, TextProps } from "@/renderer/types";

/** Every block editor gets the block's props and a callback to replace them. */
export interface BlockEditorProps<P> {
  props: P;
  onChange: (props: P) => void;
}

/** Empty inputs are stored as "no value" rather than "". */
const orUndefined = (value: string) => (value === "" ? undefined : value);

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: (id: string) => React.ReactNode;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children(id)}
      {hint && <small className="muted">{hint}</small>}
    </div>
  );
}

function HeroEditor({ props, onChange }: BlockEditorProps<HeroProps>) {
  return (
    <>
      <Field label="Title">
        {(id) => (
          <input
            id={id}
            value={props.title}
            maxLength={200}
            onChange={(e) => onChange({ ...props, title: e.target.value })}
          />
        )}
      </Field>
      <Field label="Subtitle" hint="Optional">
        {(id) => (
          <input
            id={id}
            value={props.subtitle ?? ""}
            maxLength={500}
            onChange={(e) => onChange({ ...props, subtitle: orUndefined(e.target.value) })}
          />
        )}
      </Field>
      <Field label="Background image URL" hint="Optional. Starts with https:// or /">
        {(id) => (
          <input
            id={id}
            type="url"
            value={props.imageUrl ?? ""}
            maxLength={2000}
            placeholder="https://…"
            onChange={(e) => onChange({ ...props, imageUrl: orUndefined(e.target.value) })}
          />
        )}
      </Field>
    </>
  );
}

function TextEditor({ props, onChange }: BlockEditorProps<TextProps>) {
  return (
    <Field label="Text" hint="Leave an empty line between paragraphs.">
      {(id) => (
        <textarea
          id={id}
          rows={6}
          value={props.content}
          maxLength={20_000}
          onChange={(e) => onChange({ ...props, content: e.target.value })}
        />
      )}
    </Field>
  );
}

/**
 * Maps each block type to its edit form. Like `blockRegistry`, the type forces
 * you to add an editor whenever you add a block type.
 */
export const blockEditors: {
  [K in BlockType]: ComponentType<BlockEditorProps<BlockPropsMap[K]>>;
} = {
  hero: HeroEditor,
  text: TextEditor,
};
