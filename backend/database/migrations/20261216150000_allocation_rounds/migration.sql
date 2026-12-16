-- Allocation rounds on Stage and Application (Capstone-style).
ALTER TABLE `Stage` ADD COLUMN `round` INTEGER NOT NULL DEFAULT 1;
DROP INDEX `Stage_code_key` ON `Stage`;
CREATE UNIQUE INDEX `Stage_round_code_key` ON `Stage`(`round`, `code`);
CREATE INDEX `Stage_round_idx` ON `Stage`(`round`);

ALTER TABLE `Application` ADD COLUMN `round` INTEGER NOT NULL DEFAULT 1;
CREATE INDEX `Application_groupId_round_idx` ON `Application`(`groupId`, `round`);
