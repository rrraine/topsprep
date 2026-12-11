import {
  BadRequestException,
  Controller,
  Get,
  Header,
  Param,
  StreamableFile,
} from '@nestjs/common';
import { CONTENT_BANK_IMAGE_CONTROLLER_PATH } from './storage.constant.js';
import { StorageService } from './storage.service.js';

/** `<uuid>.<ext>` — exactly what `StorageService.uploadContentBankImage` generates;
 *  anything else can't be a real object and is rejected before ever calling B2. */
const CONTENT_BANK_IMAGE_FILENAME_PATTERN = /^[0-9a-f-]+\.(png|jpe?g|webp|gif)$/i;

/**
 * @description Public, unauthenticated by design — the same posture the legacy
 * `apps/student/public/question-images/` static files it replaces for newly-uploaded images
 * already had. A Content Bank context image isn't secret (it's shown to any student answering
 * the published question), a logged-in session isn't needed to view one, and a plain `<img src>`
 * can't attach an `Authorization` header anyway. `storage/` is still the only module that ever
 * talks to B2 directly — this just streams the bytes through rather than handing out a B2 URL,
 * since the bucket is kept Private (see `StorageService`'s doc comment for why).
 */
@Controller(CONTENT_BANK_IMAGE_CONTROLLER_PATH)
export class StorageController {
  constructor(private readonly storage: StorageService) {}

  @Get(':filename')
  @Header('Cache-Control', 'public, max-age=31536000, immutable')
  // Helmet's default `Cross-Origin-Resource-Policy: same-origin` (main.ts) blocks the Student/Admin
  // apps — a different origin from the API — from ever loading this image in an `<img>` tag.
  // Every other route stays same-origin-only; this one route is the sole exception, by design.
  @Header('Cross-Origin-Resource-Policy', 'cross-origin')
  async getContentBankImage(@Param('filename') filename: string): Promise<StreamableFile> {
    if (!CONTENT_BANK_IMAGE_FILENAME_PATTERN.test(filename)) {
      throw new BadRequestException('Invalid image filename');
    }
    const { body, contentType, contentLength } = await this.storage.getContentBankImage(filename);
    return new StreamableFile(body, { type: contentType, length: contentLength });
  }
}
