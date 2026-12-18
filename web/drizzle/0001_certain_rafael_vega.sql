CREATE TABLE `ulasan` (
	`id` int AUTO_INCREMENT NOT NULL,
	`hash` char(64) NOT NULL,
	`id_tempat` varchar(20) NOT NULL,
	`nama_tempat` varchar(150) NOT NULL,
	`bintang` int NOT NULL,
	`teks` text NOT NULL,
	`sentimen` varchar(10) NOT NULL,
	`keyakinan` int NOT NULL,
	`bulan` int NOT NULL,
	`kata_kunci` json NOT NULL,
	`dibuat_pada` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `ulasan_id` PRIMARY KEY(`id`),
	CONSTRAINT `ulasan_hash_unique` UNIQUE(`hash`)
);
