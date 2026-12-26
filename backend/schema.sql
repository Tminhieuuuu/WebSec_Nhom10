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

-- Folder API. On the original auth-only database, run just the following block once.
CREATE TABLE folders (
  _id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  ownerId CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  departmentId CHAR(24) CHARACTER SET ascii COLLATE ascii_bin,
  parentId CHAR(24) CHARACTER SET ascii COLLATE ascii_bin,
  createdAt DATETIME(3) NOT NULL,
  updatedAt DATETIME(3) NOT NULL,
  _mongoBson BLOB NOT NULL,
  FOREIGN KEY (ownerId) REFERENCES users (_id),
  FOREIGN KEY (parentId) REFERENCES folders (_id),
  UNIQUE KEY folder_sibling (ownerId, parentId, name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE documents (
  _id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  title VARCHAR(180),
  description TEXT,
  ownerId CHAR(24) CHARACTER SET ascii COLLATE ascii_bin,
  departmentId CHAR(24) CHARACTER SET ascii COLLATE ascii_bin,
  folderId CHAR(24) CHARACTER SET ascii COLLATE ascii_bin,
  classification VARCHAR(32),
  status VARCHAR(32) NOT NULL,
  file JSON,
  createdAt DATETIME(3),
  updatedAt DATETIME(3),
  _mongoBson BLOB NOT NULL,
  FOREIGN KEY (ownerId) REFERENCES users (_id),
  FOREIGN KEY (folderId) REFERENCES folders (_id),
  KEY folder_status (folderId, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE auditlogs (
  _id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  action VARCHAR(80) NOT NULL,
  actorId CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  resourceType VARCHAR(50) NOT NULL,
  resourceId VARCHAR(80) NOT NULL,
  details JSON,
  ipAddress VARCHAR(80),
  createdAt DATETIME(3) NOT NULL,
  _mongoBson BLOB NOT NULL,
  FOREIGN KEY (actorId) REFERENCES users (_id),
  KEY resource_action (resourceId, action)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

-- Department directory and document sharing. Skip departments if already installed.
CREATE TABLE departments (
  _id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  code VARCHAR(20) NOT NULL,
  name VARCHAR(100) NOT NULL,
  managerId CHAR(24) CHARACTER SET ascii COLLATE ascii_bin,
  status VARCHAR(32) NOT NULL,
  createdAt DATETIME(3) NOT NULL,
  updatedAt DATETIME(3) NOT NULL,
  _mongoBson BLOB NOT NULL,
  UNIQUE KEY code_1 (code),
  UNIQUE KEY name_1 (name),
  FOREIGN KEY (managerId) REFERENCES users (_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE documentshares (
  _id CHAR(24) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  documentId CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  sharedWithUserId CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  permission ENUM('VIEW', 'DOWNLOAD', 'EDIT') NOT NULL,
  expiresAt DATETIME(3),
  sharedBy CHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  createdAt DATETIME(3) NOT NULL,
  updatedAt DATETIME(3) NOT NULL,
  _mongoBson BLOB NOT NULL,
  UNIQUE KEY document_recipient (documentId, sharedWithUserId),
  KEY recipient_inbox (sharedWithUserId, createdAt, _id, expiresAt),
  FOREIGN KEY (documentId) REFERENCES documents (_id),
  FOREIGN KEY (sharedWithUserId) REFERENCES users (_id),
  FOREIGN KEY (sharedBy) REFERENCES users (_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
