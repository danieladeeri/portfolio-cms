import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_finance_entries_kind" AS ENUM('income', 'expense');
  CREATE TABLE "finance_entries" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"kind" "enum_finance_entries_kind" NOT NULL,
  	"source" varchar,
  	"amount" numeric,
  	"tag" varchar,
  	"date" varchar,
  	"year" numeric NOT NULL,
  	"month" numeric NOT NULL,
  	"subscription_id" integer,
  	"notion_id" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "finance_subscriptions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"amount" numeric NOT NULL,
  	"day" numeric DEFAULT 1 NOT NULL,
  	"active" boolean DEFAULT true,
  	"added_through" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "finance_entries_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "finance_subscriptions_id" integer;
  ALTER TABLE "finance_entries" ADD CONSTRAINT "finance_entries_subscription_id_finance_subscriptions_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "public"."finance_subscriptions"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "finance_entries_year_idx" ON "finance_entries" USING btree ("year");
  CREATE INDEX "finance_entries_subscription_idx" ON "finance_entries" USING btree ("subscription_id");
  CREATE UNIQUE INDEX "finance_entries_notion_id_idx" ON "finance_entries" USING btree ("notion_id");
  CREATE INDEX "finance_entries_updated_at_idx" ON "finance_entries" USING btree ("updated_at");
  CREATE INDEX "finance_entries_created_at_idx" ON "finance_entries" USING btree ("created_at");
  CREATE UNIQUE INDEX "subscription_year_month_idx" ON "finance_entries" USING btree ("subscription_id","year","month");
  CREATE INDEX "finance_subscriptions_updated_at_idx" ON "finance_subscriptions" USING btree ("updated_at");
  CREATE INDEX "finance_subscriptions_created_at_idx" ON "finance_subscriptions" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_finance_entries_fk" FOREIGN KEY ("finance_entries_id") REFERENCES "public"."finance_entries"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_finance_subscriptions_fk" FOREIGN KEY ("finance_subscriptions_id") REFERENCES "public"."finance_subscriptions"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_finance_entries_id_idx" ON "payload_locked_documents_rels" USING btree ("finance_entries_id");
  CREATE INDEX "payload_locked_documents_rels_finance_subscriptions_id_idx" ON "payload_locked_documents_rels" USING btree ("finance_subscriptions_id");`)

  // Supabase can serve the tables in this schema through its own public API, which
  // doesn't know the CMS's access rules. With row security on and no policies, that
  // API returns nothing. This covers every table, sign-ins included. The CMS connects
  // as the tables' owner, so it is not affected. New tables need the same line.
  await db.execute(sql`
   DO $$
   DECLARE t record;
   BEGIN
     FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tableowner = current_user LOOP
       EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t.tablename);
     END LOOP;
   END $$;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "finance_entries" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "finance_subscriptions" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "finance_entries" CASCADE;
  DROP TABLE "finance_subscriptions" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_finance_entries_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_finance_subscriptions_fk";
  
  DROP INDEX "payload_locked_documents_rels_finance_entries_id_idx";
  DROP INDEX "payload_locked_documents_rels_finance_subscriptions_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "finance_entries_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "finance_subscriptions_id";
  DROP TYPE "public"."enum_finance_entries_kind";`)
}
