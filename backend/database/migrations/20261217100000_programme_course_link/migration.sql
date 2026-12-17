-- AlterTable
ALTER TABLE `StudyProgramme` ADD COLUMN `courseCode` VARCHAR(32) NOT NULL DEFAULT '';
ALTER TABLE `StudyProgramme` ADD COLUMN `groupMin` INTEGER NOT NULL DEFAULT 5;
ALTER TABLE `StudyProgramme` ADD COLUMN `groupMax` INTEGER NOT NULL DEFAULT 5;

-- CreateIndex
CREATE INDEX `StudyProgramme_courseCode_idx` ON `StudyProgramme`(`courseCode`);

-- Backfill the first-run pairs. Staff can change them afterwards.
UPDATE `StudyProgramme` SET `courseCode` = 'DSC6002', `groupMin` = 5, `groupMax` = 5 WHERE `name` = 'MSDS' AND `courseCode` = '';
UPDATE `StudyProgramme` SET `courseCode` = 'DSC6022', `groupMin` = 4, `groupMax` = 5 WHERE `name` = 'MSAIFS' AND `courseCode` = '';
