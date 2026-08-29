import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AuthModule } from './auth/index.js';
import { AdminModule } from './admin/index.js';
import { ContentBankModule } from './content-bank/index.js';
import { PrismaModule } from './prisma/index.js';
import { ProgressSyncModule } from './progress-sync/index.js';
import { RoadmapModule } from './roadmap/index.js';
import { StudentModule } from './student/index.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    ContentBankModule,
    ProgressSyncModule,
    RoadmapModule,
    StudentModule,
    AdminModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
