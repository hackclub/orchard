import { InstanceConfigService } from '../instance-config/instance-config.service';
import { EMAIL } from '../instance-config/instance-config.sections';
import { Injectable } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { SentMessageInfo, Transporter } from 'nodemailer';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { DARK_MODE_HEAD } from './dark-mode';
import { otpTokenHeader } from './otp-token';
import { fillTemplate } from './render-template';
import {
  notificationText,
  organizationAddedText,
  organizationInviteText,
  otpText,
  projectInviteText,
  workspaceInviteText
} from './plain-text';

export interface OrganizationAddedEmailData {
  recipientEmail: string;
  recipientName: string;
  organizationName: string;
}

export interface OrganizationInviteEmailData {
  recipientEmail: string;
  recipientName: string;
  organizationName: string;
  inviterName: string;
  role: string;
  loginUrl: string;
}

export interface ProjectInviteEmailData {
  recipientEmail: string;
  recipientName: string;
  organizationName: string;
  projectName: string;
  inviterName: string;
  role: string;
  loginUrl: string;
}

export interface WorkspaceInviteEmailData {
  recipientEmail: string;
  recipientName: string;
  workspaceName: string;
  organizationName: string;
  inviterName: string;
  role: string;
  inviteUrl: string;
}

export interface OtpEmailData {
  recipientEmail: string;
  otpCode: string;
  expiryMinutes: number;
}

export interface NotificationEmailData {
  recipients: string[];
  subject: string;
  title: string;
  body: string;
  contextLine: string;
  ctaUrl: string;
}

export function smtpFailureMessage(
  error: { code?: string; message?: string; responseCode?: number } | null | undefined,
  host: string,
  port: number
): string {
  const code = error?.code ?? '';
  const text = error?.message ?? '';
  if (code === 'EDNS' || /ENOTFOUND|EAI_AGAIN/.test(text)) return `Could not find ${host}.`;
  if (code === 'EAUTH' || error?.responseCode === 535) {
    return 'The server refused the username or password.';
  }
  if (/ECONNREFUSED/.test(text)) return `${host} refused the connection on port ${port}.`;
  if (code === 'ETIMEDOUT' || /timeout/i.test(text)) {
    return `No answer from ${host} on port ${port} after 10 seconds. Check the port and any firewall.`;
  }
  return text || "Couldn't send the test email.";
}

@Injectable()
export class EmailService {
  private mailer: Transporter | null = null;

  private syncedAt = -1;

  private readonly frontendUrl: string;

  private readonly templatesDir: string;

  constructor(
    private readonly config: InstanceConfigService,
    private readonly prisma: PrismaService
  ) {
    this.frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
    this.templatesDir = path.join(__dirname, 'templates');
  }

  /**
   * The transport is rebuilt whenever instance config changes, so saving SMTP
   * settings in the admin UI takes effect without a restart. Built lazily
   * rather than in the constructor for the same reason: at construction time
   * the stored config has not been read yet.
   */
  private sync(): void {
    const generation = this.config.generation;
    if (this.syncedAt === generation) return;
    this.syncedAt = generation;

    const host = this.config.value(EMAIL, 'host');
    if (!host) {
      this.mailer = null;
      return;
    }
    this.mailer = nodemailer.createTransport({
      host,
      port: parseInt(this.config.value(EMAIL, 'port') || '587', 10),
      secure: this.config.value(EMAIL, 'secure') === 'true',
      auth: {
        user: this.config.value(EMAIL, 'user') ?? undefined,
        pass: this.config.value(EMAIL, 'pass') ?? undefined
      }
    });
  }

  private get transporter(): Transporter | null {
    this.sync();
    return this.mailer;
  }

  private get fromEmail(): string {
    return this.config.value(EMAIL, 'from') || 'noreply@example.com';
  }

  private get fromName(): string {
    return this.config.value(EMAIL, 'fromName') || 'Orchard';
  }

  isConfigured(): boolean {
    return this.transporter !== null;
  }

