import { sqliteTable, integer, text } from "drizzle-orm/sqlite-core";
export const tables = sqliteTable("poker_tables", {
  id: integer("id").primaryKey(),
  version: integer("version").notNull(),
  state: text("state").notNull()
});
