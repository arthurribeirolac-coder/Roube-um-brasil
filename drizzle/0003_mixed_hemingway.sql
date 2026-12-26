CREATE TABLE `game_attempts` (
	`bucket` text PRIMARY KEY NOT NULL,
	`hits` integer NOT NULL,
	`until` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `game_accounts` (
	`name` text PRIMARY KEY NOT NULL,
	`player` text NOT NULL,
	`salt` text NOT NULL,
	`verifier` text NOT NULL,
	`ticket` text NOT NULL,
	`expires` integer NOT NULL,
	`progress` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `game_accounts_player_unique` ON `game_accounts` (`player`);--> statement-breakpoint
CREATE UNIQUE INDEX `game_accounts_ticket_unique` ON `game_accounts` (`ticket`);