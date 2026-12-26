import {sqliteTable,integer,text} from 'drizzle-orm/sqlite-core';
export const arena=sqliteTable('arena',{id:integer('id').primaryKey(),rev:integer('rev').notNull(),data:text('data').notNull()});
export const inventory=sqliteTable('inventory',{owner:text('owner').primaryKey()});
export const manager=sqliteTable('manager',{id:integer('id').primaryKey(),tag:text('tag').notNull()});
export const players=sqliteTable('game_accounts',{
 name:text('name').primaryKey(), player:text('player').notNull().unique(),
 salt:text('salt').notNull(), verifier:text('verifier').notNull(),
 ticket:text('ticket').notNull().unique(), expires:integer('expires').notNull(), progress:text('progress')
});
export const attempts=sqliteTable('game_attempts',{bucket:text('bucket').primaryKey(),hits:integer('hits').notNull(),until:integer('until').notNull()});
