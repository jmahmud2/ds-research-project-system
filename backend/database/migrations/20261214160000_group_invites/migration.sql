-- Leader-led groups send invitations. Existing members stay accepted.
ALTER TABLE `GroupMember` ADD COLUMN `inviteStatus` ENUM('pending', 'accepted', 'declined') NOT NULL DEFAULT 'accepted';
ALTER TABLE `GroupMember` ADD COLUMN `respondedAt` DATETIME(3) NULL;
