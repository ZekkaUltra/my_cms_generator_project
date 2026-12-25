/**
 * Image URLs end up inside CSS (`background-image: url(...)`), so only allow
 * https:// or site-relative /paths, without spaces, quotes, parentheses or
 * backslashes that could break out of the CSS value.
 *
 * Used by the validation rules (blockSchemas.ts) and, as a second safety net,
 * by the components that render the URL (e.g. while previewing unsaved input).
 */
export const SAFE_IMAGE_URL = /^(https:\/\/|\/)[^\s"'()\\]+$/;

export function isSafeImageUrl(url: string | undefined): url is string {
  return !!url && url.length <= 2000 && SAFE_IMAGE_URL.test(url);
}
