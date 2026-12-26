import { mongo } from 'mongoose';
import { ConflictException } from '@nestjs/common';
import type { MariaDatabase } from './database.js';
import { columns, decode, encode, project, SqlFilter, type Options, type Row } from './sql.js';

type Update = { $set?: Row; $setOnInsert?: Row };

// A Mongoose driver for the operations used by SecureDocs. Mongoose still applies
// schema casts, defaults, validators, timestamps, population and JSON transforms.
export class MariaCollection {
  readonly collectionName: string;
  private readonly fields: string[];
  constructor(readonly name: string, private readonly db: MariaDatabase) {
    this.collectionName = name;
    this.fields = columns(name);
  }

  private async rows(filter: Row, options: Options, lock = false) {
    const sql = new SqlFilter(this.name);
    const fields = project(this.fields, options.projection);
    const query = 'SELECT ' + fields.map(k => sql.field(k)).join(',') + ' FROM ' + this.name +
      ' WHERE ' + sql.where(filter) + sql.order(options) + (lock ? ' FOR UPDATE' : '');
    return (await this.db.read(query, sql.args)).map(decode);
  }

  find(filter: Row, options: Options = {}) {
    return { toArray: () => this.rows(filter, options) };
  }

  async findOne(filter: Row, options: Options = {}) {
    return (await this.rows(filter, { ...options, limit: 1 }))[0] ?? null;
  }

  async countDocuments(filter: Row) {
    const sql = new SqlFilter(this.name);
    const [row] = await this.db.read('SELECT COUNT(*) AS total FROM ' + this.name + ' WHERE ' + sql.where(filter), sql.args);
    return Number(row.total);
  }

  async distinct(key: string, filter: Row) {
    const sql = new SqlFilter(this.name);
    const query = 'SELECT DISTINCT ' + sql.field(key) + ' FROM ' + this.name + ' WHERE ' + sql.where(filter);
    return (await this.db.read(query, sql.args)).map(row => decode(row)[key]);
  }

  private async checkRootName(row: Row) {
    // In MariaDB UNIQUE(ownerId,parentId,name) permits multiple NULL parents.
    if (this.name !== 'folders' || row.parentId != null) return;
    const existing = await this.rows({ ownerId: row.ownerId, parentId: null, name: row.name }, { limit: 1 }, true);
    if (existing.length && String(existing[0]._id) !== String(row._id)) {
      throw new ConflictException('A folder with this name already exists here');
    }
  }

  async insertOne(row: Row) {
    const sql = new SqlFilter(this.name);
    const keys = Object.keys(row).filter(key => row[key] !== undefined);
    const names = keys.map(key => sql.field(key)).concat('_mongoBson');
    const args = keys.map(key => encode(key, row[key]));
    args.push(Buffer.from(mongo.BSON.serialize(row, { ignoreUndefined: true })));
    const insert = async () => {
      await this.checkRootName(row);
      await this.db.write('INSERT INTO ' + this.name + ' (' + names.join(',') + ') VALUES (' + names.map(() => '?').join(',') + ')', args);
      return { acknowledged: true, insertedId: row._id };
    };
    if (this.name === 'refreshsessions') {
      await this.db.write('DELETE FROM refreshsessions WHERE expiresAt <= UTC_TIMESTAMP(3) LIMIT 100');
    }
    return this.name === 'folders' ? this.db.transaction(insert) : insert();
  }

  private async update(row: Row, changes: Row) {
    const sql = new SqlFilter(this.name);
    const keys = Object.keys(changes).filter(key => changes[key] !== undefined);
    if (keys.includes('_id')) throw new Error('Cannot update a primary key');
    const updated = { ...row, ...changes };
    await this.checkRootName(updated);
    const setters = keys.map(key => sql.field(key) + '=?').concat('_mongoBson=?');
    const args = keys.map(key => encode(key, changes[key]));
    args.push(Buffer.from(mongo.BSON.serialize(updated, { ignoreUndefined: true })), String(row._id));
    await this.db.write('UPDATE ' + this.name + ' SET ' + setters.join(',') + ' WHERE _id=?', args);
    return updated;
  }

  async findOneAndUpdate(filter: Row, update: Update, options: Options = {}) {
    if (!update.$set || Object.keys(update).some(k => k !== '$set' && k !== '$setOnInsert')) {
      throw new Error('Unsupported MariaDB update');
    }
    const changes = update.$set;
    return this.db.transaction(async () => {
      const [before] = await this.rows(filter, { limit: 1 }, true);
      let after;
      if (before) {
        after = await this.update(before, changes);
      } else return null;
      const result = options.returnDocument === 'after' ? after : before;
      if (!result) return null;
      return Object.fromEntries(project(this.fields, options.projection).map(key => [key, result[key]]));
    });
  }

  async updateOne(filter: Row, update: Update) {
    const result = await this.findOneAndUpdate(filter, update, { returnDocument: 'after' });
    return { acknowledged: true, matchedCount: Number(Boolean(result)), modifiedCount: Number(Boolean(result)) };
  }

  async deleteOne(filter: Row) {
    if (this.name === 'refreshsessions' && Object.keys(filter).length === 1 && typeof filter.tokenHash === 'string') {
      const result = await this.db.write('DELETE FROM refreshsessions WHERE tokenHash = ? LIMIT 1', [filter.tokenHash]);
      return { acknowledged: true, deletedCount: result.affectedRows };
    }
    if (this.name !== 'folders' || Object.keys(filter).length !== 1 || !filter._id) {
      throw new Error('Invalid delete request');
    }
    return this.db.transaction(async () => {
      const [row] = await this.rows(filter, { limit: 1 }, true);
      if (!row) return { acknowledged: true, deletedCount: 0 };
      const docs = new MariaCollection('documents', this.db);
      for (const doc of await docs.rows({ folderId: row._id, status: 'DELETED' }, {}, true)) {
        await docs.update(doc, { folderId: null });
      }
      const result = await this.db.write('DELETE FROM folders WHERE _id=?', [String(row._id)]);
      return { acknowledged: true, deletedCount: result.affectedRows };
    });
  }
}
