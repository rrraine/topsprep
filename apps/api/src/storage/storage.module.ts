import { Module } from '@nestjs/common';
import { AppConfigModule } from '../config/index.js';
import { StorageController } from './storage.controller.js';
import { StorageService } from './storage.service.js';

/**
 * @description The sole path through which the app talks to object storage (design rule #6's
 * external-service choke-point pattern, extended to Backblaze B2). `admin/` calls `StorageService`
 * to upload a Content Bank image's bytes to B2 server-side (not a presigned direct-to-B2 URL — see
 * `StorageService`'s doc comment for why); `StorageController` is this module's own public
 * image-serving route (see its doc comment for why it's public) — the one exception to
 * "internal-only" every other choke-point module (`mail/`, `execution/`) follows, for the same
 * reason `auth/` has a public controller alongside its internal service.
 */
@Module({
  imports: [AppConfigModule],
  controllers: [StorageController],
  providers: [StorageService],
  exports: [StorageService],
})
export class StorageModule {}
