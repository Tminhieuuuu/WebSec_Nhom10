-- Run once in an empty MariaDB database with utf8mb4_bin collation.
-- SecureDocs stores a BSON copy for compatibility with the original data model.
CREATE TABLE `users` (
  `_id` CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `name` VARCHAR(100),
  `email` VARCHAR(320),
  `passwordHash` VARCHAR(255),
  `role` VARCHAR(32),
  `departmentId` CHAR(24) CHARACTER SET ascii COLLATE ascii_bin,
  `status` VARCHAR(32),
  `createdAt` DATETIME(3),
  `updatedAt` DATETIME(3),
  `_mongoBson` BLOB NOT NULL,
  PRIMARY KEY (_id),
  UNIQUE KEY `email_1` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `refreshsessions` (
  `_id` CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `userId` CHAR(24) CHARACTER SET ascii COLLATE ascii_bin,
  `tokenHash` VARCHAR(255),
  `sessionId` VARCHAR(255),
  `userAgent` TEXT,
  `ipAddress` VARCHAR(80),
  `expiresAt` DATETIME(3),
  `createdAt` DATETIME(3),
  `updatedAt` DATETIME(3),
  `_mongoBson` BLOB NOT NULL,
  PRIMARY KEY (_id),
  KEY `expiresAt_1` (`expiresAt`),
  UNIQUE KEY `tokenHash_1` (`tokenHash`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `securityevents` (
  `_id` CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `type` VARCHAR(80),
  `severity` VARCHAR(16),
  `userId` CHAR(24) CHARACTER SET ascii COLLATE ascii_bin,
  `ipAddress` VARCHAR(80),
  `userAgent` TEXT,
  `method` VARCHAR(32),
  `endpoint` TEXT,
  `reason` VARCHAR(300),
  `resourceType` VARCHAR(50),
  `resourceId` VARCHAR(80),
  `status` VARCHAR(32),
  `createdAt` DATETIME(3),
  `_mongoBson` BLOB NOT NULL,
  PRIMARY KEY (_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

ALTER TABLE refreshsessions ADD FOREIGN KEY (userId) REFERENCES users (_id);
ALTER TABLE securityevents ADD FOREIGN KEY (userId) REFERENCES users (_id);
