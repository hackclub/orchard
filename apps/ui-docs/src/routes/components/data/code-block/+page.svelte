<script lang="ts">
  import { CodeBlock } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'code', type: 'string', description: 'The text to show and copy.' },
    { name: 'title', type: 'string', description: 'A file name, over the code.' },
    { name: 'language', type: 'string', description: 'Shown beside the title, or in its place.' },
    {
      name: 'syntax',
      type: 'SyntaxLanguage',
      description:
        'Colours the code: typescript, javascript, json, yaml, toml, shell, python, ruby, go, rust, css, html, markdown, sql, dotenv, dockerfile, prisma or svelte.'
    },
    { name: 'lineNumbers', type: 'boolean', default: 'false', description: 'Numbers the lines.' },
    { name: 'highlight', type: 'number[]', default: '[]', description: 'Lines to mark, from 1.' },
    {
      name: 'diff',
      type: 'boolean',
      default: 'false',
      description: 'Reads the code as a diff. Lines that start with + or - get a tint and a sign.'
    },
    {
      name: 'wrap',
      type: 'boolean',
      default: 'false',
      description: 'Wraps long lines. Can be bound.'
    },
    {
      name: 'wrapToggle',
      type: 'boolean',
      default: 'false',
      description: 'Adds a button that wraps long lines.'
    },
    { name: 'copyable', type: 'boolean', default: 'true', description: 'Shows the copy button.' },
    {
      name: 'label',
      type: 'string',
      description: 'Accessible name, when there is no title.'
    },
    { name: 'maxHeight', type: 'string', description: 'Scrolls past this height.' },
    {
      name: 'fill',
      type: 'boolean',
      default: 'false',
      description: 'Takes the space left in a column.'
    }
  ];

  const compose = `services:
  web:
    image: ghcr.io/riverside/storefront:1.8.2
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: \${DATABASE_URL}
      CACHE: true # needs redis
    deploy:
      replicas: 3`;

  const handler = `export async function placeOrder(cart: Cart) {
  const total = cart.items.reduce((sum, item) => sum + item.price, 0);
  if (total === 0) throw new Error('The cart is empty');
  return db.order.create({ data: { total, status: 'open' } });
}`;

  const sql = `SELECT c.email, count(*) AS orders, sum(o.total) AS spent FROM customers c JOIN orders o ON o.customer_id = c.id WHERE o.placed_at > now() - interval '30 days' GROUP BY c.email ORDER BY spent DESC LIMIT 20;`;
  const change = `@@ -12,6 +12,7 @@ export async function placeOrder(cart: Cart) {
   const total = cart.items.reduce((sum, item) => sum + item.price, 0);
-  if (!total) return;
+  if (total === 0) throw new Error('The cart is empty');
+  await reserveStock(cart.items);
   return db.order.create({ data: { total, status: 'open' } });`;
  const routes = Array.from(
    { length: 300 },
    (_, i) => `app.get('/items/${i + 1}', (req, res) => res.json(items[${i}]));`
  ).join('\n');
  const words = `{
  "ja": "ご注文ありがとうございます。発送までしばらくお待ちください。",
  "ar": "شكرا لطلبك",
  "fr": "Merci d’avoir commandé à l’épicerie",
  "emoji": "👩‍🍳"
}`;
  const env = 'PORT=3000\nLOG_LEVEL="info"';
  const trace = `TypeError: Cannot read properties of undefined (reading 'total')
    at placeOrder (/app/src/orders.ts:3:21)
    at process.processTicksAndRejections (node:internal/process/task_queues:105:5)
    at async POST (/app/src/routes/api/orders/+server.ts:14:17)`;
</script>

<ComponentDoc
  title="Code block"
  {props}
  guide={['Name the file, so people know where it goes.', 'Use a block for one command.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="Title and language">
      <CodeBlock code={compose} title="compose.yaml" language="YAML" syntax="yaml" />
    </State>
    <State align="fill" label="Line numbers, marked line">
      <CodeBlock code={handler} title="orders.ts" syntax="typescript" lineNumbers highlight={[3]} />
    </State>
    <State align="fill" label="Diff">
      <CodeBlock code={change} title="orders.ts" syntax="typescript" diff lineNumbers wrapToggle />
    </State>
    <State align="fill" label="300 lines">
      <CodeBlock
        code={routes}
        title="routes.ts"
        syntax="typescript"
        lineNumbers
        wrapToggle
        maxHeight="13rem"
      />
    </State>
    <State align="fill" label="Wrapped"><CodeBlock code={sql} syntax="sql" wrap /></State>
    <State align="fill" label="Scrolls sideways"><CodeBlock code={sql} syntax="sql" /></State>
    <State align="fill" label="Max height">
      <CodeBlock code={trace} title="Stack trace" maxHeight="4rem" />
    </State>
    <State align="fill" label="Other alphabets">
      <CodeBlock code={words} title="messages.json" syntax="json" wrap />
    </State>
    <State align="fill" label="No title"><CodeBlock code={env} syntax="dotenv" /></State>
    <State align="fill" label="Language only">
      <CodeBlock code={env} language="dotenv" syntax="dotenv" />
    </State>
    <State align="fill" label="Fills a column">
      <div class="flex h-48 w-full flex-col">
        <CodeBlock code={handler} title="orders.ts" syntax="typescript" lineNumbers fill />
      </div>
    </State>
    <State align="fill" label="No copy button">
      <CodeBlock code={env} syntax="dotenv" copyable={false} label="Environment" />
    </State>
    <State align="fill" label="Long title">
      <div class="contents" data-truncates>
        <CodeBlock
          code={env}
          title="apps/storefront/src/routes/api/orders/[order]/refunds/+server.ts"
          language="TypeScript"
          syntax="dotenv"
          wrapToggle
        />
      </div>
    </State>
    <State align="fill" label="Empty"><CodeBlock code="" title="notes.txt" /></State>
  </StateGrid>

  {#snippet good()}
    <CodeBlock code={env} title=".env" syntax="dotenv" />
  {/snippet}
  {#snippet bad()}
    <div class="grid w-full grid-cols-1 gap-3">
      <CodeBlock code="pnpm install" title="Command" />
    </div>
  {/snippet}
</ComponentDoc>
