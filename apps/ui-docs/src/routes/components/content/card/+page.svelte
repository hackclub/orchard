<script lang="ts">
  import { Badge, Button, Card, group, lift } from '@orchardlabs/ui';
  import { ComponentDoc } from '$lib';
  import { ChevronRight } from 'lucide-svelte';

  const props = [
    { name: 'title', type: 'string', description: 'Heading in the header.' },
    { name: 'description', type: 'string', description: 'One quiet line under the title.' },
    { name: 'actions', type: 'Snippet', description: 'Controls at the end of the header.' },
    { name: 'footer', type: 'Snippet', description: 'Row under the body, on a sunken fill.' },
    { name: 'href', type: 'string', description: 'Makes the whole card a link.' },
    {
      name: 'onclick',
      type: '(e: MouseEvent) => void',
      description: 'Makes the whole card a button, or runs with the link.'
    },
    {
      name: 'padding',
      type: "'none' | 'sm' | 'md' | 'lg'",
      default: "'md'",
      description: 'Inner space of a card without header or footer.'
    },
    {
      name: 'size',
      type: "'sm' | 'md'",
      default: "'md'",
      description: 'Density of the header and body.'
    },
    {
      name: 'tone',
      type: "'default' | 'danger'",
      default: "'default'",
      description: 'Danger marks destructive settings.'
    },
    {
      name: 'flush',
      type: 'boolean',
      default: 'false',
      description: 'Body runs edge to edge, for lists and tables.'
    },
    {
      name: 'fill',
      type: 'boolean',
      default: 'false',
      description:
        'Takes the height left in a flex column and scrolls inside. With a link, the header opens it, or the whole card without one.'
    }
  ];

  const keys = [
    { keys: ['Tab'], action: 'Moves to the card, then to each control inside it' },
    { keys: ['Enter'], action: 'Opens a link card or presses a button card' },
    { keys: ['Space'], action: 'Presses a button card' }
  ];

  const long =
    'storefront-production-eu-west-1-with-a-name-nobody-shortened-before-the-first-release';
  let opened = $state(0);
</script>

<ComponentDoc
  title="Card"
  {props}
  {keys}
  guide={['Give each card one subject.', 'Nest cards inside cards.']}
