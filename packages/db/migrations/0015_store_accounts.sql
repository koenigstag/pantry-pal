CREATE TABLE "store_accounts" (
	"user_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"status" text NOT NULL,
	"label" text NOT NULL,
	"secret" text NOT NULL,
	"expires_at" timestamp with time zone,
	"linked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_accounts_pk" PRIMARY KEY("user_id","provider"),
	CONSTRAINT "store_accounts_status_check" CHECK (status in ('pending', 'linked')),
	CONSTRAINT "store_accounts_pending_expires" CHECK ((status = 'pending') = (expires_at is not null))
);
--> statement-breakpoint
ALTER TABLE "store_orders" DROP CONSTRAINT "store_orders_status_check";--> statement-breakpoint
ALTER TABLE "store_accounts" ADD CONSTRAINT "store_accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_orders" ADD CONSTRAINT "store_orders_status_check" CHECK (status in ('sending', 'placed', 'failed', 'in-cart'));