import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Mailer } from '@nestjs/mail';
import type { Store } from '../stores/store.entity.js';
import type { User } from '../users/user.entity.js';
import type { MarketingRequest } from './marketing-request.entity.js';
import { NewRequestMail } from './new-request.mail.js';

const DEFAULT_RECIPIENT = 'anasorkhis@gmail.com';

/** Emails the marketing team about every new request. */
@Injectable()
export class RequestNotifier {
  private readonly logger = new Logger(RequestNotifier.name);

  constructor(
    private readonly mailer: Mailer,
    private readonly config: ConfigService,
  ) {}

  /** REQUEST_NOTIFY_TO: one address, or several separated by commas. */
  private recipients(): string[] {
    const raw = this.config.get<string>('REQUEST_NOTIFY_TO') ?? DEFAULT_RECIPIENT;
    return raw.split(',').map((a) => a.trim()).filter(Boolean);
  }

  /**
   * Fire and forget: the request is already saved, so a mail outage must not
   * fail it. The mailer retries transient errors itself; what's left is logged.
   */
  notify(request: MarketingRequest, store: Store, submittedBy: User): Promise<void> {
    return this.mailer
      .send(NewRequestMail, {
        to: this.recipients(),
        replyTo: { name: submittedBy.name, address: submittedBy.email },
        data: { request, store, submittedBy, portalUrl: this.config.get<string>('PORTAL_URL') },
        idempotencyKey: `request-${request.id}`,
      })
      .then(
        () => undefined,
        (error: unknown) => {
          this.logger.error(
            `Request ${request.id} saved, but the notification email failed: ${error instanceof Error ? error.message : error}`,
          );
        },
      );
  }
}
