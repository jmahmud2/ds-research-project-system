-- CreateTable
CREATE TABLE `Stage` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(64) NOT NULL,
    `description` VARCHAR(255) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `startDate` DATETIME(3) NULL,
    `endDate` DATETIME(3) NULL,

    UNIQUE INDEX `Stage_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `Stage` (`code`, `description`, `sortOrder`) VALUES
  ('teacher_enter_topics', 'Professors enter research project topics', 1),
  ('student_apply', 'Students form groups and apply to a topic', 2),
  ('teacher_select', 'Professors accept or reject groups', 3);
