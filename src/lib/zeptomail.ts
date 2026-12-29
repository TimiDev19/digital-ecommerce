// ZeptoMail is Zoho's transactional email service. Used when ORDER_EMAIL_PROVIDER=zeptomail.
const DEFAULT_URL = 'https://cpaas.zoho.com/v1.1/email';

export async function sendWithZeptoMail(email: { to: string; subject: string; html: string; text: string }) {
  // Accept the key with or without the "Zoho-enczapikey" prefix.
  const key = process.env.ZEPTOMAIL_API_KEY?.trim().replace(/^Zoho-enczapikey\s+/i, '');
  const from = process.env.ZEPTOMAIL_FROM_EMAIL?.trim();
  const url = process.env.ZEPTOMAIL_API_URL?.trim() || DEFAULT_URL;
  if (!key || !from) throw new Error('Missing ZeptoMail server settings.');

  const response = await fetch(url, {
    method: 'POST',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
    headers: {
      Authorization: `Zoho-enczapikey ${key}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      from: { address: from, name: 'StephGifts' },
      to: [{ email_address: { address: email.to } }],
      subject: email.subject,
      htmlbody: email.html,
      textbody: email.text,
    }),
  });

  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const code = result?.error?.code ? ` ${result.error.code}` : '';
    throw new Error(`ZeptoMail returned HTTP ${response.status}${code}`);
  }
  return result?.request_id ? String(result.request_id) : null;
}
