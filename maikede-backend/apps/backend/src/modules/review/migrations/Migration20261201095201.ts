import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261201095201 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "product_question" ("id" text not null, "asker_id" text null, "question" text not null, "answer" text null, "answered_at" timestamptz null, "status" text check ("status" in ('pending', 'published', 'hidden')) not null default 'pending', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "product_question_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_product_question_deleted_at" ON "product_question" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "review" ("id" text not null, "rating" integer not null, "title" text not null, "content" text not null, "images" text[] not null, "flagged" boolean not null default false, "flag_reason" text null, "status" text check ("status" in ('pending', 'published', 'flagged')) not null default 'pending', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "review_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_review_deleted_at" ON "review" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "product_question" cascade;`);

    this.addSql(`drop table if exists "review" cascade;`);
  }

}
