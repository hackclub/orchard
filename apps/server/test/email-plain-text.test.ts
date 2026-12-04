import 'reflect-metadata';
import test from 'node:test';
import assert from 'node:assert/strict';
import { EmailService } from '../src/email/email.service';
import { otpText, projectInviteText } from '../src/email/plain-text';
import { otpTokenHeader } from '../src/email/otp-token';

function service(plainTextEmails: string[]) {
  const sent: Array<Record<string, string | undefined>> = [];
  const lookups: unknown[] = [];
  const prisma = {
    user: {
      findMany: async (args: any) => {
        lookups.push(args);
        const asked: string[] = args.where.OR.map((c: any) => c.email.equals.toLowerCase());
        return plainTextEmails
          .filter((email) => asked.includes(email.toLowerCase()))
          .map((email) => ({ email }));
      }
    }
  };
  const svc = new EmailService({ generation: 0, value: () => null } as any, prisma as any);
  (svc as any).mailer = { sendMail: async (m: any) => (sent.push(m), { messageId: 'm' }) };
  (svc as any).syncedAt = 0;
  return { svc, sent, lookups };
}

test('a recipient who chose plain text gets text and no html', async () => {
  const { svc, sent } = service(['Plain@Example.com']);
  assert.equal(
    await svc.sendOtpEmail({
      recipientEmail: 'plain@example.com',
      otpCode: '424242',
      expiryMinutes: 10
    }),
    true
  );
  assert.equal(sent.length, 1);
  assert.equal(sent[0].html, undefined);
  assert.match(sent[0].text!, /424242/);
  assert.match(sent[0].text!, /expires in 10 minutes/);
});

test('everyone else gets the html email with a plain text alternative', async () => {
  const { svc, sent } = service([]);
  await svc.sendOtpEmail({
    recipientEmail: 'fancy@example.com',
    otpCode: '424242',
    expiryMinutes: 10
  });
  assert.equal(sent.length, 1);
  assert.match(sent[0].text!, /424242/);
  assert.match(sent[0].html!, /424242/);
  assert.match(sent[0].html!, /prefers-color-scheme: dark/);
});

test('a notification to a mixed list is split by each address', async () => {
  const { svc, sent } = service(['plain@example.com']);
  await svc.sendNotificationEmail({
    recipients: ['fancy@example.com', 'plain@example.com', 'other@example.com'],
    subject: 'Build failed',
    title: 'Build failed',
    body: 'web failed to build.',
    contextLine: 'Project: telescreen',
    ctaUrl: 'https://orchard.example.com/x'
  });
  assert.equal(sent.length, 2);
  const html = sent.find((m) => m.html)!;
  const text = sent.find((m) => !m.html)!;
  assert.match(html.text!, /View in Orchard/);
  assert.equal(html.to, 'fancy@example.com, other@example.com');
  assert.equal(text.to, 'plain@example.com');
  assert.match(text.text!, /View in Orchard: https:\/\/orchard\.example\.com\/x/);
});

test('a failed preference lookup falls back to html instead of dropping the email', async () => {
  const { svc, sent } = service([]);
  (svc as any).prisma = {
    user: {
      findMany: async () => {
        throw new Error('db down');
      }
    }
  };
  assert.equal(
    await svc.sendOtpEmail({
      recipientEmail: 'a@example.com',
      otpCode: '111111',
      expiryMinutes: 10
    }),
    true
  );
  assert.ok(sent[0].html);
});

test('plain text bodies carry the values without html escaping or markers', () => {
  const text = projectInviteText({
    recipientEmail: 'sam@example.com',
    organizationName: 'R&D <Lab>',
    projectName: 'telescreen',
    inviterName: "O'Brien",
    role: 'Developer',
    loginUrl: 'https://orchard.example.com/login'
  });
  assert.match(text, /O'Brien invited you to collaborate on telescreen in R&D <Lab> on Orchard\./);
  assert.match(text, /Sign in: https:\/\/orchard\.example\.com\/login/);
  assert.doesNotMatch(text, /&amp;|&lt;|\{\{/);
});

test('the sign-in code leads the plain text so mail apps can find it', () => {
  const text = otpText({ recipientEmail: 'a@b.c', otpCode: '042424', expiryMinutes: 10 });
  assert.equal(text.split('\n')[0], 'Your Orchard sign-in code is 042424');
  assert.match(text, /expires in 10 minutes/);
});

test('sign-in emails carry an OTP-Token header bound to the dashboard origin', async () => {
  const { svc, sent } = service([]);
  (svc as any).frontendUrl = 'https://Orchard.Example.com:443/app/';
  await svc.sendOtpEmail({ recipientEmail: 'a@example.com', otpCode: '042424', expiryMinutes: 10 });
  assert.deepEqual((sent[0] as any).headers, {
    'OTP-Token': '"042424"; origin="https://orchard.example.com"'
  });
});

test('other emails carry no OTP-Token header', async () => {
  const { svc, sent } = service([]);
  (svc as any).frontendUrl = 'https://orchard.example.com';
  await svc.sendOrganizationAddedEmail({
    recipientEmail: 'a@example.com',
    recipientName: 'A',
    organizationName: 'Hack Club'
  });
  assert.equal((sent[0] as any).headers, undefined);
});

test('the OTP-Token header is only bound to a trustworthy origin', () => {
  assert.equal(
    otpTokenHeader('123456', 'https://orchard.example.com'),
    '"123456"; origin="https://orchard.example.com"'
  );
  assert.equal(
    otpTokenHeader('123456', 'http://localhost:4000'),
    '"123456"; origin="http://localhost:4000"'
  );
  assert.equal(otpTokenHeader('123456', 'http://orchard.example.com'), null);
  assert.equal(otpTokenHeader('123456', 'https://user:pass@orchard.example.com'), null);
  assert.equal(otpTokenHeader('123456', 'not a url'), null);
  assert.equal(otpTokenHeader('12"34', 'https://orchard.example.com'), null);
});

test('a tampered role or a line break in an address cannot break the email or the log', async (t) => {
  const { svc, sent } = service([]);
  const logged: string[] = [];
  t.mock.method(console, 'log', (line: string) => logged.push(line));
  const ok = await svc.sendOrganizationInviteEmail({
    recipientEmail: 'a@example.com\n[EmailService] forged line',
    recipientName: 'A',
    organizationName: 'Hack Club',
    inviterName: 'Echo',
    role: ['admin'] as unknown as string,
    loginUrl: 'https://orchard.example.com/login'
  });
  assert.equal(ok, true);
  assert.equal(sent.length, 1);
  assert.ok(logged.length > 0);
  for (const line of logged) assert.doesNotMatch(line, /[\r\n]/);
});
