import { Test, TestingModule } from '@nestjs/testing';
import { vi } from 'vitest';
import { AppConfigService } from '../config/app-config.service.js';
import { MailService } from './mail.service.js';

describe('MailService', () => {
  let service: MailService;
  let appConfig: { resendApiKey: string; mailFromAddress: string; mailFromName: string };
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    appConfig = {
      resendApiKey: 'test-resend-key',
      mailFromAddress: 'no-reply@topsprep.app',
      mailFromName: 'TOPSPREP',
    };
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const module: TestingModule = await Test.createTestingModule({
      providers: [MailService, { provide: AppConfigService, useValue: appConfig }],
    }).compile();

    service = module.get(MailService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('sendPasswordResetEmail', () => {
    it('POSTs the reset link to Resend with the configured sender', async () => {
      fetchMock.mockResolvedValue(new Response(null, { status: 200 }));

      await service.sendPasswordResetEmail(
        'student@example.com',
        'https://app.topsprep.io/reset-password?token=abc',
        30,
      );

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('https://api.resend.com/emails');
      expect(init.headers.Authorization).toBe('Bearer test-resend-key');

      const body = JSON.parse(init.body as string);
      expect(body.from).toBe('TOPSPREP <no-reply@topsprep.app>');
      expect(body.to).toEqual(['student@example.com']);
      expect(body.html).toContain('https://app.topsprep.io/reset-password?token=abc');
      expect(body.text).toContain('https://app.topsprep.io/reset-password?token=abc');
    });

    it('never throws when the API key is missing — logs and no-ops instead', async () => {
      appConfig.resendApiKey = '';
      const module: TestingModule = await Test.createTestingModule({
        providers: [MailService, { provide: AppConfigService, useValue: appConfig }],
      }).compile();
      const unkeyedService = module.get(MailService);

      await expect(
        unkeyedService.sendPasswordResetEmail('student@example.com', 'https://x/reset', 30),
      ).resolves.toBeUndefined();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('never throws when Resend returns a non-2xx response', async () => {
      fetchMock.mockResolvedValue(new Response('bad request', { status: 400 }));

      await expect(
        service.sendPasswordResetEmail('student@example.com', 'https://x/reset', 30),
      ).resolves.toBeUndefined();
    });

    it('never throws when the network call itself fails', async () => {
      fetchMock.mockRejectedValue(new Error('network down'));

      await expect(
        service.sendPasswordResetEmail('student@example.com', 'https://x/reset', 30),
      ).resolves.toBeUndefined();
    });
  });

  describe('sendVerificationEmail', () => {
    it('POSTs the verify link to Resend with the configured sender', async () => {
      fetchMock.mockResolvedValue(new Response(null, { status: 200 }));

      await service.sendVerificationEmail(
        'student@example.com',
        'https://app.topsprep.io/verify-email?token=abc',
        1440,
      );

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('https://api.resend.com/emails');
      expect(init.headers.Authorization).toBe('Bearer test-resend-key');

      const body = JSON.parse(init.body as string);
      expect(body.from).toBe('TOPSPREP <no-reply@topsprep.app>');
      expect(body.to).toEqual(['student@example.com']);
      expect(body.html).toContain('https://app.topsprep.io/verify-email?token=abc');
      expect(body.text).toContain('https://app.topsprep.io/verify-email?token=abc');
    });

    it('never throws when the API key is missing — logs and no-ops instead', async () => {
      appConfig.resendApiKey = '';
      const module: TestingModule = await Test.createTestingModule({
        providers: [MailService, { provide: AppConfigService, useValue: appConfig }],
      }).compile();
      const unkeyedService = module.get(MailService);

      await expect(
        unkeyedService.sendVerificationEmail('student@example.com', 'https://x/verify', 1440),
      ).resolves.toBeUndefined();
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });
});
