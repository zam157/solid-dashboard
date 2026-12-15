CREATE TABLE "dashboard_file" (
	"id" text PRIMARY KEY,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"mime" text NOT NULL,
	"size" integer NOT NULL,
	"time" bigint NOT NULL,
	"avatar" boolean NOT NULL,
	"content" bytea NOT NULL,
	"preview" bytea
);
--> statement-breakpoint
CREATE INDEX "file_owner_time" ON "dashboard_file" ("user_id","time");--> statement-breakpoint
CREATE UNIQUE INDEX "one_avatar_per_user" ON "dashboard_file" ("user_id") WHERE "avatar";--> statement-breakpoint
ALTER TABLE "dashboard_file" ADD CONSTRAINT "dashboard_file_user_id_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE;