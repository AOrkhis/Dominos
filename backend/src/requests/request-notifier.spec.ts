import { ConfigModule } from '@nestjs/config';
import { InMemoryMailTransport, MailModule } from '@nestjs/mail';
import { Test } from '@nestjs/testing';
import { writeFileSync } from 'node:fs';
import { LOGO_CID } from '../mail/logo.js';
import type { Store } from '../stores/store.entity.js';
import { UserRole, type User } from '../users/user.entity.js';
import type { MarketingRequest } from './marketing-request.entity.js';
import { NewRequestMail } from './new-request.mail.js';
import { RequestNotifier } from './request-notifier.service.js';

describe('RequestNotifier', () => {
  const store = { id: 10651, name: 'Downtown', region: 'Montréal' } as Store;
  const submittedBy = {
    id: 'u1', name: 'Samuel Pelletier', email: 'samuel@store10651.ca', role: UserRole.USER,
  } as User;
  const request = {
    id: 'req-1',
    storeId: 10651,
    contact: 'Sam — 514-555-0101',
    neededBy: '2026-12-18',
    items: ['Upsell Poster', 'Window Cling', 'Box Toppers'],
    notes: '500 box toppers <b>urgent</b>\nDeliver before Friday & call first.',
    createdAt: new Date('2026-12-06T21:40:00Z'),
  } as MarketingRequest;

  async function setup(env: Record<string, string> = {}) {
    const mailbox = new InMemoryMailTransport();
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ ignoreEnvFile: true, load: [() => env] }),
        MailModule.forRoot({ transport: mailbox, from: 'SDGroup Marketing <onboarding@resend.dev>', retry: false }),
      ],
      providers: [RequestNotifier, NewRequestMail],
    }).compile();
    return { mailbox, notifier: moduleRef.get(RequestNotifier) };
  }

  it('emails anasorkhis@gmail.com by default, with the request details', async () => {
    const { mailbox, notifier } = await setup({ PORTAL_URL: 'https://portal.example.com/' });
    await notifier.notify(request, store, submittedBy);

    const mail = mailbox.assertSent({ mail: NewRequestMail });
    expect(mail.to.map((a) => a.address)).toEqual(['anasorkhis@gmail.com']);
    expect(mail.subject).toBe('New request · Store 10651 Downtown · 3 items');
    expect(mail.message.replyTo?.map((a) => a.address)).toEqual(['samuel@store10651.ca']);
    for (const text of ['Store 10651 — Downtown', 'Upsell Poster', 'Window Cling', 'Box Toppers', 'Samuel Pelletier', 'Sam — 514-555-0101', 'Friday, December 18, 2026'])
      expect(mail.html).toContain(text);
    expect(mail.links).toContain('https://portal.example.com/admin');
    expect(mail.html).toContain('Open the requests inbox');
    expect(mail.html).toContain(`cid:${LOGO_CID}`);
    expect(mail.attachments.some((a) => a.cid === LOGO_CID)).toBe(true);
    if (process.env.MAIL_PREVIEW) writeFileSync(process.env.MAIL_PREVIEW, mail.html!);
  });

  it('escapes what the store typed', async () => {
    const { mailbox, notifier } = await setup();
    await notifier.notify(request, store, submittedBy);
    const { html } = mailbox.assertSent({ mail: NewRequestMail });
    expect(html).toContain('&lt;b&gt;urgent&lt;/b&gt;');
    expect(html).not.toContain('<b>urgent</b>');
  });

  it('sends to every address in REQUEST_NOTIFY_TO, and leaves the button out without PORTAL_URL', async () => {
    const { mailbox, notifier } = await setup({ REQUEST_NOTIFY_TO: 'a@example.com, b@example.com' });
    await notifier.notify(request, store, submittedBy);
    const mail = mailbox.assertSent({ mail: NewRequestMail });
    expect(mail.to.map((a) => a.address)).toEqual(['a@example.com', 'b@example.com']);
    expect(mail.html).not.toContain('Open the requests inbox');
  });

  it('never rejects when the mail provider fails', async () => {
    const { mailbox, notifier } = await setup();
    mailbox.failNext(new Error('Resend is down'));
    await expect(notifier.notify(request, store, submittedBy)).resolves.toBeUndefined();
  });
});
