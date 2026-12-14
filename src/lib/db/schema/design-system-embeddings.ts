import { pgTable, text, timestamp, uuid, jsonb, vector, index } from "drizzle-orm/pg-core";

/**
 * Vector index of design-system catalog entries, used by the Python
 * retrieval service (/retrieval-service). Drizzle owns this schema; the
 * Python service only reads/writes rows and never runs DDL.
 *
 * `embedding` is fixed at 768 dims (gemini-embedding-2, output_dimensionality=768)
 * and must match EMBEDDING_DIMENSIONS in the retrieval service.
 */
export const designSystemEmbeddings = pgTable(
  "design_system_embeddings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    entryId: text("entry_id").notNull().unique(), // e.g. "section:Hero"
    name: text("name").notNull(),
    category: text("category").notNull(), // "section" | "component" | "layout" | "pattern"
    content: text("content").notNull(), // text compiled for the LLM
    metadata: jsonb("metadata").notNull().default({}),
    contentHash: text("content_hash").notNull(), // sha256(content + metadata)
    embedding: vector("embedding", { dimensions: 768 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("design_system_embeddings_category_idx").on(table.category),
    index("design_system_embeddings_embedding_idx").using(
      "hnsw",
      table.embedding.op("vector_cosine_ops"),
    ),
  ],
);

export type DesignSystemEmbedding = typeof designSystemEmbeddings.$inferSelect;
export type NewDesignSystemEmbedding = typeof designSystemEmbeddings.$inferInsert;
