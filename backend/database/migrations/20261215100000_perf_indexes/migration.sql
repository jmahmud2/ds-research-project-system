-- Mail, role lists, and status filters.
CREATE INDEX `User_email_idx` ON `User`(`email`);
CREATE INDEX `User_role_idx` ON `User`(`role`);
CREATE INDEX `Application_status_idx` ON `Application`(`status`);
CREATE INDEX `Archive_academicYear_idx` ON `Archive`(`academicYear`);
