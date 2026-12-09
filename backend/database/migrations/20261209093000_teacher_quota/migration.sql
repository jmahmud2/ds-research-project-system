-- CreateTable
CREATE TABLE `TeacherQuota` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `academicYear` VARCHAR(16) NOT NULL,
    `teacherId` INTEGER NOT NULL,
    `allocated` INTEGER NOT NULL DEFAULT 0,
    `status` ENUM('active', 'inactive') NOT NULL DEFAULT 'active',

    INDEX `TeacherQuota_teacherId_idx`(`teacherId`),
    UNIQUE INDEX `TeacherQuota_academicYear_teacherId_key`(`academicYear`, `teacherId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `TeacherQuota` ADD CONSTRAINT `TeacherQuota_teacherId_fkey` FOREIGN KEY (`teacherId`) REFERENCES `User`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
