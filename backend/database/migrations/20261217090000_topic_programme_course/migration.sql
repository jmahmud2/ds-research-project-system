-- AlterTable
ALTER TABLE `Topic` ADD COLUMN `programme` VARCHAR(64) NOT NULL DEFAULT '';
ALTER TABLE `Topic` ADD COLUMN `course` VARCHAR(32) NOT NULL DEFAULT '';

-- CreateIndex
CREATE INDEX `Topic_programme_idx` ON `Topic`(`programme`);
CREATE INDEX `Topic_course_idx` ON `Topic`(`course`);
