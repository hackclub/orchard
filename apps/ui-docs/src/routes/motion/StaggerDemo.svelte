<script lang="ts">
  import { Button } from '@orchardlabs/ui';
  import { stagger } from '@orchardlabs/ui';
  import { RotateCcw } from 'lucide-svelte';

  const services = [
    { name: 'storefront', note: 'Running, 3 replicas', tone: 'success' },
    { name: 'checkout-api', note: 'Running, 2 replicas', tone: 'success' },
    { name: 'postgres', note: 'Running, 2 replicas', tone: 'success' },
    { name: 'redis', note: 'Running, 256 MB', tone: 'success' },
    { name: 'image-worker', note: 'Building', tone: 'progress' },
    { name: 'mailer', note: 'Running, 1 replica', tone: 'success' },
    { name: 'search', note: 'Restarting', tone: 'error' },
    { name: 'cron', note: 'Idle, next run in 4 minutes', tone: 'neutral' }
  ];

  let run = $state(0);
</script>

<div class="grid gap-4">
  <div class="flex"><Button icon={RotateCcw} onclick={() => (run += 1)}>Play again</Button></div>
  {#key run}
    <ul class="services" aria-label="Services" {@attach run > 0 && stagger()}>
      {#each services as service (service.name)}
        <li class="service" data-surface="card" data-truncates>
          <span class="dot dot--{service.tone}" aria-hidden="true"></span>
          <span class="min-w-0">
            <span class="name">{service.name}</span>
            <span class="note">{service.note}</span>
          </span>
        </li>
      {/each}
    </ul>
  {/key}
</div>

<style>
  .services {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
    gap: var(--space-3);
  }
  .service {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--card-pad-sm) var(--card-pad);
    border-radius: calc(var(--radius-card) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--bg-surface);
    box-shadow: var(--shadow-raised);
  }
  .dot {
    flex: none;
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
    background: var(--text-faint);
  }
  .dot--success {
    background: var(--status-success);
  }
  .dot--progress {
    background: var(--status-progress);
  }
  .dot--error {
    background: var(--status-error);
  }
  .name,
  .note {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .name {
    color: var(--text-default);
    font-family: var(--font-mono);
    font-size: var(--text-footnote);
    line-height: var(--lh-callout);
  }
  .note {
    color: var(--text-muted);
    font-size: var(--text-footnote);
    line-height: var(--lh-footnote);
  }
</style>
