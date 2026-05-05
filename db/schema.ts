import { pgTable, text, jsonb, timestamp } from "drizzle-orm/pg-core";

export const collections = pgTable("collections", {
  key: text().primaryKey(),
  data: jsonb().notNull(),
  updatedAt: timestamp("updated_at").defaultNow(),
});
