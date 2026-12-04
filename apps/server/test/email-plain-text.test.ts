import 'reflect-metadata';
import test from 'node:test';
import assert from 'node:assert/strict';
import { EmailService } from '../src/email/email.service';
import { otpText, projectInviteText } from '../src/email/plain-text';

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

test('everyone else still gets the html email', async () => {
  const { svc, sent } = service([]);
  await svc.sendOtpEmail({
    recipientEmail: 'fancy@example.com',
    otpCode: '424242',
    expiryMinutes: 10
  });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].text, undefined);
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
  const text = sent.find((m) => m.text)!;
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
  assert.match(
    otpText({ recipientEmail: 'a@b.c', otpCode: '123456', expiryMinutes: 5 }),
    /^123456$/m
  );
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
