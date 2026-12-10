import { tx, type Locale } from '../i18n/shared';

/*
 * Email HTML can't use the app's CSS tokens (mail clients ignore custom properties and
 * external stylesheets), so these templates inline hex values that match the BoardUI
 * light theme: accent blue-500/600, neutral text and surfaces.
 */
const COLORS = {
  page: '#f5f5f5',
  card: '#ffffff',
  border: '#e5e5e5',
  text: '#171717',
  muted: '#737373',
  accent: '#2b7fff',
  accentDark: '#155dfc',
  inset: '#fafafa',
};

export type RenderedEmail = { subject: string; html: string; text: string };

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] ?? char
  ));
}

type Row = { label: string; value: string; strong?: boolean };

type LayoutInput = {
  locale: Locale;
  appUrl: string;
  preheader: string;
  heading: string;
  /** Paragraphs of plain text; escaped here. */
  paragraphs: string[];
  rows?: Row[];
  cta?: { label: string; url: string };
};

function renderLayout(input: LayoutInput): { html: string; text: string } {
  const { locale, appUrl } = input;
  const settingsUrl = `${appUrl}/app/profile`;

  const paragraphs = input.paragraphs
    .map((paragraph) => `<p style="margin:0 0 14px">${escapeHtml(paragraph)}</p>`)
    .join('');

  const rows = input.rows?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 4px;background:${COLORS.inset};border:1px solid ${COLORS.border};border-radius:16px">
        ${input.rows
          .map(
            (row, index) => `<tr>
              <td style="padding:12px 16px;font-size:14px;color:${COLORS.muted};${index > 0 ? `border-top:1px solid ${COLORS.border};` : ''}">${escapeHtml(row.label)}</td>
              <td align="right" style="padding:12px 16px;font-size:15px;color:${COLORS.text};${row.strong ? 'font-weight:700;' : 'font-weight:500;'}${index > 0 ? `border-top:1px solid ${COLORS.border};` : ''}">${escapeHtml(row.value)}</td>
            </tr>`,
          )
          .join('')}
      </table>`
    : '';

  const cta = input.cta
    ? `<p style="margin:24px 0 0"><a href="${escapeHtml(input.cta.url)}" style="display:inline-block;background:${COLORS.accent};background-image:linear-gradient(180deg,${COLORS.accent},${COLORS.accentDark});color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:12px;font-weight:600;font-size:15px">${escapeHtml(input.cta.label)}</a></p>`
    : '';

  const footer = tx(
    locale,
    'You get these emails because you use Split2.',
    'Recibes estos correos porque usas Split2.',
  );
  const manage = tx(locale, 'Turn off email notifications', 'Desactivar avisos por correo');

  const html = `<!doctype html>
<html lang="${locale}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(input.heading)}</title></head>
<body style="margin:0;padding:0;background:${COLORS.page};font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;color:${COLORS.text}">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(input.preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
        <tr><td style="padding:0 4px 16px">
          <a href="${escapeHtml(appUrl)}" style="text-decoration:none;color:${COLORS.text};font-weight:700;font-size:16px">
            <span style="display:inline-block;width:28px;height:28px;line-height:28px;text-align:center;border-radius:8px;background:${COLORS.accent};color:#ffffff;font-size:12px;vertical-align:middle">S2</span>
            <span style="vertical-align:middle;margin-left:6px">Split2</span>
          </a>
        </td></tr>
        <tr><td style="background:${COLORS.card};border:1px solid ${COLORS.border};border-radius:24px;padding:28px;font-size:15px;line-height:1.55">
          <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;font-weight:600">${escapeHtml(input.heading)}</h1>
          ${paragraphs}
          ${rows}
          ${cta}
        </td></tr>
        <tr><td style="padding:16px 4px;font-size:12px;line-height:1.5;color:${COLORS.muted}">
          ${escapeHtml(footer)} <a href="${escapeHtml(settingsUrl)}" style="color:${COLORS.muted}">${escapeHtml(manage)}</a>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const text = [
    input.heading,
    '',
    ...input.paragraphs,
    ...(input.rows?.length ? ['', ...input.rows.map((row) => `${row.label}: ${row.value}`)] : []),
    ...(input.cta ? ['', `${input.cta.label}: ${input.cta.url}`] : []),
    '',
    '—',
    `${footer} ${manage}: ${settingsUrl}`,
  ].join('\n');

  return { html, text };
}

/* ------------------------------------------------------------------------------------------ */

export function expenseCreatedEmail(input: {
  locale: Locale;
  appUrl: string;
  actorName: string;
  groupName: string;
  expenseTitle: string;
  total: string;
  paidByName: string;
  recipientPaid: boolean;
  /** Formatted share for the recipient, or null when they have no share (yet). */
  share: string | null;
  hasUnassignedItems: boolean;
  expenseUrl: string;
}): RenderedEmail {
  const { locale } = input;
  const subject = tx(
    locale,
    `${input.actorName} added “${input.expenseTitle}” in ${input.groupName}`,
    `${input.actorName} agregó “${input.expenseTitle}” en ${input.groupName}`,
  );

  const paragraphs = [
    tx(
      locale,
      `${input.actorName} added a new expense to ${input.groupName}.`,
      `${input.actorName} agregó un gasto nuevo en ${input.groupName}.`,
    ),
  ];
  if (input.hasUnassignedItems) {
    paragraphs.push(
      tx(
        locale,
        'Some items on this receipt are still unclaimed. Open it and claim yours so the split is right.',
        'Todavía hay artículos sin asignar en este ticket. Entra y reclama los tuyos para que la cuenta salga bien.',
      ),
    );
  }

  const rows: Row[] = [
    { label: tx(locale, 'Total', 'Total'), value: input.total },
    {
      label: tx(locale, 'Paid by', 'Pagó'),
      value: input.recipientPaid ? tx(locale, 'You', 'Tú') : input.paidByName,
    },
  ];
  if (input.share) {
    rows.push({ label: tx(locale, 'Your share', 'Tu parte'), value: input.share, strong: true });
  }

  const preheader = input.share
    ? tx(locale, `Your share: ${input.share}`, `Tu parte: ${input.share}`)
    : tx(locale, `Total: ${input.total}`, `Total: ${input.total}`);

  return {
    subject,
    ...renderLayout({
      locale,
      appUrl: input.appUrl,
      preheader,
      heading: input.expenseTitle,
      paragraphs,
      rows,
      cta: {
        label: input.hasUnassignedItems
          ? tx(locale, 'Claim my items', 'Reclamar mis artículos')
          : tx(locale, 'View expense', 'Ver gasto'),
        url: input.expenseUrl,
      },
    }),
  };
}

export function settlementRecordedEmail(input: {
  locale: Locale;
  appUrl: string;
  /** Whether the recipient is the one who received the money. */
  recipientIsReceiver: boolean;
  actorName: string;
  /** The other side of the payment, from the recipient's point of view. */
  counterpartName: string;
  groupName: string;
  amount: string;
  note: string | null;
  groupUrl: string;
}): RenderedEmail {
  const { locale } = input;
  const subject = input.recipientIsReceiver
    ? tx(
      locale,
      `${input.counterpartName} paid you ${input.amount}`,
      `${input.counterpartName} te pagó ${input.amount}`,
    )
    : tx(
      locale,
      `Your payment of ${input.amount} to ${input.counterpartName} was recorded`,
      `Se registró tu pago de ${input.amount} a ${input.counterpartName}`,
    );

  const paragraphs = [
    input.recipientIsReceiver
      ? tx(
        locale,
        `${input.actorName} recorded a payment of ${input.amount} from ${input.counterpartName} to you in ${input.groupName}.`,
        `${input.actorName} registró un pago de ${input.amount} de ${input.counterpartName} para ti en ${input.groupName}.`,
      )
      : tx(
        locale,
        `${input.actorName} recorded your payment of ${input.amount} to ${input.counterpartName} in ${input.groupName}.`,
        `${input.actorName} registró tu pago de ${input.amount} a ${input.counterpartName} en ${input.groupName}.`,
      ),
    tx(
      locale,
      'Balances in the group are already updated. If this looks wrong, let them know.',
      'Los balances del grupo ya están actualizados. Si algo no cuadra, avísale.',
    ),
  ];

  const rows: Row[] = [
    { label: tx(locale, 'Amount', 'Monto'), value: input.amount, strong: true },
    { label: tx(locale, 'Group', 'Grupo'), value: input.groupName },
  ];
  if (input.note) {
    rows.push({ label: tx(locale, 'Note', 'Nota'), value: input.note });
  }

  return {
    subject,
    ...renderLayout({
      locale,
      appUrl: input.appUrl,
      preheader: subject,
      heading: input.recipientIsReceiver
        ? tx(locale, 'You got paid', 'Te pagaron')
        : tx(locale, 'Payment recorded', 'Pago registrado'),
      paragraphs,
      rows,
      cta: { label: tx(locale, 'View group', 'Ver grupo'), url: input.groupUrl },
    }),
  };
}

export function friendRequestEmail(input: {
  locale: Locale;
  appUrl: string;
  requesterName: string;
}): RenderedEmail {
  const { locale } = input;
  const subject = tx(
    locale,
    `${input.requesterName} sent you a friend request`,
    `${input.requesterName} te envió una solicitud de amistad`,
  );

  return {
    subject,
    ...renderLayout({
      locale,
      appUrl: input.appUrl,
      preheader: subject,
      heading: tx(locale, 'New friend request', 'Nueva solicitud de amistad'),
      paragraphs: [
        tx(
          locale,
          `${input.requesterName} wants to add you as a friend on Split2. Friends can add each other to groups in one tap.`,
          `${input.requesterName} quiere agregarte como amigo en Split2. Los amigos pueden agregarse a grupos con un toque.`,
        ),
      ],
      cta: { label: tx(locale, 'Review request', 'Ver solicitud'), url: `${input.appUrl}/app/friends` },
    }),
  };
}

export function friendAcceptedEmail(input: {
  locale: Locale;
  appUrl: string;
  accepterName: string;
}): RenderedEmail {
  const { locale } = input;
  const subject = tx(
    locale,
    `${input.accepterName} accepted your friend request`,
    `${input.accepterName} aceptó tu solicitud de amistad`,
  );

  return {
    subject,
    ...renderLayout({
      locale,
      appUrl: input.appUrl,
      preheader: subject,
      heading: tx(locale, 'You are now friends', 'Ya son amigos'),
      paragraphs: [
        tx(
          locale,
          `${input.accepterName} accepted your request. You can now add them to your groups.`,
          `${input.accepterName} aceptó tu solicitud. Ya puedes agregarle a tus grupos.`,
        ),
      ],
      cta: { label: tx(locale, 'Create a group', 'Crear un grupo'), url: `${input.appUrl}/app/groups/new` },
    }),
  };
}

export function balanceReminderEmail(input: {
  locale: Locale;
  appUrl: string;
  senderName: string;
  groupName: string;
  amount: string;
  settleUrl: string;
}): RenderedEmail {
  const { locale } = input;
  const subject = tx(
    locale,
    `Reminder: you owe ${input.senderName} ${input.amount}`,
    `Recordatorio: le debes ${input.amount} a ${input.senderName}`,
  );

  return {
    subject,
    ...renderLayout({
      locale,
      appUrl: input.appUrl,
      preheader: tx(
        locale,
        `${input.senderName} sent you a friendly reminder from ${input.groupName}.`,
        `${input.senderName} te mandó un recordatorio amistoso desde ${input.groupName}.`,
      ),
      heading: tx(locale, 'Friendly reminder', 'Recordatorio amistoso'),
      paragraphs: [
        tx(
          locale,
          `${input.senderName} reminds you that, according to the balances in ${input.groupName}, you owe them ${input.amount}.`,
          `${input.senderName} te recuerda que, según los balances de ${input.groupName}, le debes ${input.amount}.`,
        ),
        tx(
          locale,
          'Once you pay, record it in Split2 so the group stays up to date.',
          'Cuando le pagues, regístralo en Split2 para que el grupo quede al día.',
        ),
      ],
      rows: [
        { label: tx(locale, 'You owe', 'Debes'), value: input.amount, strong: true },
        { label: tx(locale, 'To', 'A'), value: input.senderName },
        { label: tx(locale, 'Group', 'Grupo'), value: input.groupName },
      ],
      cta: { label: tx(locale, 'Record payment', 'Registrar pago'), url: input.settleUrl },
    }),
  };
}
