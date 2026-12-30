export interface SendKiboEmailInput {
  to: string | string[];
  subject: string;
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  replyTo?: string;
}

export interface SendKiboEmailResult {
  ok: boolean;
  id?: string;
  skipped?: boolean;
  error?: string;
}

function renderKiboEmailHtml(params: {
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
}): string {
  const ctaBlock =
    params.ctaLabel && params.ctaUrl
      ? `<div style="margin:24px 0 8px;">
           <a href="${params.ctaUrl}" style="display:inline-block;background:#05D69E;color:#0A1628;font-weight:700;font-size:14px;text-decoration:none;padding:12px 22px;border-radius:10px;">
             ${params.ctaLabel}
           </a>
         </div>`
      : '';

  return `<!doctype html>
<html lang="es">
  <body style="margin:0;padding:0;background:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F1E36;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:28px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="background:#0A1628;padding:22px 28px;border-bottom:2px solid #05D69E;">
                <span style="color:#FFFFFF;font-size:20px;font-weight:800;letter-spacing:0.08em;">KIBO</span>
                <span style="color:#05D69E;font-size:12px;font-weight:600;margin-left:10px;">kibovenezuela.com</span>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <h1 style="margin:0 0 14px;font-size:20px;line-height:1.3;color:#0F1E36;">${params.heading}</h1>
                <div style="font-size:14px;line-height:1.6;color:#334155;">
                  ${params.bodyHtml}
                </div>
                ${ctaBlock}
              </td>
            </tr>
            <tr>
              <td style="background:#F8FAFC;padding:16px 28px;border-top:1px solid #E2E8F0;font-size:12px;color:#64748B;">
                KIBO Venezuela · Alquiler de vehículos entre particulares
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

/**
 * Sends a branded transactional email via Resend REST API.
 * Safe no-op (non-throwing) if RESEND_API_KEY is missing or delivery fails,
 * so primary DB/payment flows never break on email transport errors.
 */
export async function sendKiboEmail(
  input: SendKiboEmailInput
): Promise<SendKiboEmailResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { ok: false, skipped: true, error: 'RESEND_API_KEY not configured' };
  }

  const from =
    process.env.RESEND_FROM_EMAIL?.trim() || 'KIBO <noreply@kibovenezuela.com>';
  const to = Array.isArray(input.to) ? input.to.filter(Boolean) : [input.to];
  if (to.length === 0) {
    return { ok: false, skipped: true, error: 'No recipient email provided' };
  }

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to,
        subject: input.subject,
        html: renderKiboEmailHtml({
          heading: input.heading,
          bodyHtml: input.bodyHtml,
          ctaLabel: input.ctaLabel,
          ctaUrl: input.ctaUrl,
        }),
        ...(input.replyTo ? { reply_to: input.replyTo } : {}),
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        ok: false,
        error: `Resend ${res.status}: ${errText || res.statusText}`,
      };
    }

    const data = (await res.json().catch(() => ({}))) as { id?: string };
    return { ok: true, id: data.id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Resend request failed',
    };
  }
}

/**
 * Looks up a user's email from Supabase Auth using an admin client and sends a branded KIBO email.
 */
export async function sendKiboNotificationEmail(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  adminClient: any,
  params: {
    userId: string;
    subject: string;
    heading: string;
    message: string;
    ctaLabel?: string;
    ctaPath?: string;
  }
): Promise<SendKiboEmailResult> {
  try {
    const { data, error } = await adminClient.auth.admin.getUserById(params.userId);
    const email = data?.user?.email;
    if (error || !email) {
      return { ok: false, skipped: true, error: 'Recipient email not found' };
    }
    const baseUrl =
      process.env.NEXT_PUBLIC_WEB_URL?.replace(/\/$/, '') ||
      'https://kibovenezuela.com';
    const ctaUrl = params.ctaPath
      ? `${baseUrl}${params.ctaPath.startsWith('/') ? params.ctaPath : `/${params.ctaPath}`}`
      : undefined;

    return sendKiboEmail({
      to: email,
      subject: params.subject,
      heading: params.heading,
      bodyHtml: `<p style="margin:0;">${params.message}</p>`,
      ctaLabel: params.ctaLabel,
      ctaUrl,
    });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Notification email failed',
    };
  }
}
