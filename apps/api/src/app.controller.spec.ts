import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller.js';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return ok status', () => {
      expect(appController.getRoot()).toEqual({ name: 'topsprep-api', status: 'ok' });
    });
  });

  describe('health', () => {
    it('should list all registered modules', () => {
      expect(appController.getHealth().modules).toEqual([
        'auth',
        'content-bank',
        'progress-sync',
        'roadmap',
        'student',
        'admin',
      ]);
    });
  });
});
