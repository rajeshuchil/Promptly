CREATE EXTENSION IF NOT EXISTS vector;
--> statement-breakpoint
CREATE TABLE "design_system_embeddings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entry_id" text NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"content" text NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"content_hash" text NOT NULL,
	"embedding" vector(768) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "design_system_embeddings_entry_id_unique" UNIQUE("entry_id")
);
--> statement-breakpoint
CREATE INDEX "design_system_embeddings_category_idx" ON "design_system_embeddings" USING btree ("category");--> statement-breakpoint
CREATE INDEX "design_system_embeddings_embedding_idx" ON "design_system_embeddings" USING hnsw ("embedding" vector_cosine_ops);