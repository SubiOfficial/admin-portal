import { Inject, Injectable, Logger } from '@nestjs/common';
import * as https from 'https';
import { SETTINGS, WebApiSettings } from '../config/settings';

interface SendMailOptions {
  to: string;
  subject: string;
  html: string;
}

function httpsPost(url: string, body: string, headers: Record<string, string>): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const req = https.request(
      {
        hostname: parsed.hostname, port: 443, path: parsed.pathname + parsed.search, method: 'POST',
        headers: { 'Content-Length': Buffer.byteLength(body), ...headers },
      },
      (res) => { let data = ''; res.on('data', (c) => (data += c)); res.on('end', () => resolve({ status: res.statusCode ?? 500, body: data })); },
    );
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private cachedToken: { token: string; expiresAt: number } | null = null;

  constructor(@Inject(SETTINGS) private readonly settings: WebApiSettings) {
    const azure = settings.azure;
    if (azure && settings.graphSenderEmail) {
      this.logger.log(`Email via Microsoft Graph API (sender: ${settings.graphSenderEmail})`);
    } else if (!azure) {
      this.logger.warn('Azure not configured — invitation emails will be logged but not sent.');
    } else {
      this.logger.warn('GRAPH_SENDER_EMAIL not set — invitation emails will be logged but not sent.');
    }
  }

  private async getAccessToken(): Promise<string> {
    if (this.cachedToken && this.cachedToken.expiresAt > Date.now() + 60_000) {
      return this.cachedToken.token;
    }

    const azure = this.settings.azure!;
    const clientId = this.settings.graphClientId ?? azure.clientId;
    const tokenUrl = `https://login.microsoftonline.com/${azure.tenantId}/oauth2/v2.0/token`;
    const body = new URLSearchParams({
      client_id: clientId,
      client_secret: azure.clientSecret ?? '',
      scope: 'https://graph.microsoft.com/.default',
      grant_type: 'client_credentials',
    }).toString();

    const res = await httpsPost(tokenUrl, body, { 'Content-Type': 'application/x-www-form-urlencoded' });
    const data = JSON.parse(res.body);

    if (!data.access_token) {
      throw new Error(`Graph token request failed: ${data.error_description ?? data.error ?? res.body}`);
    }

    this.cachedToken = {
      token: data.access_token,
      expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
    };
    return this.cachedToken.token;
  }

  async sendMail(options: SendMailOptions): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const azure = this.settings.azure;
    const senderEmail = this.settings.graphSenderEmail;

    if (!azure || !senderEmail) {
      this.logger.log(`[EMAIL NOT SENT — Graph API not configured] To: ${options.to}, Subject: ${options.subject}`);
      return { success: true, messageId: 'graph-not-configured' };
    }

    try {
      const token = await this.getAccessToken();

      const graphPayload = JSON.stringify({
        message: {
          subject: options.subject,
          body: { contentType: 'HTML', content: options.html },
          toRecipients: [{ emailAddress: { address: options.to } }],
        },
        saveToSentItems: false,
      });

      const graphUrl = `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(senderEmail)}/sendMail`;
      const res = await httpsPost(graphUrl, graphPayload, {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      });

      if (res.status === 202 || res.status === 200) {
        this.logger.log(`Email sent to ${options.to} via Graph API (sender: ${senderEmail})`);
        return { success: true, messageId: `graph-${Date.now()}` };
      }

      const errBody = res.body ? JSON.parse(res.body) : {};
      const errMsg = errBody?.error?.message ?? `HTTP ${res.status}`;
      this.logger.error(`Graph API sendMail failed: ${errMsg}`);
      return { success: false, error: errMsg };
    } catch (err: any) {
      this.logger.error(`Email to ${options.to} failed: ${err.message}`);
      return { success: false, error: err.message };
    }
  }

  buildInvitationEmail(params: {
    orgName: string;
    inviterName: string;
    role: string;
    acceptUrl: string;
    expiresAt: Date;
    message?: string | null;
    menuPermissions: string[];
  }): { subject: string; html: string } {
    const { orgName, inviterName, role, acceptUrl, expiresAt, message, menuPermissions } = params;
    const expiryStr = expiresAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const roleName = role.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\B\w+/g, (m) => m.toLowerCase());

    const menuList = menuPermissions.length > 0
      ? `<div style="margin:16px 0;padding:12px 16px;background:#f8f9fa;border-radius:8px;border-left:3px solid #5BB517">
           <p style="margin:0 0 8px;font-size:13px;font-weight:600;color:#333">Your assigned access:</p>
           <p style="margin:0;font-size:13px;color:#555">${menuPermissions.join(' · ')}</p>
         </div>`
      : '';

    const customMessage = message
      ? `<div style="margin:16px 0;padding:12px 16px;background:#fff8e1;border-radius:8px;border-left:3px solid #f9a825">
           <p style="margin:0;font-size:13px;color:#555;font-style:italic">"${message}"</p>
           <p style="margin:4px 0 0;font-size:12px;color:#888">— ${inviterName}</p>
         </div>`
      : '';

    const subject = `You've been invited to join ${orgName}`;

    const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f3f0;font-family:'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif">
  <div style="max-width:560px;margin:40px auto;background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 12px rgba(0,0,0,0.08)">
    <!-- Header -->
    <div style="background:linear-gradient(135deg,#1A5C57 0%,#2a7a74 100%);padding:32px 36px;text-align:center">
      <div style="display:inline-flex;align-items:center;gap:10px">
        <svg width="32" height="32" viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg">
          <polygon points="30,2 55,17 55,43 30,58 5,43 5,17" fill="none" stroke="#5BB517" stroke-width="3"/>
          <polygon points="30,10 48,20 48,40 30,50 12,40 12,20" fill="none" stroke="#00D4D4" stroke-width="2"/>
          <text x="30" y="38" text-anchor="middle" fill="#fff" font-size="18" font-weight="700" font-family="Arial">A</text>
        </svg>
        <span style="color:#ffffff;font-size:22px;font-weight:700;letter-spacing:0.5px">AiQMate</span>
      </div>
    </div>

    <!-- Body -->
    <div style="padding:32px 36px">
      <h1 style="margin:0 0 8px;font-size:22px;font-weight:700;color:#1A1D23">You're invited!</h1>
      <p style="margin:0 0 20px;font-size:15px;color:#555;line-height:1.6">
        <strong>${inviterName}</strong> has invited you to join <strong>${orgName}</strong> as a <strong>${roleName}</strong>.
      </p>

      ${customMessage}
      ${menuList}

      <!-- CTA Button -->
      <div style="text-align:center;margin:28px 0">
        <a href="${acceptUrl}" style="display:inline-block;padding:14px 40px;background:#1A5C57;color:#ffffff;text-decoration:none;border-radius:8px;font-size:16px;font-weight:600;letter-spacing:0.3px">
          Accept Invitation
        </a>
      </div>

      <div style="border-top:1px solid #eee;padding-top:16px;margin-top:16px">
        <p style="margin:0 0 4px;font-size:12px;color:#888">
          <strong>Expires:</strong> ${expiryStr}
        </p>
        <p style="margin:0;font-size:12px;color:#888">
          If you were not expecting this invitation, you can safely ignore this email.
        </p>
      </div>

      <div style="margin-top:16px;padding:10px 14px;background:#f8f9fa;border-radius:6px">
        <p style="margin:0;font-size:11px;color:#999;word-break:break-all">
          Or copy this link: ${acceptUrl}
        </p>
      </div>
    </div>

    <!-- Footer -->
    <div style="background:#f9f8f5;padding:20px 36px;text-align:center;border-top:1px solid #eee">
      <p style="margin:0;font-size:12px;color:#999">
        Powered by <strong>AiQMate</strong> · San-Tech America
      </p>
    </div>
  </div>
</body>
</html>`;

    return { subject, html };
  }
}
