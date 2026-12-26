import { Types } from 'mongoose';

export type Row = Record<string, unknown>;
export type Value = string | number | Date | Buffer | null;
// Only the fields used by the existing domain models may become SQL identifiers.
// _mongoBson is kept for compatibility with the initial import, never used for reads.
export const tables = {
  users: 'name email passwordHash role departmentId status createdAt updatedAt',
  refreshsessions: 'userId tokenHash sessionId userAgent ipAddress expiresAt createdAt updatedAt',
  securityevents: 'type severity userId ipAddress userAgent method endpoint reason resourceType resourceId status createdAt',
};

const ids = new Set(['_id', 'departmentId', 'userId']);

export function scalar(value: unknown): Value {
  if (value == null) return null;
  if (value instanceof Types.ObjectId) return value.toHexString();
  if (value instanceof Date || typeof value === 'string' || typeof value === 'number') return value;
  throw new Error('Unsupported MariaDB parameter');
}

export function decode(row: Row): Row {
  for (const [field, value] of Object.entries(row)) {
    if (typeof value !== 'string') continue;
    if (ids.has(field)) row[field] = new Types.ObjectId(value);
  }
  return row;
}

export function columns(table: string) {
  if (!Object.hasOwn(tables, table)) throw new Error('Unknown MariaDB table');
  return ['_id', ...tables[table as keyof typeof tables].split(' ')];
}

export function field(table: string, key: string) {
  if (!columns(table).includes(key)) throw new Error('Unknown MariaDB field');
  return '\x60' + key + '\x60';
}