>
  <div class="grid gap-8">
    <section class="grid gap-3" aria-labelledby="card-slots">
      <h3 id="card-slots" class="text-callout font-medium text-muted">Header, body and footer</h3>
      <div class="grid gap-4 lg:grid-cols-2">
        <Card title="Domains" description="Where this app answers.">
          {#snippet actions()}<Badge tone="success">2 live</Badge>{/snippet}
          <ul class="grid gap-2 text-body text-fg">
            <li>shop.example.com</li>
            <li>www.shop.example.com</li>
          </ul>
          {#snippet footer()}
            <span class="text-callout text-muted">Checked 2 minutes ago</span>
          {/snippet}
        </Card>
        <Card title={long} description="A long name wraps and the badge keeps its place.">
          {#snippet actions()}<Badge>Draft</Badge>{/snippet}
          <p class="text-body text-muted">
            Runs 3 replicas in eu-west-1 and restarts when the health check fails twice in a row.
          </p>
        </Card>
        <div data-testid="card-two-actions">
          <Card title="Production storefront for the spring campaign">
            {#snippet actions()}
              <Button size="sm">Restart</Button>
              <Button size="sm">Open logs</Button>
            {/snippet}
            <p class="text-body text-muted">Two buttons move under a title that needs the row.</p>
          </Card>
        </div>
        <Card title="Header only" description="No body, so the header closes the card.">
          {#snippet actions()}<Button size="sm">Edit</Button>{/snippet}
        </Card>
        <Card size="sm" title="Small" description="Tighter space for dense pages.">
          <p class="text-callout text-muted">12 rows imported</p>
        </Card>
        <Card
          tone="danger"
          title="Delete database"
          description="Removes the database and its backups."
        >
          <p class="text-body text-muted">orders-primary, 4.2 GB</p>
        </Card>
        <Card flush title="Flush body">
          <ul class="text-body text-fg">
            {#each ['web', 'worker', 'scheduler'] as name (name)}
              <li class="border-t border-edge px-(--card-pad) py-2">{name}</li>
            {/each}
          </ul>
        </Card>
        <div class="flex h-48 flex-col">
          <Card fill title="Fill">
            <ul class="grid gap-2 text-body text-muted">
              {#each Array.from({ length: 12 }, (_, i) => i + 1) as n (n)}
                <li>Release {n}</li>
              {/each}
            </ul>
          </Card>
        </div>
      </div>
    </section>

    <section class="grid gap-3" aria-labelledby="card-interactive">
      <h3 id="card-interactive" class="text-callout font-medium text-muted">Interactive</h3>
      <div class="grid gap-4 lg:grid-cols-2" data-testid="interactive-cards" {@attach group('dim')}>
        <Card href="/components/content/badge">
          <span class="flex items-center justify-between gap-3">
            <span class="min-w-0">
              <span class="block text-headline text-fg">Badge</span>
              <span class="mt-1 block text-callout text-muted">Opens the Badge page</span>
            </span>
            <ChevronRight size={16} class="shrink-0 text-muted" aria-hidden="true" />
          </span>
        </Card>
        <Card onclick={() => (opened += 1)}>
          <span class="flex items-center justify-between gap-3">
            <span class="min-w-0">
              <span class="block text-headline text-fg">Button card</span>
              <span class="mt-1 block text-callout text-muted" aria-live="polite">
                Pressed {opened}
                {opened === 1 ? 'time' : 'times'}
              </span>
            </span>
            <ChevronRight size={16} class="shrink-0 text-muted" aria-hidden="true" />
          </span>
        </Card>
        <Card href="/components/metrics/metric" title="Metric" description="Opens the Metric page">
          {#snippet actions()}
            <Button size="sm" href="/components/metrics/progress">Progress</Button>
          {/snippet}
          <div class="flex items-center justify-between gap-3">
            <p class="text-body text-muted">
              The header link stays separate, and so does
              <a
                class="inline-block rounded-control underline decoration-edge underline-offset-2 hover:text-fg"
                href="/components/content/alert"
                {@attach lift('text')}>Alert</a
              >.
            </p>
            <ChevronRight size={16} class="shrink-0 text-muted" aria-hidden="true" />
          </div>
        </Card>
        <div class="flex h-32 flex-col">
          <Card fill href="/components/content/skeleton">
            <span class="flex items-center justify-between gap-3">
              <span class="min-w-0">
                <span class="block text-headline text-fg">Skeleton</span>
                <span class="mt-1 block text-callout text-muted">Opens the Skeleton page</span>
              </span>
              <ChevronRight size={16} class="shrink-0 text-muted" aria-hidden="true" />
            </span>
            <ul class="mt-2 grid gap-2 text-callout text-muted">
              {#each ['width', 'height', 'rounded', 'class'] as name (name)}
                <li>{name}</li>
              {/each}
            </ul>
          </Card>
        </div>
      </div>
    </section>

    <section class="grid gap-3" aria-labelledby="card-padding">
      <h3 id="card-padding" class="text-callout font-medium text-muted">Padding</h3>
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {#each ['none', 'sm', 'md', 'lg'] as const as padding (padding)}
          <Card {padding}>
            <span
              class="flex items-center h-full min-h-16 bg-active text-body text-fg {padding ===
              'none'
                ? 'rounded-[inherit] p-(--card-pad) [corner-shape:inherit]'
                : 'rounded-floor p-2'}">{padding}</span
            >
          </Card>
        {/each}
      </div>
    </section>
  </div>

  {#snippet good()}
    <Card title="Domains"><p class="text-body text-muted">shop.example.com</p></Card>
  {/snippet}
  {#snippet bad()}
    <Card title="Domains">
      <Card padding="sm"><p class="text-body text-muted">shop.example.com</p></Card>
    </Card>
  {/snippet}
</ComponentDoc>
