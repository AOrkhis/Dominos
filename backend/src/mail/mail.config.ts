import type { ConfigService } from '@nestjs/config';
import {
  LogMailTransport,
  ResendTransport,
  type MailModuleOptions,
} from '@nestjs/mail';

/**
 * Mail goes out through Resend's HTTPS API: Railway blocks outbound SMTP below
 * the Pro plan. Without RESEND_API_KEY (local development) mail is only logged.
 */
export function mailOptions(config: ConfigService): MailModuleOptions {
  const apiKey = config.get<string>('RESEND_API_KEY');
  return {
    transport: apiKey ? new ResendTransport({ apiKey }) : new LogMailTransport(),
    // Resend's shared sender works without a verified domain, but then only
    // delivers to the Resend account's own address.
    from: config.get<string>('MAIL_FROM') ?? 'SDGroup Marketing <onboarding@resend.dev>',
  };
}
