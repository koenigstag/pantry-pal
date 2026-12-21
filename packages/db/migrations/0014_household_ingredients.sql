ALTER TABLE "items" DROP CONSTRAINT "items_ingredient_id_ingredients_id_fk";
--> statement-breakpoint
ALTER TABLE "household_staples" DROP CONSTRAINT "household_staples_ingredient_id_ingredients_id_fk";
--> statement-breakpoint
ALTER TABLE "ingredients" ADD COLUMN "household_id" uuid;--> statement-breakpoint
ALTER TABLE "ingredients" ADD CONSTRAINT "ingredients_household_id_households_id_fk" FOREIGN KEY ("household_id") REFERENCES "public"."households"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "household_staples" ADD CONSTRAINT "household_staples_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ingredients_household_idx" ON "ingredients" USING btree ("household_id") WHERE household_id is not null;