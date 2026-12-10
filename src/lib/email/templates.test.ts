import { describe, expect, it } from 'vitest';
import {
  balanceReminderEmail,
  escapeHtml,
  expenseCreatedEmail,
  settlementRecordedEmail,
} from './templates';

const appUrl = 'https://split.example.com';

describe('email templates', () => {
  it('escapes user-provided text in the HTML', () => {
    const email = expenseCreatedEmail({
      locale: 'en',
      appUrl,
      actorName: '<script>alert(1)</script>',
      groupName: 'Trip',
      expenseTitle: 'Tacos & "beer"',
      total: '$30.00',
      paidByName: 'Ana',
      recipientPaid: false,
      share: '$10.00',
      hasUnassignedItems: false,
      expenseUrl: `${appUrl}/app/groups/g/expenses/e`,
    });

    expect(email.html).not.toContain('<script>');
    expect(email.html).toContain('&lt;script&gt;');
    expect(email.html).toContain('Tacos &amp; &quot;beer&quot;');
    expect(email.text).toContain('Your share: $10.00');
    expect(escapeHtml(`'`)).toBe('&#39;');
  });

  it('writes in the recipient language', () => {
    const email = expenseCreatedEmail({
      locale: 'es',
      appUrl,
      actorName: 'Ana',
      groupName: 'Viaje',
      expenseTitle: 'Cena',
      total: '$450.00',
      paidByName: 'Ana',
      recipientPaid: false,
      share: '$150.00',
      hasUnassignedItems: true,
      expenseUrl: `${appUrl}/app/groups/g/expenses/e`,
    });

    expect(email.subject).toBe('Ana agregó “Cena” en Viaje');
    expect(email.text).toContain('Tu parte: $150.00');
    expect(email.text).toContain('Reclamar mis artículos');
  });

  it('frames a settlement from the recipient side', () => {
    const forReceiver = settlementRecordedEmail({
      locale: 'en',
      appUrl,
      recipientIsReceiver: true,
      actorName: 'Luis',
      counterpartName: 'Luis',
      groupName: 'Home',
      amount: '$20.00',
      note: null,
      groupUrl: `${appUrl}/app/groups/g`,
    });
    const forPayer = settlementRecordedEmail({
      locale: 'en',
      appUrl,
      recipientIsReceiver: false,
      actorName: 'Ana',
      counterpartName: 'Ana',
      groupName: 'Home',
      amount: '$20.00',
      note: 'Cash',
      groupUrl: `${appUrl}/app/groups/g`,
    });

    expect(forReceiver.subject).toBe('Luis paid you $20.00');
    expect(forPayer.subject).toBe('Your payment of $20.00 to Ana was recorded');
    expect(forPayer.text).toContain('Note: Cash');
  });

  it('links a reminder to the settle-up form and the email settings', () => {
    const email = balanceReminderEmail({
      locale: 'es',
      appUrl,
      senderName: 'Luis',
      groupName: 'Depa',
      amount: '$300.00',
      settleUrl: `${appUrl}/app/groups/g/settlements/new`,
    });

    expect(email.subject).toBe('Recordatorio: le debes $300.00 a Luis');
    expect(email.html).toContain(`${appUrl}/app/groups/g/settlements/new`);
    expect(email.html).toContain(`${appUrl}/app/profile`);
  });
});
