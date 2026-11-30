import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261130173257 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "inquiry" ("id" text not null, "access_key_hash" text not null, "status" text check ("status" in ('submitted', 'quoted')) not null default 'submitted', "product_id" text not null, "product_title" text not null, "customer_name" text not null, "email" text not null, "quantity" integer not null, "requirements" text not null, "quote_amount" integer null, "quote_currency" text null, "quote_note" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "inquiry_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_inquiry_deleted_at" ON "inquiry" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "inquiry" cascade;`);
  }

}