  static filled(values: Record<string, string | null | undefined>): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(values)) {
      const trimmed = String(value ?? '').trim();
      if (trimmed) out[key] = trimmed;
    }
    return out;
  }

  async sendTestEmail(
    values: Record<string, string | null | undefined>,
    to: string
  ): Promise<{ ok: boolean; message?: string }> {
    const host = (values.host || '').trim();
    if (!host) return { ok: false, message: 'Enter the SMTP host first.' };
    if (!to.includes('@')) return { ok: false, message: 'Enter an address to send the test to.' };

    const port = parseInt(values.port || '587', 10);
    const transport = nodemailer.createTransport({
      host,
      port,
      secure: values.secure === 'true' || port === 465,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
      auth: values.user ? { user: values.user, pass: values.pass ?? undefined } : undefined
    });
    try {
      await transport.sendMail({
        from: `"${values.fromName || 'Orchard'}" <${values.from || 'noreply@example.com'}>`,
        to,
        subject: 'Orchard test email',
        text: 'Your Orchard instance can send email.'
      });
      return { ok: true };
    } catch (error: any) {
      return { ok: false, message: smtpFailureMessage(error, host, port) };
    } finally {
      transport.close();
    }
  }

  private escapeHtml(value: string): string {
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  private async renderTemplate(
    templateName: string,
    variables: Record<string, string>
  ): Promise<string> {
    const templatePath = path.join(this.templatesDir, `${templateName}.mjml`);
    let mjmlContent = fs.readFileSync(templatePath, 'utf-8');

    const assetBaseUrl = (process.env.EMAIL_ASSET_BASE_URL || 'https://orchard.my').replace(
      /\/$/,
      ''
    );
    const { output, unresolved } = fillTemplate(mjmlContent, {
      ...Object.fromEntries(
        Object.entries(variables).map(([key, value]) => [key, this.escapeHtml(value)])
      ),
      assetBaseUrl
    });
    if (unresolved.length > 0) {
      console.warn(
        `Email template ${templateName} left ${unresolved.join(', ')} unfilled; the recipient would see the raw marker`
      );
    }
    mjmlContent = output.replace('</mj-head>', `${DARK_MODE_HEAD}</mj-head>`);

    const mjml2html = (await import('mjml')).default;
    const { html, errors } = await mjml2html(mjmlContent);
    if (errors.length > 0) {
      console.warn(`MJML warnings for ${templateName}:`, errors);
    }
    return html;
  }

  async plainTextRecipients(addresses: string[]): Promise<Set<string>> {
    if (addresses.length === 0) return new Set();
    try {
      const users = await this.prisma.user.findMany({
        where: {
          plainTextEmail: true,
          OR: addresses.map((address) => ({ email: { equals: address, mode: 'insensitive' } }))
        },
        select: { email: true }
      });
      const wanted = new Set(users.map((u) => u.email.toLowerCase()));
      return new Set(addresses.filter((a) => wanted.has(a.toLowerCase())));
    } catch (error) {
      console.warn('[EmailService] Could not read plain text email preferences:', error);
      return new Set();
    }
  }

  private async send(message: {
    to: string[];
    subject: string;
    html: () => Promise<string>;
    text: string;
    headers?: Record<string, string>;
  }): Promise<SentMessageInfo[]> {
    const plain = await this.plainTextRecipients(message.to);
    const htmlTo = message.to.filter((address) => !plain.has(address));
    const textTo = message.to.filter((address) => plain.has(address));
    const from = `"${this.fromName}" <${this.fromEmail}>`;
    const sent: SentMessageInfo[] = [];
    if (htmlTo.length > 0) {
      sent.push(
        await this.transporter!.sendMail({
          from,
          to: htmlTo.join(', '),
          subject: message.subject,
          html: await message.html(),
          text: message.text,
          headers: message.headers
        })
      );
    }
    if (textTo.length > 0) {
      sent.push(
        await this.transporter!.sendMail({
          from,
          to: textTo.join(', '),
          subject: message.subject,
          text: message.text,
          headers: message.headers
        })
      );
    }
    return sent;
  }

  private describe(sent: SentMessageInfo[]): string {
    return sent.map((info) => `messageId=${info.messageId} response="${info.response}"`).join('; ');
  }

  async sendNotificationEmail(data: NotificationEmailData): Promise<boolean> {
    if (!this.isConfigured()) {
      console.warn('Email service not configured. Skipping notification email.');
      return false;
    }

    try {
      await this.send({
        to: data.recipients,
        subject: data.subject,
        html: () =>
          this.renderTemplate('notification', {
            title: data.title,
            body: data.body,
            contextLine: data.contextLine,
            ctaUrl: data.ctaUrl,
            frontendUrl: this.frontendUrl
          }),
        text: notificationText(data)
      });
      return true;
    } catch (error) {
      console.error('[EmailService] Failed to send notification email:', error);
      return false;
    }
  }

  async sendOrganizationInviteEmail(data: OrganizationInviteEmailData): Promise<boolean> {
    if (!this.isConfigured()) {
      console.warn('Email service not configured. Skipping organization invite email.');
      return false;
    }

    const role = capitalize(data.role);
    const subject = `You've been invited to join ${data.organizationName} on Orchard`;
    console.log(
      `[EmailService] Sending organization invite email to=${oneLine(data.recipientEmail)} from="${this.fromName}" <${this.fromEmail}> subject="${oneLine(subject)}"`
    );

    try {
      const sent = await this.send({
        to: [data.recipientEmail],
        subject,
        html: () =>
          this.renderTemplate('organization-invite', {
            recipientEmail: data.recipientEmail,
            recipientName: data.recipientName,
            organizationName: data.organizationName,
            inviterName: data.inviterName,
            role,
            loginUrl: data.loginUrl,
            frontendUrl: this.frontendUrl
          }),
        text: organizationInviteText({ ...data, role })
      });
      console.log(
        `[EmailService] Organization invite email sent successfully ${this.describe(sent)}`
      );
      return true;
    } catch (error) {
      console.error('[EmailService] Failed to send organization invite email:', error);
      return false;
    }
  }

  async sendOrganizationAddedEmail(data: OrganizationAddedEmailData): Promise<boolean> {
    if (!this.isConfigured()) return false;

    try {
      await this.send({
        to: [data.recipientEmail],
        subject: `${data.organizationName} added you on Orchard`,
        html: () =>
          this.renderTemplate('organization-added', {
            recipientEmail: data.recipientEmail,
            recipientName: data.recipientName,
            organizationName: data.organizationName,
            frontendUrl: this.frontendUrl
          }),
        text: organizationAddedText({ ...data, frontendUrl: this.frontendUrl })
      });
      return true;
    } catch (error) {
      console.error('[EmailService] Failed to send organization added email:', error);
      return false;
    }
  }

  async sendProjectInviteEmail(data: ProjectInviteEmailData): Promise<boolean> {
    if (!this.isConfigured()) {
      console.warn('Email service not configured. Skipping project invite email.');
      return false;
    }

    const role = capitalize(data.role);
    const subject = `You've been invited to ${data.projectName} on Orchard`;
    console.log(
      `[EmailService] Sending project invite email to=${oneLine(data.recipientEmail)} from="${this.fromName}" <${this.fromEmail}> subject="${oneLine(subject)}"`
    );

    try {
      const sent = await this.send({
        to: [data.recipientEmail],
        subject,
        html: () =>
          this.renderTemplate('project-invite', {
            recipientEmail: data.recipientEmail,
            recipientName: data.recipientName,
            organizationName: data.organizationName,
            projectName: data.projectName,
            inviterName: data.inviterName,
            role,
            loginUrl: data.loginUrl,
            frontendUrl: this.frontendUrl
          }),
        text: projectInviteText({ ...data, role })
      });
      console.log(`[EmailService] Project invite email sent successfully ${this.describe(sent)}`);
      return true;
    } catch (error) {
      console.error('[EmailService] Failed to send project invite email:', error);
      return false;
    }
  }

  async sendWorkspaceInviteEmail(data: WorkspaceInviteEmailData): Promise<boolean> {
    if (!this.isConfigured()) {
      console.warn('Email service not configured. Skipping workspace invite email.');
      return false;
    }

    const role = capitalize(data.role);
    const subject = `You've been invited to ${data.workspaceName}`;
    console.log(
      `[EmailService] Sending workspace invite email to=${oneLine(data.recipientEmail)} from="${this.fromName}" <${this.fromEmail}> subject="${oneLine(subject)}"`
    );

    try {
      const sent = await this.send({
        to: [data.recipientEmail],
        subject,
        html: () =>
          this.renderTemplate('workspace-invite', {
            recipientEmail: data.recipientEmail,
            recipientName: data.recipientName,
            workspaceName: data.workspaceName,
            organizationName: data.organizationName,
            inviterName: data.inviterName,
            role,
            inviteUrl: data.inviteUrl,
            frontendUrl: this.frontendUrl
          }),
        text: workspaceInviteText({ ...data, role })
      });
      console.log(`[EmailService] Workspace invite email sent successfully ${this.describe(sent)}`);
      return true;
    } catch (error) {
      console.error('[EmailService] Failed to send workspace invite email:', error);
      return false;
    }
  }

  async sendOtpEmail(data: OtpEmailData): Promise<boolean> {
    if (!this.isConfigured()) {
      console.warn('Email service not configured. Skipping OTP email.');
      if (process.env.NODE_ENV !== 'production') {
        console.log(`[DEV] OTP code for ${oneLine(data.recipientEmail)}: ${data.otpCode}`);
      }
      return false;
    }

    console.log(
      `[EmailService] Sending OTP email to=${oneLine(data.recipientEmail)} from="${this.fromName}" <${this.fromEmail}>`
    );

    try {
      const sent = await this.send({
        to: [data.recipientEmail],
        subject: 'Your Orchard sign-in code',
        html: () =>
          this.renderTemplate('otp', {
            recipientEmail: data.recipientEmail,
            otpCode: data.otpCode,
            expiryMinutes: String(data.expiryMinutes),
            frontendUrl: this.frontendUrl
          }),
        text: otpText(data),
        headers: otpHeaders(data.otpCode, this.frontendUrl)
      });
      console.log(`[EmailService] OTP email sent successfully ${this.describe(sent)}`);
      return true;
    } catch (error) {
      console.error('[EmailService] Failed to send OTP email:', error);
      return false;
    }
  }
}

function capitalize(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function otpHeaders(code: string, frontendUrl: string): Record<string, string> | undefined {
  const value = otpTokenHeader(code, frontendUrl);
  return value ? { 'OTP-Token': value } : undefined;
}

function oneLine(value: unknown): string {
  return String(value).replace(/\n|\r/g, '');
}
