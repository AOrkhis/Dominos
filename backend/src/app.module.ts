import { Module } from '@nestjs/common';
import { AuthenticationModule } from '@nestjs/authentication';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MailModule } from '@nestjs/mail';
import { createObserveModule } from '@nestjs/observe';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AssignmentsModule } from './assignments/assignments.module.js';
import { AnnouncementsModule } from './announcements/announcements.module.js';
import { AuthModule } from './auth/auth.module.js';
import { SESSION_IDLE, SESSION_MAX } from './auth/session-policy.js';
import { CampaignsModule } from './campaigns/campaigns.module.js';
import { ContestsModule } from './contests/contests.module.js';
import { MarketingVisitsModule } from './marketing-visits/marketing-visits.module.js';
import { mailOptions } from './mail/mail.config.js';
import { MaterialsModule } from './materials/materials.module.js';
import { RequestsModule } from './requests/requests.module.js';
import { StoresModule } from './stores/stores.module.js';
import { UsersModule } from './users/users.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'mysql',
        host: config.getOrThrow<string>('DB_HOST'),
        port: config.getOrThrow<number>('DB_PORT'),
        username: config.getOrThrow<string>('DB_USER'),
        password: config.getOrThrow<string>('DB_PASSWORD'),
        database: config.getOrThrow<string>('DB_NAME'),
        autoLoadEntities: true,
        // Dev database only — replace with migrations before production.
        synchronize: true,
      }),
    }),
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'backend',
    }),
    AuthenticationModule.forRoot({
      accessToken: {
        key: process.env.JWT_SECRET!,
        ttl: '15m',
      },
      refreshToken: { ttl: SESSION_IDLE, absoluteTtl: SESSION_MAX },
    }),
    MailModule.forRootAsync({ inject: [ConfigService], useFactory: mailOptions }),
    AuthModule,
    UsersModule,
    StoresModule,
    AssignmentsModule,
    AnnouncementsModule,
    CampaignsModule,
    MaterialsModule,
    ContestsModule,
    MarketingVisitsModule,
    RequestsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
