-- AlterTable
ALTER TABLE `User` ADD COLUMN `term` ENUM('SEM_A', 'SEM_B', 'SUMMER') NULL;

UPDATE `User`
SET `term` = (
  SELECT `value` FROM `Setting` WHERE `key` = 'cycle.term' LIMIT 1
)
WHERE `role` = 'student'
  AND EXISTS (
    SELECT 1 FROM `Setting`
    WHERE `key` = 'cycle.term' AND `value` IN ('SEM_B', 'SUMMER')
  );
