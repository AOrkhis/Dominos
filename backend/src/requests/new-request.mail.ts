import { Injectable } from '@nestjs/common';
import { html, type Mailable, type SafeHtml } from '@nestjs/mail';
import { LOGO_CID, LOGO_PNG } from '../mail/logo.js';
import type { Store } from '../stores/store.entity.js';
import type { User } from '../users/user.entity.js';
import type { MarketingRequest } from './marketing-request.entity.js';

export interface NewRequestMailData {
  request: MarketingRequest;
  store: Store;
  submittedBy: User;
  /** Portal address for the "open the inbox" button; the button is left out without it. */
  portalUrl?: string;
}

const ROLE_LABELS: Record<string, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  supervisor: 'Supervisor',
  user: 'Store user',
};

// Brand palette, matching the portal.
const NAVY = '#0a3148';
const BLUE = '#006491';
const RED = '#e31837';
const INK = '#0f172a';
const MUTED = '#64748b';
const LINE = '#e2e8f0';

const FONT = "'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/** Montréal time, e.g. "Sunday, December 6, 2026 at 9:42 p.m." */
function fmtDateTime(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'America/Toronto',
  }).format(d);
}

/** "Friday, December 18, 2026 · in 12 days" for a YYYY-MM-DD date. */
function fmtNeededBy(iso: string, now: Date): { date: string; hint: string; urgent: boolean } {
  const day = new Date(`${iso}T12:00:00Z`);
  const date = new Intl.DateTimeFormat('en-CA', { dateStyle: 'full', timeZone: 'UTC' }).format(day);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 12);
  const days = Math.round((day.getTime() - today) / 86_400_000);
  const hint =
    days < 0 ? `${-days} day${days === -1 ? '' : 's'} ago`
    : days === 0 ? 'today'
    : days === 1 ? 'tomorrow'
    : `in ${days} days`;
  return { date, hint, urgent: days <= 3 };
}

function detailRow(label: string, value: SafeHtml | string): SafeHtml {
  return html`
    <tr>
      <td style="padding:12px 0;border-bottom:1px solid ${LINE};width:132px;vertical-align:top;font:600 12px/18px ${FONT};color:${MUTED};text-transform:uppercase;letter-spacing:0.6px">${label}</td>
      <td style="padding:12px 0;border-bottom:1px solid ${LINE};vertical-align:top;font:400 15px/22px ${FONT};color:${INK}">${value}</td>
    </tr>`;
}

