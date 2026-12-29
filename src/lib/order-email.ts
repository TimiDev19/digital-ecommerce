import { money, optionsText, type OrderDeliveryDetails, type OrderEmailLine } from './order-format';
import { renderReceipt } from './receipt-template';
import { sendWithZeptoMail } from './zeptomail';

export type { OrderDeliveryDetails, OrderEmailLine };

type OrderEmailInput = {
  orderId: string;
  customerEmail: string;
  merchantEmail: string;
  items: OrderEmailLine[];
  total: number;
  currency: string;
  delivery?: OrderDeliveryDetails | null;
};

// Plain-text versions, for email apps that do not show HTML.
function itemLines({ items, currency }: OrderEmailInput) {
  return items
    .map((item) => {
      const summary = `${item.name} × ${item.quantity} — ${money(item.unitAmount * item.quantity, currency)}`;
      return [summary, ...optionsText(item.options)].join('\n');
    })
    .join('\n');
}

const fullAddress = (d: OrderDeliveryDetails) =>
  `${d.address}${d.apartment ? `, ${d.apartment}` : ''}, ${d.city}, ${d.state} ${d.zipCode}, ${d.country}`;

function contactLines(d: OrderDeliveryDetails) {
  const receiverNumber = d.receiverWhatsappNumber || d.whatsappNumber;
  let lines = '';
  if (d.senderWhatsappNumber) lines += `\nYour WhatsApp: ${d.senderWhatsappNumber}`;
  if (receiverNumber) lines += `\nReceiver’s number: ${receiverNumber}`;
  return lines;
}

function customerText(input: OrderEmailInput) {
  const d = input.delivery;
  const delivery = d ? `\nDelivery: ${d.receiverName}, ${fullAddress(d)}${contactLines(d)}` : '';
  return [
    'Your StephGifts order is confirmed.',
    `Order reference: ${input.orderId}`,
    itemLines(input),
    `Total paid: ${money(input.total, input.currency)}${delivery}`,
  ].join('\n');
}

function merchantText(input: OrderEmailInput) {
  const d = input.delivery;
  const delivery = d
    ? `\n\nGift delivery\nReceiver: ${d.receiverName}\nSender: ${d.sender}${contactLines(d)}` +
      `\nAddress: ${fullAddress(d)}${d.note ? `\nNote: ${d.note}` : ''}`
    : '';
  return [
    `Paid order ${input.orderId}`,
    `Registered customer email: ${input.customerEmail}`,
    itemLines(input),
    `Total: ${money(input.total, input.currency)}${delivery}`,
  ].join('\n');
}

export function buildOrderEmails(input: OrderEmailInput) {
  const reference = input.orderId.slice(0, 8).toUpperCase();
  return [
    {
      kind: 'customer_confirmation' as const,
      recipient: input.customerEmail,
      subject: `Order confirmed · ${reference}`,
      html: renderReceipt({
        ...input,
        title: 'Your order is confirmed',
        intro: 'Thank you for choosing StephGifts. We’ve received your payment and listed your order details below.',
      }),
      text: customerText(input),
    },
    {
      kind: 'merchant_summary' as const,
      recipient: input.merchantEmail,
      subject: `Paid order received · ${reference}`,
      html: renderReceipt({
        ...input,
        title: 'New paid order',
        intro: `Review the details below before fulfillment. Customer email: ${input.customerEmail}.`,
      }),
      text: merchantText(input),
    },
  ];
}

// Set ORDER_EMAIL_PROVIDER=zoho only after adding all ZOHO_* secrets on the server.
// Authorize ZohoMail.messages.CREATE for the sending mailbox.
let access: { token: string; until: number } | undefined;
let refreshing: Promise<string> | undefined;

