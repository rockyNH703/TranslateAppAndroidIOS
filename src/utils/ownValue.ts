/**
 * `record[key]` for the record's own keys only. Keys from the network ("constructor", "__proto__", "toString") would
 * otherwise return inherited functions or objects from a plain-object lookup table.
 */
export function ownValue<V>(record: Readonly<Record<string, V>>, key: string): V | undefined {
  return Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined;
}
