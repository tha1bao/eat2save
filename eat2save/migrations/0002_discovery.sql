CREATE TABLE `user_prefs` (
	`user_id` text PRIMARY KEY NOT NULL,
	`personalize` integer DEFAULT true NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `user_views` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`kind` text NOT NULL,
	`target_id` text NOT NULL,
	`store_id` text NOT NULL,
	`bucket` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_views_once_uq` ON `user_views` (`user_id`,`kind`,`target_id`,`bucket`);--> statement-breakpoint
CREATE INDEX `user_views_user_idx` ON `user_views` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `user_views_created_idx` ON `user_views` (`created_at`);