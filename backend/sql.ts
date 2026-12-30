import { Types } from 'mongoose';

export type Row = Record<string, unknown>;
export type Value = string | number | Date | Buffer | null;
export interface Options {
  projection?: Record<string, number>;
  sort?: Record<string, number>;
  limit?: number;
  skip?: number;
  upsert?: boolean;
  returnDocument?: 'before' | 'after';
}

// Only the fields used by the existing domain models may become SQL identifiers.
// _mongoBson is kept for compatibility with the initial import, never used for reads.
export const tables = {
  users: 'name email passwordHash role departmentId status createdAt updatedAt',
  departments: 'code name managerId status createdAt updatedAt',
  folders: 'name ownerId departmentId parentId createdAt updatedAt',
  documents: 'title description ownerId departmentId folderId classification status file createdAt updatedAt',
  documentshares: 'documentId sharedWithUserId permission expiresAt sharedBy createdAt updatedAt',
  refreshsessions: 'userId tokenHash sessionId userAgent ipAddress expiresAt createdAt updatedAt',
  auditlogs: 'action actorId resourceType resourceId details ipAddress createdAt',
  securityevents: 'type severity userId ipAddress userAgent method endpoint reason resourceType resourceId status createdAt',
};
const ids = new Set('_id departmentId managerId ownerId parentId folderId documentId sharedWithUserId sharedBy userId actorId'.split(' '));
const json = new Set(['file', 'details']);

export function scalar(value: unknown): Value {
  if (value == null) return null;
  if (value instanceof Types.ObjectId) return value.toHexString();
  if (value instanceof Date || typeof value === 'string' || typeof value === 'number') return value;
  throw new Error('Unsupported MariaDB parameter');
}

export function encode(field: string, value: unknown): Value {
  return json.has(field) && value != null ? JSON.stringify(value) : scalar(value);
}

export function decode(row: Row): Row {
  for (const [field, value] of Object.entries(row)) {
    if (typeof value !== 'string') continue;
    if (json.has(field)) row[field] = JSON.parse(value);
    if (ids.has(field)) row[field] = new Types.ObjectId(value);
  }
  return row;
}

export function columns(table: string) {
  if (!Object.hasOwn(tables, table)) throw new Error('Unknown MariaDB table');
  return ['_id', ...tables[table as keyof typeof tables].split(' ')];
}

export function project(fields: string[], projection: Options['projection'] = {}) {
  const include = Object.values(projection).some(Boolean);
  return fields.filter(key => include ? (key === '_id' ? projection[key] !== 0 : Boolean(projection[key])) : projection[key] !== 0);
}

export class SqlFilter {
  readonly args: Value[] = [];
  private readonly fields: string[];
  constructor(table: string) {
    this.fields = columns(table);
  }
  field(key: string) {
    if (!this.fields.includes(key)) throw new Error('Unknown MariaDB field');
    return '\x60' + key + '\x60';
  }
  private bind(value: unknown) {
    this.args.push(scalar(value));
    return '?';
  }
  where(filter: Row): string {
    const tests = Object.entries(filter).map(([key, value]) => {
      if (key === '$and' || key === '$or') {
        if (!Array.isArray(value)) throw new Error('Invalid predicate');
        if (!value.length) return key === '$and' ? '1' : '0';
        return '(' + value.map(child => this.where(child)).join(key === '$and' ? ' AND ' : ' OR ') + ')';
      }
      const field = this.field(key);
      if (value === null) return field + ' IS NULL';
      if (typeof value !== 'object' || value instanceof Date || value instanceof Types.ObjectId) {
        return field + ' = ' + this.bind(value);
      }
      const ops = value as Row;
      // All current search endpoints escape user input for a literal case-insensitive substring.
      if (typeof ops.$regex === 'string' && ops.$options === 'i' && Object.keys(ops).length === 2) {
        const text = ops.$regex.replace(/\\(.)/gs, '$1');
        return 'LOCATE(LOWER(' + this.bind(text) + '), LOWER(' + field + ')) > 0';
      }
      if (!Object.keys(ops).length) throw new Error('Empty field predicate');
      return '(' + Object.entries(ops).map(([op, operand]) => {
        switch (op) {
          case '$in': {
            if (!Array.isArray(operand)) throw new Error('Invalid IN values');
            if (!operand.length) return '0';
            return field + ' IN (' + operand.map(v => this.bind(v)).join(',') + ')';
          }
          case '$ne': return 'NOT (' + field + ' <=> ' + this.bind(operand) + ')';
          case '$gt': return field + ' > ' + this.bind(operand);
          case '$gte': return field + ' >= ' + this.bind(operand);
          case '$lte': return field + ' <= ' + this.bind(operand);
          default: throw new Error('Unsupported MariaDB predicate');
        }
      }).join(' AND ') + ')';
    });
    return tests.length ? '(' + tests.join(' AND ') + ')' : '1';
  }
  order({ sort = {}, skip = 0, limit = 0 }: Options) {
    const clauses = Object.entries(sort).map(([key, dir]) => this.field(key) + (dir === -1 ? ' DESC' : ' ASC'));
    if (!Number.isSafeInteger(limit) || limit < 0 || !Number.isSafeInteger(skip) || skip < 0 || (skip && !limit)) {
      throw new Error('Invalid pagination');
    }
    if (clauses.length && !Object.hasOwn(sort, '_id')) clauses.push('_id ASC');
    return (clauses.length ? ' ORDER BY ' + clauses.join(',') : '') + (limit ? ' LIMIT ' + limit + ' OFFSET ' + skip : '');
  }
}
