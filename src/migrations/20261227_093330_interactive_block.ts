import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "projects_blocks_interactive" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"demo" varchar,
  	"caption" varchar,
  	"block_name" varchar
  );
  
  CREATE TABLE "_projects_v_blocks_interactive" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"_path" text NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"demo" varchar,
  	"caption" varchar,
  	"_uuid" varchar,
  	"block_name" varchar
  );
  
  ALTER TABLE "projects_blocks_interactive" ADD CONSTRAINT "projects_blocks_interactive_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_projects_v_blocks_interactive" ADD CONSTRAINT "_projects_v_blocks_interactive_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_projects_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "projects_blocks_interactive_order_idx" ON "projects_blocks_interactive" USING btree ("_order");
  CREATE INDEX "projects_blocks_interactive_parent_id_idx" ON "projects_blocks_interactive" USING btree ("_parent_id");
  CREATE INDEX "projects_blocks_interactive_path_idx" ON "projects_blocks_interactive" USING btree ("_path");
  CREATE INDEX "_projects_v_blocks_interactive_order_idx" ON "_projects_v_blocks_interactive" USING btree ("_order");
  CREATE INDEX "_projects_v_blocks_interactive_parent_id_idx" ON "_projects_v_blocks_interactive" USING btree ("_parent_id");
  CREATE INDEX "_projects_v_blocks_interactive_path_idx" ON "_projects_v_blocks_interactive" USING btree ("_path");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "projects_blocks_interactive" CASCADE;
  DROP TABLE "_projects_v_blocks_interactive" CASCADE;`)
}
