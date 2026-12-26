import { mongo } from 'mongoose';
import type { MariaDatabase } from './database.js';
import { columns, decode, field, scalar, type Row } from './sql.js';

// Limit the SecureDocs Mongoose adapter to the queries used by the five routes.
export class MariaCollection {
  readonly collectionName: string;

  constructor(readonly name: string, private readonly db: MariaDatabase) {
    columns(name);
    this.collectionName = name;
  }

  async findOne(filter: Row) {
    if (this.name === 'users' && Object.keys(filter).length === 1 && typeof filter.email === 'string') {
      const [user] = await this.db.read(
        'SELECT ' + columns('users').join(',') + ' FROM users WHERE email = ? LIMIT 1',
        [filter.email],
      );
      return user ? decode(user) : null;
    }
    if (this.name === 'users' && Object.keys(filter).length === 2 && filter._id && filter.status === 'ACTIVE') {
      const [user] = await this.db.read(
        'SELECT _id, name, email, role, departmentId, status FROM users WHERE _id = ? AND status = ? LIMIT 1',
        [scalar(filter._id), filter.status],
      );
      return user ? decode(user) : null;
    }
    throw new Error('Unsupported user lookup');
  }

  async deleteOne(filter: Row) {
    if (this.name !== 'refreshsessions' || Object.keys(filter).length !== 1 || typeof filter.tokenHash !== 'string') {
      throw new Error('Expected a refresh session hash');
    }
    const result = await this.db.write('DELETE FROM refreshsessions WHERE tokenHash = ? LIMIT 1', [filter.tokenHash]);
    return { acknowledged: true, deletedCount: result.affectedRows };
  }

  async insertOne(row: Row) {
    const keys = Object.keys(row).filter(key => row[key] !== undefined);
    const names = keys.map(key => field(this.name, key)).concat('_mongoBson');
    const args = keys.map(key => scalar(row[key]));
    args.push(Buffer.from(mongo.BSON.serialize(row, { ignoreUndefined: true })));
    if (this.name === 'refreshsessions') {
      await this.db.write('DELETE FROM refreshsessions WHERE expiresAt <= UTC_TIMESTAMP(3) LIMIT 100');
    }
    const placeholders = names.map(() => '?').join(',');
    await this.db.write('INSERT INTO ' + this.name + ' (' + names.join(',') + ') VALUES (' + placeholders + ')', args);
    return { acknowledged: true, insertedId: row._id };
  }
}
