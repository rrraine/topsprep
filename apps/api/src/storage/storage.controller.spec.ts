import { Readable } from 'node:stream';
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, StreamableFile } from '@nestjs/common';
import { vi } from 'vitest';
import { StorageController } from './storage.controller.js';
import { StorageService } from './storage.service.js';

describe('StorageController', () => {
  let controller: StorageController;
  let storage: { getContentBankImage: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    storage = { getContentBankImage: vi.fn() };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StorageController],
      providers: [{ provide: StorageService, useValue: storage }],
    }).compile();
    controller = module.get(StorageController);
  });

  describe('getContentBankImage', () => {
    it('streams the image StorageService returns', async () => {
      const body = Readable.from(['bytes']);
      storage.getContentBankImage.mockResolvedValue({
        body,
        contentType: 'image/png',
        contentLength: 5,
      });

      const result = await controller.getContentBankImage('abc-123.png');

      expect(result).toBeInstanceOf(StreamableFile);
      expect(storage.getContentBankImage).toHaveBeenCalledWith('abc-123.png');
    });

    it('rejects a filename that is not a bare uuid.ext, without calling StorageService', async () => {
      await expect(controller.getContentBankImage('../../etc/passwd.png')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(controller.getContentBankImage('not-an-image.txt')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(storage.getContentBankImage).not.toHaveBeenCalled();
    });
  });
});
