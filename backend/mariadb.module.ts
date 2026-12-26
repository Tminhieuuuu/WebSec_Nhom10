import { Global, Module } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import mongoose from 'mongoose';
import { MariaCollection } from './collection.js';
import { MariaDatabase } from './database.js';

export function mariaConnection(database: MariaDatabase) {
  // Isolate this adapter from the normal MongoDB connection and seed scripts.
  const models = new mongoose.Mongoose({ autoIndex: false, autoCreate: false, bufferCommands: false });
  models.setDriver({
    Connection: mongoose.Connection,
    Collection: class extends MariaCollection {
      constructor(name: string) { super(name, database); }
    },
  });
  return models.connection;
}

@Global()
@Module({
  providers: [
    MariaDatabase,
    { provide: getConnectionToken(), inject: [MariaDatabase], useFactory: mariaConnection },
  ],
  exports: [getConnectionToken(), MariaDatabase],
})
export class MariaModule {}
