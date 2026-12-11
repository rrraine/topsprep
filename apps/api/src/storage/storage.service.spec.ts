import { Readable } from 'node:stream';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { vi } from 'vitest';
import { AppConfigService } from '../config/app-config.service.js';
import { StorageService } from './storage.service.js';

const sendMock = vi.hoisted(() => vi.fn());
vi.mock('@aws-sdk/client-s3', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@aws-sdk/client-s3')>();
  return {
    ...actual,
    S3Client: class {
      send = sendMock;
    },
  };
});

describe('StorageService', () => {
  let appConfig: {
    b2Endpoint: string;
    b2KeyId: string;
    b2ApplicationKey: string;
    b2BucketName: string;
    apiPublicUrl: string;
  };

  beforeEach(() => {
    appConfig = {
      b2Endpoint: 'https://s3.us-west-004.backblazeb2.com',
      b2KeyId: 'test-key-id',
      b2ApplicationKey: 'test-application-key',
      b2BucketName: 'topsprep-dev',
      apiPublicUrl: 'http://localhost:3333',
    };
    sendMock.mockReset();
  });

  async function build(): Promise<StorageService> {
    const module: TestingModule = await Test.createTestingModule({
      providers: [StorageService, { provide: AppConfigService, useValue: appConfig }],
    }).compile();
    return module.get(StorageService);
  }

  describe('uploadContentBankImage', () => {
    it('uploads the bytes to B2 and returns a public URL on this API, not B2 directly', async () => {
      sendMock.mockResolvedValue({});
      const service = await build();

      const result = await service.uploadContentBankImage(Buffer.from('fake-bytes'), 'image/png');

      expect(sendMock).toHaveBeenCalledTimes(1);
      expect(result.publicUrl).toMatch(
        /^http:\/\/localhost:3333\/api\/v1\/images\/content-bank\/[0-9a-f-]+\.png$/,
      );
    });

    it('picks the extension matching the content type', async () => {
      sendMock.mockResolvedValue({});
      const service = await build();

      const result = await service.uploadContentBankImage(Buffer.from('fake-bytes'), 'image/jpeg');

      expect(result.publicUrl).toMatch(/\.jpg$/);
    });

    it('throws ServiceUnavailableException when B2 is not configured', async () => {
      appConfig.b2Endpoint = '';
      const service = await build();

      await expect(
        service.uploadContentBankImage(Buffer.from('fake-bytes'), 'image/png'),
      ).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(sendMock).not.toHaveBeenCalled();
    });
  });

  describe('getContentBankImage', () => {
    it('returns the object body, content type and length', async () => {
      const body = Readable.from(['fake-image-bytes']);
      sendMock.mockResolvedValue({ Body: body, ContentType: 'image/png', ContentLength: 17 });
      const service = await build();

      const result = await service.getContentBankImage('abc.png');

      expect(result.body).toBe(body);
      expect(result.contentType).toBe('image/png');
      expect(result.contentLength).toBe(17);
    });

    it('throws NotFoundException when B2 reports NoSuchKey', async () => {
      sendMock.mockRejectedValue(Object.assign(new Error('not found'), { name: 'NoSuchKey' }));
      const service = await build();

      await expect(service.getContentBankImage('missing.png')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('throws ServiceUnavailableException when B2 is not configured', async () => {
      appConfig.b2Endpoint = '';
      const service = await build();

      await expect(service.getContentBankImage('abc.png')).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
      expect(sendMock).not.toHaveBeenCalled();
    });
  });
});
