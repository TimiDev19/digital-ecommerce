import { money, optionsText, type OrderDeliveryDetails, type OrderEmailLine } from './order-format';

type Receipt = {
  title: string;
  intro: string;
  orderId: string;
  items: OrderEmailLine[];
  total: number;
  currency: string;
  delivery?: OrderDeliveryDetails | null;
};

// Email clients ignore most stylesheets, so styles are inline and shared through these constants.
const COLOR = {
  red: '#e2030a',
  button: '#c90209',
  maroon: '#5a0c0d',
  blush: '#fbf4f2',
  panel: '#fbf0ef',
  border: '#f1dedd',
  text: '#2b1516',
};

const CAPTION = `font-size:11px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;color:${COLOR.button}`;
const CELL = `padding:16px 0;border-top:1px solid ${COLOR.border};vertical-align:top;word-break:break-word;overflow-wrap:anywhere`;
const TOTAL_CELL = 'font-weight:bold';

const MOBILE_STYLES =
  '@media only screen and (max-width:480px){' +
  '.pad{padding-left:20px!important;padding-right:20px!important}' +
  '.head{font-size:25px!important;line-height:31px!important}' +
  '}';

const escapeHtml = (value: unknown) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!,
  );

function logoUrl() {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/+$/, '');
  return `${siteUrl}/email-logo.png`;
}

function itemRow(item: OrderEmailLine, currency: string) {
  const details = [item.category, ...optionsText(item.options)].filter(Boolean).map(escapeHtml).join('<br>');
  return `
    <tr>
      <td style="${CELL};padding-right:10px">
        <strong>${escapeHtml(item.name)}</strong>
        <div style="font-size:13px;line-height:20px;color:#7a6262">${details}</div>
        <div style="font-size:13px;margin-top:4px">${escapeHtml(item.quantity)} × ${escapeHtml(money(item.unitAmount, currency))}</div>
      </td>
      <td align="right" style="${CELL};font-weight:bold">${escapeHtml(money(item.unitAmount * item.quantity, currency))}</td>
    </tr>`;
}

function itemsTable({ items, total, currency }: Receipt) {
  return `
    <table width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;font-size:15px;line-height:22px">
      <tr>
        <th scope="col" align="left" width="60%" style="${CAPTION};padding-bottom:9px">Order details</th>
        <th scope="col" align="right" style="${CAPTION};padding-bottom:9px">Amount</th>
      </tr>
      ${items.map((item) => itemRow(item, currency)).join('')}
      <tr bgcolor="${COLOR.maroon}" style="color:#ffffff">
        <td style="padding:16px 12px;${TOTAL_CELL}">Total paid</td>
        <td align="right" style="padding:16px 12px 16px 0;${TOTAL_CELL};overflow-wrap:anywhere">${escapeHtml(money(total, currency))}</td>
      </tr>
    </table>`;
}

function deliverySection(d?: OrderDeliveryDetails | null) {
  const address = [d?.address, d?.apartment, d?.city, d?.state, d?.zipCode, d?.country].filter(Boolean).join(', ');
  const fields = [
    ['Recipient', d?.receiverName],
    ['Sender', d?.sender],
    ['Sender WhatsApp', d?.senderWhatsappNumber],
    ['Recipient WhatsApp', d?.receiverWhatsappNumber || d?.whatsappNumber],
    ['Address', address],
    ['Gift note', d?.note],
  ].filter(([, value]) => value);

  if (!fields.length) return '';

  const paragraphs = fields
    .map(([label, value]) => {
      const text = escapeHtml(value).replace(/\r?\n/g, '<br>');
      return `<p style="margin:9px 0;word-break:break-word"><strong>${label}</strong><br>${text}</p>`;
    })
    .join('');

  return `<h2 style="font-size:20px;color:${COLOR.maroon};margin:30px 0 12px">Gift delivery</h2>${paragraphs}`;
}

export function renderReceipt(receipt: Receipt) {
  const { title, intro, orderId, total, currency, delivery } = receipt;
  const preview = `Payment received · ${escapeHtml(money(total, currency))} · Order ${escapeHtml(orderId.slice(0, 8).toUpperCase())}`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <style>${MOBILE_STYLES}</style>
</head>
<body style="margin:0;background:${COLOR.blush};color:${COLOR.text};font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:23px">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${preview}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${COLOR.blush}"><tr><td align="center" style="padding:28px 12px">
  <!--[if mso]><table role="presentation" width="600"><tr><td><![endif]-->
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="max-width:600px;text-align:left;table-layout:fixed;border-radius:18px;overflow:hidden;color:${COLOR.text}">

    <!-- Header -->
    <tr><td height="6" bgcolor="${COLOR.red}" style="font-size:0;line-height:0">&nbsp;</td></tr>
    <tr><td align="center" style="padding:28px 20px 8px">
      <img src="${escapeHtml(logoUrl())}" width="120" alt="StephGifts" style="display:block;border:0;color:${COLOR.maroon};font:bold 26px Arial">
    </td></tr>
    <tr><td align="center" class="pad" style="padding:18px 40px 24px">
      <div style="${CAPTION}">Payment received</div>
      <h1 class="head" style="margin:10px 0 14px;font-size:30px;line-height:37px;color:${COLOR.maroon}">${escapeHtml(title)}</h1>
      <p style="margin:0;color:#5d4a4a;word-break:break-word">${escapeHtml(intro)}</p>
    </td></tr>

    <!-- Order -->
    <tr><td class="pad" style="padding:0 40px 34px;overflow-wrap:anywhere">
      <div style="background:${COLOR.panel};border-radius:12px;padding:14px 16px;margin-bottom:24px;font-size:13px;line-height:19px;word-break:break-all">
        Order reference<br><strong style="color:${COLOR.maroon}">${escapeHtml(orderId)}</strong>
      </div>
      ${itemsTable(receipt)}
      ${deliverySection(delivery)}
    </td></tr>

    <!-- Footer -->
    <tr><td align="center" bgcolor="${COLOR.maroon}" class="pad" style="padding:24px 36px;color:#f7dcdc;font-size:13px;line-height:21px">
      <strong style="color:#ffffff">StephGifts</strong><br>
      <em>Delivering Love Worldwide and Keeping You Connected</em><br><br>
      Keep this receipt for your records.
    </td></tr>

  </table>
  <!--[if mso]></td></tr></table><![endif]-->
  </td></tr></table>
</body>
</html>`;
}
