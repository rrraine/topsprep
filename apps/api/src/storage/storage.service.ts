import { randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import type { ContentBankImageContentType, UploadContentBankImageResponse } from '@topsprep/types';
import { AppConfigService } from '../config/app-config.service.js';
import {
  CONTENT_BANK_IMAGE_CONTROLLER_PATH,
  CONTENT_BANK_IMAGE_EXTENSION_BY_CONTENT_TYPE,
} from './storage.constant.js';

/** Falls back to B2's most common default region if the endpoint host doesn't look like
 *  B2's `s3.<region>.backblazeb2.com` shape — kept lenient rather than throwing, since a slightly
 *  malformed region string here only affects request signing, not which bucket is hit. */
const DEFAULT_B2_REGION = 'us-west-004';

/** B2's S3-compatible endpoint always has the shape `s3.<region>.backblazeb2.com` — pulling the
 *  region out of it means an admin only has to set one URL, not the endpoint and region
 *  separately as two values that could drift out of sync. */
function regionFromB2Endpoint(endpoint: string): string {
  const host = new URL(endpoint).hostname;
  return host.split('.')[1] ?? DEFAULT_B2_REGION;
}

/** One fetched Content Bank image, ready to stream straight into the HTTP response. */
export interface ContentBankImage {
  body: Readable;
  contentType: string;
  contentLength?: number;
}

/**
 * @description The only path from this backend to the external object-storage API — mirrors
 * design rule #6's "one choke point per external service" pattern already used for the AI API
 * (`ai-gateway/`), Judge0 (`execution/`) and email (`mail/`). Provider: Backblaze B2 (chosen over
 * Cloudflare R2 because R2 requires a card on file to enable at all, even on its free tier), over
 * its S3-compatible API via `@aws-sdk/client-s3`.
 *
 * The bucket is kept **Private** — B2 also requires a card to make a bucket Public — so both
 * directions go through this API rather than a direct browser-to-B2 URL: `uploadContentBankImage`
 * takes the file's bytes straight from `AdminContentBankService` (the Admin app `POST`s it here as
 * multipart, not to a presigned URL — B2's dashboard CORS presets only cover download operations,
 * and a custom rule that does needs Backblaze's own CLI) and `getContentBankImage` is what
 * `StorageController`'s public proxy route streams back to a browser on read.
 */
@Injectable()
export class StorageService {
  private readonly client: S3Client | null;
  private readonly bucketName: string;
  private readonly apiPublicUrl: string;

  constructor(appConfig: AppConfigService) {
    this.bucketName = appConfig.b2BucketName;
    this.apiPublicUrl = appConfig.apiPublicUrl;
    this.client = appConfig.b2Endpoint
      ? new S3Client({
          region: regionFromB2Endpoint(appConfig.b2Endpoint),
          endpoint: appConfig.b2Endpoint,
          // B2's S3-compatible API expects path-style requests (bucket in the path, not a
          // subdomain) — virtual-hosted-style would need per-bucket DNS/certs B2 doesn't provide.
          forcePathStyle: true,
          // The SDK defaults to signing a checksum requirement into every PutObject request since
          // ~3.729 — B2 doesn't support that trailer. `WHEN_REQUIRED` keeps checksums opt-in
          // instead, the standard fix every third-party S3-compatible provider needs (B2, R2,
          // MinIO).
          requestChecksumCalculation: 'WHEN_REQUIRED',
          credentials: {
            accessKeyId: appConfig.b2KeyId,
            secretAccessKey: appConfig.b2ApplicationKey,
          },
        })
      : null;
  }

  /**
   * @description Uploads one Content Bank context-block image's bytes to B2, under a random key
   * so two admins uploading at the same moment never collide. The `publicUrl` points at this
   * API's own proxy route, not B2 directly — the bucket is Private.
   * @param buffer - The file's raw bytes (`AdminController`'s Multer-parsed upload).
   * @param contentType - The file's MIME type, already validated against
   * `CONTENT_BANK_IMAGE_CONTENT_TYPES` by the caller.
   */
  async uploadContentBankImage(
    buffer: Buffer,
    contentType: ContentBankImageContentType,
  ): Promise<UploadContentBankImageResponse> {
    if (!this.client) {
      throw new ServiceUnavailableException('Image storage is not configured');
    }

    const extension = CONTENT_BANK_IMAGE_EXTENSION_BY_CONTENT_TYPE[contentType];
    const key = `${randomUUID()}.${extension}`;

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucketName,
        Key: key,
        Body: buffer,
        ContentType: contentType,
      }),
    );

    return {
      publicUrl: `${this.apiPublicUrl}/api/v1/${CONTENT_BANK_IMAGE_CONTROLLER_PATH}/${key}`,
    };
  }

  /**
   * @description Fetches one Content Bank image straight from the Private B2 bucket, for
   * `StorageController` to stream back to whichever browser asked for it.
   * @param key - The filename `uploadContentBankImage` generated.
   */
  async getContentBankImage(key: string): Promise<ContentBankImage> {
    if (!this.client) {
      throw new ServiceUnavailableException('Image storage is not configured');
    }

    try {
      const response = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucketName, Key: key }),
      );
      return {
        body: response.Body as Readable,
        contentType: response.ContentType ?? 'application/octet-stream',
        contentLength: response.ContentLength,
      };
    } catch (error) {
      if ((error as { name?: string }).name === 'NoSuchKey') {
        throw new NotFoundException('Image not found');
      }
      throw error;
    }
  }
}
