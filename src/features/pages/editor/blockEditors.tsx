import { useId, type ComponentType } from "react";
import { Link } from "react-router";
import { useContentTypes } from "@/features/content-types/hooks";
import { useSiteParam } from "@/features/sites/hooks";
import { ENTRIES_BLOCK_MAX } from "@/renderer/blockSchemas";
import type {
  BlockPropsMap,
  BlockType,
  EntriesProps,
  HeroProps,
  TextProps,
} from "@/renderer/types";
import { adminPath } from "@/shared/lib/paths";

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

function EntriesEditor({ props, onChange }: BlockEditorProps<EntriesProps>) {
  const site = useSiteParam();
  const { data: types, isPending, isError } = useContentTypes(site);
  // A content type deleted after the block was added is still shown, so the
  // user sees what the block points to.
  const missing = !!types && props.contentType !== "" && !types.some((t) => t.key === props.contentType);

  return (
    <>
      <Field
        label="Content type"
        hint={missing ? "This content type no longer exists. Choose another one." : undefined}
      >
        {(id) => (
          <select
            id={id}
            value={props.contentType}
            disabled={isPending}
            onChange={(e) => onChange({ ...props, contentType: e.target.value })}
          >
            <option value="">{isPending ? "Loading…" : "Choose…"}</option>
            {missing && <option value={props.contentType}>{props.contentType} (deleted)</option>}
            {types?.map((type) => (
              <option key={type.id} value={type.key}>
                {type.name}
              </option>
            ))}
          </select>
        )}
      </Field>
      {isError && <small className="form-error">Could not load the content types.</small>}
      {types?.length === 0 && (
        <small className="muted">
          This site has no content type yet.{" "}
          <Link to={adminPath(site, "/content-types")}>Create one</Link>, then add entries to it.
        </small>
      )}
      <Field label="Number of entries" hint={`The newest first, ${ENTRIES_BLOCK_MAX} at most. Only published entries are shown.`}>
        {(id) => (
          <input
            id={id}
            type="number"
            min={1}
            max={ENTRIES_BLOCK_MAX}
            step={1}
            value={Number.isFinite(props.limit) ? props.limit : ""}
            onChange={(e) => onChange({ ...props, limit: e.target.valueAsNumber })}
          />
        )}
      </Field>
      <Field label="Heading" hint="Optional. Shown above the list.">
        {(id) => (
          <input
            id={id}
            value={props.heading ?? ""}
            maxLength={200}
            onChange={(e) => onChange({ ...props, heading: orUndefined(e.target.value) })}
          />
        )}
      </Field>
    </>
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
  entries: EntriesEditor,
};
