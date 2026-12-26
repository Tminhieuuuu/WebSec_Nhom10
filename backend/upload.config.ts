import { memoryStorage } from 'multer';

export const uploadOptions = {
  storage: memoryStorage(),
  limits: { fileSize: 10_485_760, files: 1, fields: 10 },
};
