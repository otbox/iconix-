import { UnsupportedMediaTypeException } from '@nestjs/common';
import { MulterModuleOptions } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';

const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Não especificado no ticket; 5MB é um limite razoável para fotos de produto.
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

export const productImageMulterOptions: MulterModuleOptions = {
  storage: memoryStorage(),
  limits: { fileSize: MAX_IMAGE_SIZE_BYTES },
  fileFilter: (_req, file, callback) => {
    if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.mimetype)) {
      callback(
        new UnsupportedMediaTypeException(
          `image deve ser um dos formatos: ${ALLOWED_IMAGE_MIME_TYPES.join(', ')}`,
        ),
        false,
      );
      return;
    }
    callback(null, true);
  },
};
