import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

export interface SendMailPayload {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

export interface MailSendResult {
  success: boolean;
  attempts: number;
  messageId?: string;
  error?: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;
  private readonly fromAddress: string;
  private readonly adminEmail: string;
  private readonly maxRetries: number;
  private readonly configured: boolean;

  constructor(private readonly configService: ConfigService) {
    const host = this.configService.get<string>('SMTP_HOST', '').trim();
    const port = Number(this.configService.get<string>('SMTP_PORT', '587'));
    const secure = this.configService.get<string>('SMTP_SECURE', 'false') === 'true';
    const user = this.configService.get<string>('SMTP_USER', '').trim();
    const pass = this.configService.get<string>('SMTP_PASS', '').trim();

    const fromName = this.configService.get<string>('SMTP_FROM_NAME', 'Rindra Léon Portfolio');
    const fromEmail = this.configService.get<string>('SMTP_FROM_EMAIL', 'no-reply@rindraleon.dev');
    this.fromAddress = `"${fromName}" <${fromEmail}>`;
    this.adminEmail = this.configService.get<string>(
      'CONTACT_ADMIN_EMAIL',
      'rindra.leon@gmail.com',
    );
    this.maxRetries = Math.max(1, Number(this.configService.get<string>('SMTP_MAX_RETRIES', '3')));

    this.configured = Boolean(host);
    if (this.configured) {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: user ? { user, pass } : undefined,
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 15_000,
      });
    } else {
      this.transporter = null;
    }
  }

  isConfigured(): boolean {
    return this.configured;
  }

  getAdminEmail(): string {
    return this.adminEmail;
  }

  async sendWithRetry(payload: SendMailPayload): Promise<MailSendResult> {
    if (!this.transporter) {
      return {
        success: false,
        attempts: 1,
        error: 'Serveur SMTP non configuré dans les variables d’environnement du backend.',
      };
    }

    let lastError = 'Erreur SMTP inconnue';
    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        const info = (await this.transporter.sendMail({
          from: this.fromAddress,
          to: payload.to,
          replyTo: payload.replyTo,
          subject: payload.subject,
          html: payload.html,
          text: payload.text,
        })) as { messageId?: string };

        return {
          success: true,
          attempts: attempt,
          messageId: info.messageId,
        };
      } catch (error) {
        lastError = error instanceof Error ? error.message : String(error);
        this.logger.warn(
          `Échec envoi SMTP (tentative ${attempt}/${this.maxRetries}): ${lastError}`,
        );
        if (attempt < this.maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, attempt * 500));
        }
      }
    }

    return {
      success: false,
      attempts: this.maxRetries,
      error: lastError,
    };
  }

  buildAdminNotification(data: {
    name: string;
    email: string;
    subject: string;
    message: string;
    phone?: string;
    company?: string;
  }): SendMailPayload {
    const safeSubject = data.subject || 'Nouveau message depuis le portfolio';
    return {
      to: this.adminEmail,
      replyTo: data.email,
      subject: `[Portfolio] ${safeSubject} — ${data.name}`,
      text: `Nouveau message de ${data.name} (${data.email})\n${data.phone ? `Téléphone: ${data.phone}\n` : ''}${data.company ? `Organisation: ${data.company}\n` : ''}\nMessage:\n${data.message}`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;background:#0a0a0a;color:#e5e2e1;padding:32px;border-radius:12px;">
          <div style="border-left:3px solid #22c55e;padding-left:16px;margin-bottom:24px;">
            <p style="margin:0;font-size:12px;text-transform:uppercase;letter-spacing:0.15em;color:#4ade80;">Nouveau message Portfolio</p>
            <h2 style="margin:6px 0 0;color:#ffffff;">${this.escapeHtml(safeSubject)}</h2>
          </div>
          <p style="margin:0 0 8px;"><strong>Expéditeur :</strong> ${this.escapeHtml(data.name)} (&lt;${this.escapeHtml(data.email)}&gt;)</p>
          ${data.phone ? `<p style="margin:0 0 8px;"><strong>Téléphone :</strong> ${this.escapeHtml(data.phone)}</p>` : ''}
          ${data.company ? `<p style="margin:0 0 16px;"><strong>Organisation :</strong> ${this.escapeHtml(data.company)}</p>` : ''}
          <div style="background:#141414;border:1px solid #262626;border-radius:8px;padding:18px;white-space:pre-wrap;line-height:1.6;">
            ${this.escapeHtml(data.message)}
          </div>
        </div>
      `,
    };
  }

  buildVisitorConfirmation(data: {
    name: string;
    email: string;
    subject: string;
  }): SendMailPayload {
    return {
      to: data.email,
      subject: 'Confirmation de réception de votre message — Rindra Léon',
      text: `Bonjour ${data.name},\n\nMerci pour votre message concernant "${data.subject || 'votre projet'}". Je l’ai bien reçu et je vous répondrai dans les plus brefs délais.\n\nCordialement,\nRindra Léon`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;background:#0a0a0a;color:#e5e2e1;padding:32px;border-radius:12px;">
          <p style="font-size:12px;text-transform:uppercase;letter-spacing:0.15em;color:#4ade80;margin:0 0 10px;">Rindra Léon — Portfolio</p>
          <h2 style="color:#ffffff;margin:0 0 16px;">Merci pour votre message, ${this.escapeHtml(data.name)}.</h2>
          <p style="line-height:1.6;color:#a1a1aa;">Votre demande concernant <strong style="color:#ffffff;">${this.escapeHtml(data.subject || 'votre projet')}</strong> a bien été enregistrée. Je reviendrai vers vous très prochainement.</p>
          <hr style="border:none;border-top:1px solid #262626;margin:24px 0;" />
          <p style="font-size:12px;color:#71717a;margin:0;">Ceci est un accusé de réception automatique envoyé par le portfolio de Rindra Léon.</p>
        </div>
      `,
    };
  }

  buildAdminReply(data: {
    name: string;
    email: string;
    originalSubject: string;
    replyMessage: string;
  }): SendMailPayload {
    return {
      to: data.email,
      replyTo: this.adminEmail,
      subject: `Re: ${data.originalSubject || 'Votre message sur le portfolio'}`,
      text: `Bonjour ${data.name},\n\n${data.replyMessage}\n\nCordialement,\nRindra Léon`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;background:#0a0a0a;color:#e5e2e1;padding:32px;border-radius:12px;">
          <p style="font-size:12px;text-transform:uppercase;letter-spacing:0.15em;color:#4ade80;margin:0 0 12px;">Réponse de Rindra Léon</p>
          <p style="margin:0 0 16px;">Bonjour ${this.escapeHtml(data.name)},</p>
          <div style="background:#141414;border:1px solid #262626;border-radius:8px;padding:18px;white-space:pre-wrap;line-height:1.6;">
            ${this.escapeHtml(data.replyMessage)}
          </div>
          <p style="margin:20px 0 0;color:#a1a1aa;">Cordialement,<br /><strong style="color:#ffffff;">Rindra Léon</strong></p>
        </div>
      `,
    };
  }

  buildPasswordResetEmail(data: {
    name: string;
    email: string;
    resetUrl: string;
    expiresMinutes: number;
  }): SendMailPayload {
    return {
      to: data.email,
      subject: 'Réinitialisation de votre mot de passe — Back-office Portfolio',
      text: `Bonjour ${data.name},\n\nUne demande de réinitialisation de mot de passe a été effectuée pour votre compte administrateur.\n\nCliquez sur ce lien (valide ${data.expiresMinutes} minutes) :\n${data.resetUrl}\n\nSi vous n'êtes pas à l'origine de cette demande, vous pouvez ignorer cet email.`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;background:#0a0a0a;color:#e5e2e1;padding:32px;border-radius:12px;">
          <p style="font-size:12px;text-transform:uppercase;letter-spacing:0.15em;color:#4ade80;margin:0 0 12px;">Sécurité Back-office</p>
          <h2 style="color:#ffffff;margin:0 0 14px;">Réinitialisation du mot de passe</h2>
          <p style="line-height:1.6;color:#a1a1aa;">Bonjour ${this.escapeHtml(data.name)}, utilisez le bouton ci-dessous pour définir un nouveau mot de passe. Ce lien expire dans <strong style="color:#ffffff;">${data.expiresMinutes} minutes</strong>.</p>
          <p style="margin:24px 0;">
            <a href="${this.escapeHtml(data.resetUrl)}" style="display:inline-block;background:#22c55e;color:#08090a;font-weight:700;text-decoration:none;padding:12px 24px;border-radius:10px;">
              Réinitialiser mon mot de passe
            </a>
          </p>
          <p style="font-size:12px;color:#71717a;word-break:break-all;">Lien direct : ${this.escapeHtml(data.resetUrl)}</p>
        </div>
      `,
    };
  }

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}
