import { sqliteTable, integer, text, primaryKey } from "drizzle-orm/sqlite-core";
export const tables = sqliteTable("poker_tables", {
  id: integer("id").primaryKey(),
  version: integer("version").notNull(),
  state: text("state").notNull()
});

export const tableEvents = sqliteTable("poker_events", {
  room: integer("room").notNull(),
  sequence: integer("sequence").notNull(),
  event: text("event").notNull()
}, table => [primaryKey({ columns: [table.room, table.sequence] })]);
