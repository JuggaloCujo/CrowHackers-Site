import { createHash, timingSafeEqual } from 'node:crypto';

const sender = 'Draven | CrowHackers <draven@crowhackers.com>';

function reply(status, message) {
  return Response.json({ message }, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

function digest(value) {
  return createHash('sha256').update(value).digest();
}

export async function POST(request) {
  const { RESEND_API_KEY, CROW_TEST_TOKEN, CROW_TEST_EMAIL } = process.env;
  const authorization = request.headers.get('authorization') ?? '';

  if (!CROW_TEST_TOKEN || CROW_TEST_TOKEN.length < 32 ||
      !timingSafeEqual(digest(authorization), digest('Bearer ' + CROW_TEST_TOKEN))) {
    return reply(404, 'Not found.');
  }

  if (!RESEND_API_KEY || !CROW_TEST_EMAIL) {
    return reply(503, 'The email test is not configured.');
  }

  try {
    const result = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + RESEND_API_KEY,
        'Content-Type': 'application/json',
        'Idempotency-Key': 'crowhackers/email-smoke/' + digest(CROW_TEST_TOKEN).toString('hex'),
      },
      body: JSON.stringify({
        from: sender,
        to: [CROW_TEST_EMAIL],
        reply_to: 'draven@crowhackers.com',
        subject: 'CrowHackers delivery test',
        text: 'Draven checking in. This tests the sender for your CrowHackers guide delivery. No payment was taken. If you received this, the crows are officially on the wire.',
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (result.ok) {
      return reply(200, 'Resend accepted the test email.');
    }
  } catch {
    return reply(502, 'The email service could not be reached.');
  }

  return reply(502, 'The email service rejected the test request.');
}
