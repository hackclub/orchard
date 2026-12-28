<script lang="ts">
  import { SetupChecklist, type SetupChecklistItem } from '@orchardlabs/ui';
  import Stage from '../Stage.svelte';

  let { turn }: { turn: number } = $props();

  const items = $derived<SetupChecklistItem[]>([
    { id: 'passkey', title: 'Add a passkey', done: true },
    {
      id: 'backups',
      title: 'Store backups',
      href: '#backups',
      done: turn % 2 === 1,
      severity: 'warning'
    },
    { id: 'email', title: 'Send email', href: '#email', done: false }
  ]);
</script>

<Stage width={420} height={270}><div class="p-8"><SetupChecklist {items} /></div></Stage>
