CREATE TABLE `draws` (
	`id` varchar(36) NOT NULL,
	`room_id` varchar(36) NOT NULL,
	`participant_name` varchar(100) NOT NULL,
	`left_item_id` varchar(36),
	`middle_item_id` varchar(36),
	`right_item_id` varchar(36),
	`completed_at` datetime,
	`created_at` datetime NOT NULL,
	CONSTRAINT `draws_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `items` (
	`id` varchar(36) NOT NULL,
	`room_id` varchar(36) NOT NULL,
	`slot` enum('left','middle','right') NOT NULL,
	`text` text NOT NULL,
	`is_drawn` boolean NOT NULL DEFAULT false,
	`drawn_at` datetime,
	`created_at` datetime NOT NULL,
	CONSTRAINT `items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `rooms` (
	`id` varchar(36) NOT NULL,
	`name` varchar(100) NOT NULL DEFAULT '',
	`label_left` varchar(50) NOT NULL,
	`label_middle` varchar(50) NOT NULL,
	`label_right` varchar(50) NOT NULL,
	`host_token` varchar(64) NOT NULL,
	`is_right_open` boolean NOT NULL DEFAULT true,
	`created_at` datetime NOT NULL,
	CONSTRAINT `rooms_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
ALTER TABLE `draws` ADD CONSTRAINT `draws_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draws` ADD CONSTRAINT `draws_left_item_id_items_id_fk` FOREIGN KEY (`left_item_id`) REFERENCES `items`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draws` ADD CONSTRAINT `draws_middle_item_id_items_id_fk` FOREIGN KEY (`middle_item_id`) REFERENCES `items`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `draws` ADD CONSTRAINT `draws_right_item_id_items_id_fk` FOREIGN KEY (`right_item_id`) REFERENCES `items`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `items` ADD CONSTRAINT `items_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `draws_room_completed_idx` ON `draws` (`room_id`,`completed_at`);--> statement-breakpoint
CREATE INDEX `items_room_slot_drawn_idx` ON `items` (`room_id`,`slot`,`is_drawn`);