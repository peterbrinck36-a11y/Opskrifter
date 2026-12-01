CREATE TABLE `ingredients` (
	`id` text PRIMARY KEY NOT NULL,
	`recipe_id` text NOT NULL,
	`position` integer NOT NULL,
	`group_name` text,
	`amount_numeric` real,
	`amount_max` real,
	`unit` text,
	`item` text NOT NULL,
	`prep_note` text,
	`raw_text` text,
	`optional` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `ingredients_recipe_idx` ON `ingredients` (`recipe_id`);--> statement-breakpoint
CREATE TABLE `recipe_variants` (
	`id` text PRIMARY KEY NOT NULL,
	`parent_recipe_id` text NOT NULL,
	`recipe_id` text NOT NULL,
	`label` text NOT NULL,
	`ai_prompt` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`parent_recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `recipe_variants_parent_idx` ON `recipe_variants` (`parent_recipe_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `recipe_variants_recipe_unique` ON `recipe_variants` (`recipe_id`);--> statement-breakpoint
CREATE TABLE `recipes` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`source_type` text DEFAULT 'manual' NOT NULL,
	`source_url` text,
	`source_name` text,
	`video_url` text,
	`image_path` text,
	`image_thumb_path` text,
	`servings` real DEFAULT 2 NOT NULL,
	`serving_label` text DEFAULT 'servings' NOT NULL,
	`prep_minutes` integer,
	`cook_minutes` integer,
	`total_minutes` integer,
	`cuisine` text,
	`meal_type` text,
	`difficulty` text,
	`notes` text,
	`rating` integer,
	`calories` real,
	`protein_g` real,
	`carbs_g` real,
	`fat_g` real,
	`nutrition_source` text,
	`parent_recipe_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`parent_recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `recipes_updated_at_idx` ON `recipes` (`updated_at`);--> statement-breakpoint
CREATE INDEX `recipes_parent_idx` ON `recipes` (`parent_recipe_id`);--> statement-breakpoint
CREATE INDEX `recipes_source_type_idx` ON `recipes` (`source_type`);--> statement-breakpoint
CREATE TABLE `steps` (
	`id` text PRIMARY KEY NOT NULL,
	`recipe_id` text NOT NULL,
	`position` integer NOT NULL,
	`group_name` text,
	`instruction` text NOT NULL,
	`timer_seconds` integer,
	FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `steps_recipe_idx` ON `steps` (`recipe_id`);--> statement-breakpoint
CREATE TABLE `tags` (
	`id` text PRIMARY KEY NOT NULL,
	`recipe_id` text NOT NULL,
	`name` text NOT NULL,
	`category` text DEFAULT 'other' NOT NULL,
	FOREIGN KEY (`recipe_id`) REFERENCES `recipes`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `tags_recipe_idx` ON `tags` (`recipe_id`);--> statement-breakpoint
CREATE INDEX `tags_name_idx` ON `tags` (`name`);--> statement-breakpoint
CREATE UNIQUE INDEX `tags_recipe_name_unique` ON `tags` (`recipe_id`,`name`);