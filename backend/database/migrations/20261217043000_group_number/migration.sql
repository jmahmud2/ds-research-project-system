-- AlterTable
ALTER TABLE `ProjectGroup` ADD COLUMN `groupNumber` VARCHAR(32) NULL;

-- AlterTable
ALTER TABLE `ArchiveRecord` ADD COLUMN `groupNumber` VARCHAR(32) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `ProjectGroup_course_groupNumber_key` ON `ProjectGroup`(`course`, `groupNumber`);
