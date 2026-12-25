const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * True if `value` looks like a database id. Check ids that come from a URL
 * before querying: PostgreSQL raises an error on a malformed UUID.
 */
export function isUuid(value: string): boolean {
  return UUID.test(value);
}