async function zohoSend(to: string, subject: string, html: string) {
  const env = process.env;
  const region = env.ZOHO_REGION || 'com';
  if (!['com', 'eu', 'in', 'com.au', 'jp', 'ca', 'sa'].includes(region)) throw new Error('Unsupported Zoho region.');
  const from = env.ZOHO_FROM_EMAIL?.trim(),
    account = env.ZOHO_ACCOUNT_ID;
  const client_id = env.ZOHO_CLIENT_ID,
    client_secret = env.ZOHO_CLIENT_SECRET,
    refresh_token = env.ZOHO_REFRESH_TOKEN;
  if (!account || !/^\d+$/.test(account) || !client_id || !client_secret || !refresh_token || !from)
    throw new Error('Missing Zoho Mail server settings.');
  if (![from, to].every((v) => /^[^\s@,;<>]+@[^\s@,;<>]+$/.test(v)) || /[\r\n]/.test(subject))
    throw new Error('Invalid mail address or subject.');
  const accounts = region === 'ca' ? 'accounts.zohocloud.ca' : 'accounts.zoho.' + region;
  const mail = region === 'ca' ? 'mail.zohocloud.ca' : 'mail.zoho.' + region;
  if (!access || access.until <= Date.now()) {
    const body = new URLSearchParams({ client_id, client_secret, refresh_token, grant_type: 'refresh_token' });
    refreshing ??= fetch('https://' + accounts + '/oauth/v2/token', {
      method: 'POST',
      body,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(7000),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || typeof data?.access_token !== 'string' || !data.access_token)
          throw new Error('Zoho authorization failed. Check region and credentials.');
        const token: string = data.access_token;
        access = {
          token,
          until: Date.now() + Math.max(0, Math.min(3600, Number(data.expires_in) || 3600) - 120) * 1000,
        };
        return token;
      })
      .finally(() => {
        refreshing = undefined;
      });
  }
  const token = refreshing ? await refreshing : access?.token;
  if (!token) throw new Error('Zoho token unavailable.');
  const res = await fetch('https://' + mail + '/api/accounts/' + account + '/messages', {
    method: 'POST',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
    headers: { Authorization: 'Zoho-oauthtoken ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fromAddress: from,
      toAddress: to,
      subject,
      content: html,
      mailFormat: 'html',
      encoding: 'UTF-8',
    }),
  });
  if (res.status === 401) access = undefined;
  if (!res.ok) throw new Error('Zoho Mail returned HTTP ' + res.status);
  const result = await res.json();
  if (Number(result?.status?.code) !== 200 || !result.data || result.data.errorCode)
    throw new Error('Zoho Mail did not confirm acceptance.');
  return result.data.messageId ? String(result.data.messageId) : null;
}

export async function sendTransactionalEmail(input: {
  kind: 'merchant_summary' | 'customer_confirmation';
  to: string;
  subject: string;
  html: string;
  text: string;
}) {
  const provider = process.env.ORDER_EMAIL_PROVIDER?.trim().toLowerCase() || 'emailjs';
  if (provider === 'zeptomail') return sendWithZeptoMail(input);
  if (provider === 'zoho') return zohoSend(input.to, input.subject, input.html);
  if (provider !== 'emailjs') throw new Error('Unsupported order email provider.');
  const serviceId = process.env.EMAILJS_SERVICE_ID;
  const templateId =
    input.kind === 'merchant_summary'
      ? process.env.EMAILJS_MERCHANT_TEMPLATE_ID
      : process.env.EMAILJS_CUSTOMER_TEMPLATE_ID;
  const publicKey = process.env.EMAILJS_PUBLIC_KEY;
  const privateKey = process.env.EMAILJS_PRIVATE_KEY;
  if (!serviceId || !templateId || !publicKey || !privateKey)
    throw new Error(
      `Order email is not configured. Set EMAILJS_SERVICE_ID, EMAILJS_${input.kind === 'merchant_summary' ? 'MERCHANT' : 'CUSTOMER'}_TEMPLATE_ID, EMAILJS_PUBLIC_KEY, and EMAILJS_PRIVATE_KEY.`,
    );
  const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service_id: serviceId,
      template_id: templateId,
      user_id: publicKey,
      accessToken: privateKey,
      template_params: {
        to_email: input.to,
        subject: input.subject,
        html_content: input.html,
        text_content: input.text,
      },
    }),
  });
  const result = await response.text();
  if (!response.ok) throw new Error(result || `EmailJS returned ${response.status}.`);
  return null;
}
