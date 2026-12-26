import { AsyncLocalStorage } from 'node:async_hooks';
import { ConflictException, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createPool, type Pool, type PoolConnection, type RowDataPacket, type ResultSetHeader } from 'mysql2/promise';
import { columns, tables, type Row, type Value } from './sql.js';

@Injectable()
export class MariaDatabase implements OnModuleInit, OnModuleDestroy {
  private readonly pool: Pool;
  private readonly current = new AsyncLocalStorage<PoolConnection>();

  constructor(config: ConfigService) {
    this.pool = createPool({
      host: '127.0.0.1',
      port: config.getOrThrow<number>('DB_PORT'),
      database: config.getOrThrow<string>('DB_NAME'),
      user: config.getOrThrow<string>('DB_USER'),
      password: config.getOrThrow<string>('DB_PASSWORD'),
      timezone: 'Z', charset: 'UTF8MB4_BIN', connectionLimit: 8, connectTimeout: 5000,
    });
  }

  async onModuleInit() {
    for (const table of Object.keys(tables)) {
      await this.read('SELECT ' + columns(table).join(',') + ',_mongoBson FROM ' + table + ' LIMIT 0');
    }
    Logger.log('Connected to local MariaDB. SecureDocs tables are available.', 'MariaDatabase');
  }

  async onModuleDestroy() { await this.pool.end(); }

  async transaction<T>(work: () => Promise<T>): Promise<T> {
    if (this.current.getStore()) return work();
    const conn = await this.pool.getConnection();
    try {
      await conn.beginTransaction();
      const result = await this.current.run(conn, work);
      await conn.commit();
      return result;
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }
  }

  private async execute<T extends RowDataPacket[] | ResultSetHeader>(sql: string, args: Value[]) {
    try {
      const [result] = await (this.current.getStore() ?? this.pool).execute<T>(sql, args);
      return result;
    } catch (error) {
      // Do not propagate the SQL, original duplicate value, or session hashes to logs.
      const { errno, code } = error as { errno?: number; code?: string };
      if (errno === 1062) throw Object.assign(new Error('Duplicate record'), { code: 11000 });
      if (errno === 1451 || errno === 1452) throw new ConflictException('The referenced record is unavailable or still in use');
      throw new Error('MariaDB query failed (' + (code ?? 'unknown') + ')');
    }
  }

  async read(sql: string, args: Value[] = []): Promise<Row[]> {
    return this.execute<RowDataPacket[]>(sql, args);
  }

  write(sql: string, args: Value[] = []) {
    return this.execute<ResultSetHeader>(sql, args);
  }
}
