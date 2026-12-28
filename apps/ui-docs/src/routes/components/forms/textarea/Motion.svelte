<script lang="ts">
  import { Field, Textarea } from '@orchardlabs/ui';

  let { turn }: { turn: number } = $props();

  const SHORT = 'Adds saved addresses to the checkout page.';
  const text = $derived(
    turn % 2
      ? `${SHORT} Gift cards can be used there too, and they show up on receipts and in refund emails.`
      : SHORT
  );
</script>

<Field label="Release notes" class="w-full max-w-sm">
  <Textarea value={text} maxlength={140} counter autoGrow />
</Field>
