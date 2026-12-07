CREATE TABLE `poker_events` (
	`room` integer NOT NULL,
	`sequence` integer NOT NULL,
	`event` text NOT NULL,
	PRIMARY KEY(`room`, `sequence`)
);
