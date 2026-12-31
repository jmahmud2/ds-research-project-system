-- Snapshot of live matching so staff can undo an accidental term archive.
ALTER TABLE `Archive` ADD COLUMN `rollbackJson` LONGTEXT NULL;
