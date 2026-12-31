export interface SendKiboEmailInput {
  to: string | string[];
  subject: string;
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  replyTo?: string;
  preheader?: string;
  badge?: string;
  details?: Array<{ label: string; value: string }>;
}

export interface SendKiboEmailResult {
  ok: boolean;
  id?: string;
  skipped?: boolean;
  error?: string;
}

function getEmailAssetBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_WEB_URL?.trim().replace(/\/$/, '');
  if (configured && configured.startsWith('https://')) {
    return configured;
  }
  return 'https://kibovenezuela.com';
}

export function renderKiboEmailHtml(params: {
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  preheader?: string;
  badge?: string;
  details?: Array<{ label: string; value: string }>;
}): string {
  const assetBaseUrl = getEmailAssetBaseUrl();
  const logoUrl = `${assetBaseUrl}/brand/kibo-logo-dark.png`;
  const preheaderText = params.preheader || params.heading;

  const badgeBlock = params.badge
    ? `<div style="margin:0 0 14px;">
         <span style="display:inline-block;background:#E6FBF5;color:#047857;border:1px solid #A7F3D0;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;padding:4px 10px;border-radius:999px;">
           ${params.badge}
         </span>
       </div>`
    : '';

  const detailsBlock =
    params.details && params.details.length > 0
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:20px 0 8px;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;">
           ${params.details
             .map(
               (row, idx) => `<tr>
                 <td style="padding:10px 14px;font-size:12px;color:#64748B;font-weight:600;${idx > 0 ? 'border-top:1px solid #E2E8F0;' : ''}">${row.label}</td>
                 <td align="right" style="padding:10px 14px;font-size:13px;color:#0F1E36;font-weight:700;${idx > 0 ? 'border-top:1px solid #E2E8F0;' : ''}">${row.value}</td>
               </tr>`
             )
             .join('')}
         </table>`
      : '';

  const ctaBlock =
    params.ctaLabel && params.ctaUrl
      ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:26px 0 8px;">
           <tr>
             <td align="center" bgcolor="#05D69E" style="border-radius:10px;">
               <a href="${params.ctaUrl}" target="_blank" style="display:inline-block;background:#05D69E;color:#0A1628;font-weight:800;font-size:14px;text-decoration:none;padding:13px 26px;border-radius:10px;">
                 ${params.ctaLabel} &rarr;
               </a>
             </td>
           </tr>
         </table>
         <p style="margin:12px 0 0;font-size:11px;line-height:1.5;color:#94A3B8;word-break:break-all;">
           Si el botón no funciona, copia y pega este enlace:<br />
           <a href="${params.ctaUrl}" style="color:#0284C7;text-decoration:underline;">${params.ctaUrl}</a>
         </p>`
      : '';

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${params.heading}</title>
  </head>
  <body style="margin:0;padding:0;background:#EEF2F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0F1E36;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">
      ${preheaderText}
    </div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#EEF2F6;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#FFFFFF;border:1px solid #DCE3EC;border-radius:18px;overflow:hidden;box-shadow:0 12px 32px rgba(10,22,40,0.08);">
            <tr>
              <td style="background:#0A1628;padding:24px 32px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  <tr>
                    <td align="left" valign="middle">
                      <a href="${assetBaseUrl}" target="_blank" style="text-decoration:none;">
                        <img src="${logoUrl}" alt="KIBO" width="136" height="68" style="display:block;border:0;outline:none;height:auto;max-width:136px;" />
                      </a>
                    </td>
                    <td align="right" valign="middle">
                      <span style="display:inline-block;background:rgba(5,214,158,0.14);border:1px solid rgba(5,214,158,0.35);color:#05D69E;font-size:11px;font-weight:700;letter-spacing:0.05em;padding:5px 11px;border-radius:999px;">
                        kibovenezuela.com
                      </span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="height:4px;background:linear-gradient(90deg,#05D69E 0%,#00B4D8 100%);font-size:0;line-height:0;">&nbsp;</td>
            </tr>
            <tr>
              <td style="padding:32px 32px 28px;">
                ${badgeBlock}
                <h1 style="margin:0 0 14px;font-size:22px;font-weight:800;line-height:1.3;color:#0A1628;letter-spacing:-0.01em;">
                  ${params.heading}
                </h1>
                <div style="font-size:15px;line-height:1.65;color:#334155;">
                  ${params.bodyHtml}
                </div>
                ${detailsBlock}
                ${ctaBlock}
              </td>
            </tr>
            <tr>
              <td style="background:#F8FAFC;padding:20px 32px;border-top:1px solid #E2E8F0;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  <tr>
                    <td style="font-size:12px;line-height:1.6;color:#64748B;">
                      <strong style="color:#0F1E36;">KIBO Venezuela</strong> · Alquiler de vehículos entre particulares
                      <br />
                      <a href="${assetBaseUrl}/explorar" style="color:#0284C7;text-decoration:none;">Explorar vehículos</a>
                      &nbsp;·&nbsp;
                      <a href="${assetBaseUrl}/perfil" style="color:#0284C7;text-decoration:none;">Mi perfil</a>
                      &nbsp;·&nbsp;
                      <a href="${assetBaseUrl}/como-funciona" style="color:#0284C7;text-decoration:none;">Cómo funciona</a>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding-top:10px;font-size:11px;color:#94A3B8;">
                      Este es un correo automático enviado por KIBO. Por favor no respondas directamente si no se indica soporte.
                    </td>
                  </tr>
                </table>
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
          preheader: input.preheader,
          badge: input.badge,
          details: input.details,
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
    badge?: string;
    details?: Array<{ label: string; value: string }>;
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
      badge: params.badge ?? 'Notificación KIBO',
      details: params.details,
    });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Notification email failed',
    };
  }
}
