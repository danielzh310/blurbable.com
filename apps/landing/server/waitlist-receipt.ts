import { siteDetails, waitlistCopy } from '../src/app/siteDetails.js';

export function renderConfirmation(confirm: string, unsubscribe: string) {
  const subject = 'confirm your email for the blurbable beta';
  const next =
    'confirm within 24 hours to join the free waitlist and get beta emails.';
  const footer =
    'didn’t request this? ignore this email and you won’t be added.';
  const text = [
    subject + '.',
    next,
    confirm,
    footer,
    'unsubscribe:',
    unsubscribe,
  ].join('\n\n');
  const html = template(
    subject,
    'one more step.',
    next,
    footer + ` <a href="${unsubscribe}" style="color:#0a4b39;">unsubscribe</a>`,
    `<a href="${confirm}" style="display:block;margin-top:24px;border-radius:8px;padding:13px 16px;background-color:#0a4b39;color:#fff;text-decoration:none;text-align:center;font-weight:600;">review request</a>`,
  );
  return { subject, text, html, confirm, unsubscribe };
}

export function renderPreview() {
  const subject = 'blurbable beta email preview';
  const text =
    'delivery test only. no confirmation is needed and no membership was activated.';
  return {
    subject,
    text,
    html: template(subject, 'your test arrived.', text, 'blurbable'),
  };
}

export function renderReceipt(unsubscribe: string) {
  const subject = 'you’re on the blurbable beta waitlist';
  const next =
    'we’ll email you an install link or an invite code when it’s your turn.';
  const byEmail = unsubscribe.startsWith('mailto:');
  const action = byEmail ? 'unsubscribe by email' : 'unsubscribe';
  const text = [
    subject + '.',
    next,
    byEmail
      ? `to unsubscribe, reply with “unsubscribe” to ${siteDetails.contactEmail}.`
      : 'didn’t sign up or changed your mind? unsubscribe here:',
    ...(byEmail ? [] : [unsubscribe]),
  ].join('\n\n');

  const html = template(
    subject,
    waitlistCopy.title,
    next,
    `didn’t sign up or changed your mind?
     <a href="${unsubscribe}" style="color:#0a4b39;text-decoration:underline;white-space:nowrap;">${action}</a>`,
  );
  return { subject, text, html, unsubscribe };
}

export function renderRejoin(rejoin: string) {
  const subject = 'confirm your return to the blurbable waitlist';
  const next = 'confirm within 24 hours to get beta emails again.';
  const footer =
    'didn’t request this? ignore this email and you’ll stay unsubscribed.';
  const text = [subject + '.', next, rejoin, footer].join('\n\n');
  const html = template(
    subject,
    'rejoin the waitlist?',
    next,
    footer,
    `<a href="${rejoin}" style="display:block;margin-top:24px;border-radius:8px;padding:13px 16px;background-color:#0a4b39;color:#fff;text-decoration:none;text-align:center;font-weight:600;">review request</a>`,
  );
  return { subject, text, html, rejoin };
}

// All text is project copy, never form input. Only signed URLs go in links.
function template(
  subject: string,
  title: string,
  next: string,
  footer: string,
  button = '',
) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${subject}</title>
  <style>
    @media only screen and (max-width: 480px) {
      .outer { padding: 16px 10px !important; }
      .content { padding: 24px 22px 28px !important; }
      .foot { padding: 18px 22px !important; }
      h1 { font-size: 26px !important; line-height: 32px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#f3f9f7;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#f3f9f7">
    <tr><td align="center" class="outer" style="padding:40px 18px;">
      <!--[if mso]><table role="presentation" width="504" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff"
        style="max-width:504px;border:1px solid #dfebe6;border-radius:20px;border-spacing:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
        <tr><td class="content" style="padding:32px 36px 36px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
            <tr>
              <td valign="middle" style="font-size:23px;line-height:28px;letter-spacing:-1.1px;font-weight:750;color:#0a4b39;">blurbable</td>
              <td align="right" aria-hidden="true" width="68">
                <table role="presentation" width="64" cellspacing="0" cellpadding="0" border="0">
                  <tr><td align="left">
                    <div style="width:40px;height:23px;line-height:23px;font-size:1px;background-color:#cbece1;border-radius:12px 12px 12px 3px;">&nbsp;</div>
                  </td></tr>
                  <tr><td align="right" style="padding-top:3px;">
                    <div style="width:46px;line-height:26px;text-align:center;background-color:#0a4b39;color:#ffffff;font-size:14px;letter-spacing:2px;border-radius:13px 13px 3px 13px;">&#8226;&#8226;&#8226;</div>
                  </td></tr>
                </table>
              </td>
            </tr>
          </table>
          <h1 style="margin:32px 0 12px;font-size:30px;line-height:36px;letter-spacing:-0.9px;font-weight:600;color:#153d31;">${title}</h1>
          <p style="margin:0;font-size:17px;line-height:26px;color:#425e54;">${next}</p>
          ${button}
        </td></tr>
        <tr><td class="foot" bgcolor="#f8fbfa" style="padding:20px 36px;border-radius:0 0 20px 20px;font-size:14px;line-height:22px;color:#51685e;">
          ${footer}
        </td></tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td></tr>
  </table>
</body>
</html>`;
}