/** The notification the marketing team gets for every new request. */
@Injectable()
export class NewRequestMail implements Mailable<NewRequestMailData> {
  render({ request, store, submittedBy, portalUrl }: NewRequestMailData) {
    const now = new Date();
    const submittedAt = request.createdAt ? new Date(request.createdAt) : now;
    const needed = request.neededBy ? fmtNeededBy(request.neededBy, now) : null;
    const count = request.items.length;
    const inbox = portalUrl ? `${portalUrl.replace(/\/+$/, '')}/admin` : null;

    const neededCell = needed
      ? html`<strong>${needed.date}</strong>
          <span style="display:inline-block;margin-left:6px;padding:1px 8px;border-radius:999px;font:700 11px/18px ${FONT};${needed.urgent ? `background:#fdecef;color:${RED}` : `background:#eef7fb;color:${BLUE}`}">${needed.hint}</span>`
      : html`<span style="color:${MUTED}">No deadline given</span>`;

    const submitter = html`<strong>${submittedBy.name}</strong>
      <span style="color:${MUTED}"> · ${ROLE_LABELS[submittedBy.role] ?? submittedBy.role}</span><br />
      <a href="mailto:${submittedBy.email}" style="color:${BLUE};text-decoration:none">${submittedBy.email}</a>`;

    const items = request.items.map(
      (item, i) => html`
        <tr>
          <td style="padding:10px 14px;${i < count - 1 ? `border-bottom:1px solid ${LINE};` : ''}width:28px;vertical-align:top">
            <span style="display:inline-block;width:22px;height:22px;border-radius:6px;background:${RED};color:#ffffff;font:700 12px/22px ${FONT};text-align:center">${i + 1}</span>
          </td>
          <td style="padding:10px 14px 10px 0;${i < count - 1 ? `border-bottom:1px solid ${LINE};` : ''}font:600 15px/22px ${FONT};color:${INK}">${item}</td>
        </tr>`,
    );

    const preheader = `Store ${store.id} ${store.name} needs ${count} item${count === 1 ? '' : 's'}: ${request.items.join(', ')}`;

    return {
      subject: `New request · Store ${store.id} ${store.name} · ${count} item${count === 1 ? '' : 's'}`,
      attachments: [{ cid: LOGO_CID, filename: 'sdgroup-marketing.png', content: LOGO_PNG }],
      html: html`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="light" />
  <title>New marketing request</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0">${preheader}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9">
    <tr>
      <td align="center" style="padding:32px 12px">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid ${LINE}">

          <!-- Header -->
          <tr>
            <td style="background:${NAVY};padding:22px 28px">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td><img src="cid:${LOGO_CID}" width="167" height="52" alt="SDGroup Marketing" style="display:block;border:0" /></td>
                  <td align="right">
                    <span style="display:inline-block;padding:6px 12px;border-radius:999px;background:${RED};color:#ffffff;font:800 11px/14px ${FONT};letter-spacing:1.5px">NEW REQUEST</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr><td style="height:4px;background:${RED};line-height:4px;font-size:0">&nbsp;</td></tr>

          <!-- Title -->
          <tr>
            <td style="padding:30px 28px 6px">
              <p style="margin:0;font:700 12px/16px ${FONT};color:${RED};letter-spacing:2px;text-transform:uppercase">Marketing request</p>
              <h1 style="margin:8px 0 0;font:800 26px/32px ${FONT};color:${INK}">Store ${store.id} — ${store.name}</h1>
              <p style="margin:6px 0 0;font:400 15px/22px ${FONT};color:${MUTED}">${store.region} · ${count} item${count === 1 ? '' : 's'} requested</p>
            </td>
          </tr>

          <!-- Details -->
          <tr>
            <td style="padding:14px 28px 4px">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                ${detailRow('Needed by', neededCell)}
                ${detailRow('Contact', request.contact ? request.contact : html`<span style="color:${MUTED}">Not given</span>`)}
                ${detailRow('Sent by', submitter)}
                ${detailRow('Received', fmtDateTime(submittedAt))}
              </table>
            </td>
          </tr>

          <!-- Items -->
          <tr>
            <td style="padding:22px 28px 0">
              <p style="margin:0 0 10px;font:700 12px/16px ${FONT};color:${MUTED};letter-spacing:0.6px;text-transform:uppercase">Materials requested (${count})</p>
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${LINE};border-radius:12px;background:#fbfcfe">
                ${items}
              </table>
            </td>
          </tr>

          ${request.notes
            ? html`
          <!-- Notes -->
          <tr>
            <td style="padding:22px 28px 0">
              <p style="margin:0 0 10px;font:700 12px/16px ${FONT};color:${MUTED};letter-spacing:0.6px;text-transform:uppercase">Quantities, sizes, details</p>
              <div style="padding:14px 16px;border-left:4px solid ${BLUE};background:#eef7fb;border-radius:0 10px 10px 0;font:400 15px/23px ${FONT};color:${INK};white-space:pre-wrap">${request.notes}</div>
            </td>
          </tr>`
            : ''}

          ${inbox
            ? html`
          <!-- Call to action -->
          <tr>
            <td align="center" style="padding:30px 28px 4px">
              <a href="${inbox}" style="display:inline-block;padding:14px 28px;border-radius:999px;background:${RED};color:#ffffff;font:700 15px/20px ${FONT};text-decoration:none">Open the requests inbox</a>
            </td>
          </tr>`
            : ''}

          <!-- Footer -->
          <tr>
            <td style="padding:28px 28px 26px">
              <p style="margin:0;padding-top:18px;border-top:1px solid ${LINE};font:400 13px/20px ${FONT};color:${MUTED}">
                Reply to this email to answer ${submittedBy.name} directly.<br />
                Request ${request.id ?? ''} · sent from the SDGroup Marketing portal.
              </p>
            </td>
          </tr>
        </table>
        <p style="margin:16px 0 0;font:400 12px/18px ${FONT};color:#94a3b8">SDGroup Marketing · Domino's Franchise Portal — Québec · 514-826-6217</p>
      </td>
    </tr>
  </table>
</body>
</html>`,
    };
  }
}
