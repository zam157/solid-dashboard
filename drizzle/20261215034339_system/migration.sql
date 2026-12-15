CREATE TABLE "dashboard_dictionary" (
	"code" text PRIMARY KEY,
	"name" text NOT NULL,
	"enabled" boolean NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dashboard_notice" (
	"id" text PRIMARY KEY,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"category" text,
	"audience" text[] NOT NULL,
	"audience_names" text[] NOT NULL,
	"author" text NOT NULL,
	"author_id" text NOT NULL,
	"time" bigint NOT NULL,
	"withdrawn" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dashboard_option" (
	"id" text PRIMARY KEY,
	"dictionary" text NOT NULL,
	"value" text NOT NULL,
	"label" text NOT NULL,
	"position" integer NOT NULL,
	"enabled" boolean NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dashboard_receipt" (
	"notice_id" text NOT NULL,
	"user_id" text NOT NULL,
	"read_at" bigint NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dashboard_setting_change" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "dashboard_setting_change_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"key" text NOT NULL,
	"enabled" boolean NOT NULL,
	"actor" text NOT NULL,
	"actor_id" text NOT NULL,
	"time" bigint NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "option_value" ON "dashboard_option" ("dictionary","value");--> statement-breakpoint
CREATE UNIQUE INDEX "notice_reader" ON "dashboard_receipt" ("notice_id","user_id");--> statement-breakpoint
CREATE INDEX "setting_latest" ON "dashboard_setting_change" ("key","id");--> statement-breakpoint
ALTER TABLE "dashboard_option" ADD CONSTRAINT "dashboard_option_dictionary_dashboard_dictionary_code_fkey" FOREIGN KEY ("dictionary") REFERENCES "dashboard_dictionary"("code");--> statement-breakpoint
ALTER TABLE "dashboard_receipt" ADD CONSTRAINT "dashboard_receipt_notice_id_dashboard_notice_id_fkey" FOREIGN KEY ("notice_id") REFERENCES "dashboard_notice"("id");--> statement-breakpoint
ALTER TABLE "dashboard_receipt" ADD CONSTRAINT "dashboard_receipt_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;
--> statement-breakpoint
INSERT INTO dashboard_dictionary (code, name, enabled) VALUES ('notice_type','公告分类',true);
--> statement-breakpoint
INSERT INTO dashboard_option (id,dictionary,value,label,position,enabled) VALUES
  ('notice_info','notice_type','info','通知',10,true),
  ('notice_update','notice_type','update','更新',20,true);
