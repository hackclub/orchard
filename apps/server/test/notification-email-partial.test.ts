import 'reflect-metadata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EmailService } from '../src/email/email.service';
import { NotificationTransport } from '../src/notifications/notification-transport';
import {
  NotificationDeliveryService,
  deliveredToAll,
  mergeDelivered
} from '../src/notifications/notification-delivery.service';

function mailer(plain: string[], failText: () => boolean) {
  const sent: Array<{ to: string; html: boolean }> = [];
  const prisma = {
    user: {
      findMany: async (args: any) =>
        plain
          .filter((email) =>
            args.where.OR.some((c: any) => c.email?.equals?.toLowerCase() === email)
          )
          .map((email) => ({ id: email, email, emailScope: 'account' }))
    }
  };
  const email = new EmailService({ generation: 0, value: () => null } as any, prisma as any);
  (email as any).syncedAt = 0;
  (email as any).renderTemplate = async () => '<p>hi</p>';
  (email as any).mailer = {
    sendMail: async (m: any) => {
      if (!m.html && failText()) throw new Error('421 service not available');
      sent.push({ to: m.to, html: Boolean(m.html) });
      return { messageId: 'm' };
    }
  };
  return { email, sent };
}

const target = {
  type: 'email',
  label: 'channel "ops"',
  config: { recipients: ['fancy@example.com', 'Plain@example.com'] }
};
const message = { event: 'deploy.failed', title: 'Deploy failed', body: 'web failed' } as any;

test('a partial email failure reports who got it and skips them next time', async () => {
  let failing = true;
  const { email, sent } = mailer(['plain@example.com'], () => failing);
  const transport = new NotificationTransport(email);

  const first = await transport.send(target, [message]);
  assert.equal(first.ok, false);
  assert.equal(first.permanent, undefined);
  assert.deepEqual(first.deliveredTo, ['fancy@example.com']);
  assert.match(first.error!, /Plain@example\.com/);

  failing = false;
  const second = await transport.send(target, [message], {
    alreadyDelivered: first.deliveredTo
  });
  assert.equal(second.ok, true);
  assert.deepEqual(sent, [
    { to: 'fancy@example.com', html: true },
    { to: 'Plain@example.com', html: false }
  ]);

  const third = await transport.send(target, [message], {
    alreadyDelivered: ['FANCY@example.com', 'plain@example.com']
  });
  assert.equal(third.ok, true);
  assert.equal(sent.length, 2);
});

test('the html group failing does not stop the plain text group', async () => {
  const { email } = mailer(['plain@example.com'], () => false);
  const sent: string[] = [];
  (email as any).mailer = {
    sendMail: async (m: any) => {
      if (m.html) throw new Error('boom');
      sent.push(m.to);
      return { messageId: 'm' };
    }
  };
  const outcome = await new NotificationTransport(email).send(target, [message]);
  assert.equal(outcome.ok, false);
  assert.deepEqual(outcome.deliveredTo, ['plain@example.com']);
  assert.deepEqual(sent, ['Plain@example.com']);
});

function worker(transport: NotificationTransport) {
  const updates: any[] = [];
  const service = Object.create(NotificationDeliveryService.prototype) as any;
  service.logger = { warn: () => undefined };
  service.transport = transport;
  service.limiter = { take: async () => 0, shouldSuppress: async () => false };
  service.access = { resolve: async () => ({ canView: true, canEdit: true }) };
  service.prisma = {
    notificationChannel: {
      findUnique: async () => ({
        id: 'c1',
        name: 'ops',
        type: 'email',
        config: target.config,
        enabled: true,
        circuitOpenUntil: null,
        organizationId: 'o1'
      }),
      update: async () => ({ consecutiveFailures: 1 })
    },
    notificationDelivery: {
      update: async (args: any) => {
        updates.push(args.data);
        return {};
      },
      updateMany: async () => ({})
    }
  };
  return { service, updates };
}

test('the delivery worker retries only the recipients a failed attempt missed', async () => {
  let failing = true;
  const { email, sent } = mailer(['plain@example.com'], () => failing);
  const { service, updates } = worker(new NotificationTransport(email));
  const delivery = {
    id: 'd1',
    eventId: 'e1',
    destinationKey: 'channel:c1',
    channelId: 'c1',
    userDestId: null,
    userId: null,
    projectId: null,
    event: 'deploy.failed',
    targetId: null,
    attempts: 0,
    payload: message,
    deliveredTo: [] as string[]
  };

  await service.processGroup('channel:c1', [delivery]);
  assert.equal(updates[0].status, 'pending');
  assert.deepEqual(updates[0].deliveredTo, ['fancy@example.com']);

  failing = false;
  await service.processGroup('channel:c1', [
    { ...delivery, attempts: 1, deliveredTo: updates[0].deliveredTo }
  ]);
  const last = updates[updates.length - 1];
  assert.equal(last.status, 'sent');
  assert.deepEqual(last.deliveredTo, ['fancy@example.com', 'plain@example.com']);
  assert.equal(sent.filter((m) => m.to === 'fancy@example.com').length, 1);
  assert.equal(sent.filter((m) => m.to === 'Plain@example.com').length, 1);
});

test('a digest skips only the recipients who already got every message in it', () => {
  assert.deepEqual(
    deliveredToAll([
      { deliveredTo: ['a@x.com', 'B@x.com'] },
      { deliveredTo: ['b@x.com'] },
      { deliveredTo: ['b@x.com', 'c@x.com'] }
    ]),
    ['b@x.com']
  );
  assert.deepEqual(deliveredToAll([{ deliveredTo: ['a@x.com'] }, { deliveredTo: null }]), []);
  assert.deepEqual(mergeDelivered(['A@x.com'], ['a@x.com', 'b@x.com']), ['a@x.com', 'b@x.com']);
});
