import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {
  DEFAULT_ICON_COLOR,
  INSTANCE_ICON_SIZES,
  markColor,
  parseIconColor,
  renderInstanceIcon
} from '../src/instance-settings/instance-icon';
import { InstanceIconController } from '../src/instance-settings/instance-icon.controller';
import { InstanceSettingsController } from '../src/instance-settings/instance-settings.controller';
import { InstanceSettingsService } from '../src/instance-settings/instance-settings.service';

function build() {
  const rows = new Map<string, string>();
  const settings = new InstanceSettingsService({
    instanceSetting: {
      findUnique: async ({ where }: any) =>
        rows.has(where.key) ? { key: where.key, value: rows.get(where.key) } : null,
      upsert: async ({ where, update }: any) => rows.set(where.key, update.value),
      deleteMany: async ({ where }: any) => rows.delete(where.key)
    }
  } as any);
  return {
    rows,
    admin: new InstanceSettingsController(settings, {} as any),
    icons: new InstanceIconController(settings)
  };
}

async function get(icons: InstanceIconController, file: string, etag?: string) {
  const out = { status: 0, headers: {} as Record<string, string>, body: undefined as any };
  const res: any = {
    setHeader: (name: string, value: string) => {
      out.headers[name] = value;
    },
    type: (value: string) => ((out.headers['Content-Type'] = value), res),
    status: (code: number) => ((out.status = code), res),
    send: (body: Buffer) => {
      out.body = body;
    },
    end: () => undefined
  };
  await icons.icon(file, { headers: { 'if-none-match': etag } } as any, res);
  return out;
}

async function corner(png: Buffer): Promise<string> {
  const raw = await sharp(png).removeAlpha().raw().toBuffer();
  return `#${raw.subarray(0, 3).toString('hex')}`;
}

test('only six digit hex colors are accepted', () => {
  assert.equal(parseIconColor(' #3B82F6 '), '#3b82f6');
  for (const bad of ['red', '#fff', '3b82f6', '#3b82f6"/><script>', '', null, undefined, 5])
    assert.equal(parseIconColor(bad), null);
});

test('a pale background gets a dark mark', () => {
  assert.equal(markColor(DEFAULT_ICON_COLOR), '#ffffff');
  assert.equal(markColor('#ffffff'), '#1f2328');
  assert.equal(markColor('#ffee88'), '#1f2328');
});

test('every icon renders at its own size in the chosen color', async () => {
  for (const [, size] of INSTANCE_ICON_SIZES) {
    const png = await renderInstanceIcon('#1c6fd6', size);
    const meta = await sharp(png).metadata();
    assert.deepEqual([meta.format, meta.width, meta.height], ['png', size, size]);
    assert.equal(await corner(png), '#1c6fd6');
  }
});

test('a saved color changes the served icon and its etag, and null restores the default', async () => {
  const { admin, icons, rows } = build();
  const file = 'favicon-32x32.png';
  const before = await get(icons, file);
  assert.equal(await corner(before.body), DEFAULT_ICON_COLOR);
  assert.equal((await get(icons, file, before.headers.ETag)).status, 304);

  assert.equal((await admin.setIcon({ color: '#1C6FD6' })).value, '#1c6fd6');
  const after = await get(icons, file, before.headers.ETag);
  assert.equal(after.status, 200);
  assert.equal(after.headers['Content-Type'], 'image/png');
  assert.equal(await corner(after.body), '#1c6fd6');

  assert.equal((await admin.setIcon({ color: null })).value, DEFAULT_ICON_COLOR);
  assert.equal(rows.size, 0);
});

test('a bad color and an unknown file are refused', async () => {
  const { admin, icons, rows } = build();
  await assert.rejects(admin.setIcon({ color: 'blue' }), /hex color/);
  await assert.rejects(admin.setIcon({}), /hex color/);
  assert.equal(rows.size, 0);
  await assert.rejects(get(icons, 'favicon.svg'), /Icon not found/);
});
