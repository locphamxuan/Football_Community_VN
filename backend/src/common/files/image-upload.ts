import { applyDecorators, HttpStatus, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes } from '@nestjs/swagger';
import { AppException } from '../errors/app.exception.js';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export interface UploadedImage {
  buffer: Buffer;
}

export interface Image {
  content: Buffer;
  extension: 'jpg' | 'png' | 'webp';
}

/** Accepts one image in the multipart field `file`. */
export const ImageUpload = () =>
  applyDecorators(
    UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_IMAGE_BYTES, files: 1 } })),
    ApiConsumes('multipart/form-data'),
    ApiBody({
      schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } },
    }),
  );

export function parseImage(file: UploadedImage | undefined): Image {
  if (!file) throw new AppException(HttpStatus.BAD_REQUEST, 'FILE_REQUIRED', 'Bạn chưa chọn ảnh');
  const extension = detectExtension(file.buffer);
  if (!extension) {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      'UNSUPPORTED_IMAGE',
      'Chỉ nhận ảnh JPG, PNG hoặc WebP',
    );
  }
  return { content: file.buffer, extension };
}

/** Reads the type from the content, because the declared type and file name can lie. */
function detectExtension(content: Buffer): Image['extension'] | null {
  if (content.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg';
  if (content.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'png';
  if (content.toString('latin1', 0, 4) === 'RIFF' && content.toString('latin1', 8, 12) === 'WEBP') {
    return 'webp';
  }
  return null;
}
