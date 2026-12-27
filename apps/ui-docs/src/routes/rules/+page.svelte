<script lang="ts">
  import source from '../../../../../packages/ui/docs/rules.md?raw';
  import { Button } from '@orchardlabs/ui';
  import { FileText } from 'lucide-svelte';
  import CopyText from '$lib/CopyText.svelte';
  import RuleList from '$lib/RuleList.svelte';
  import { ruleGroups } from '$lib/rules';
</script>

<svelte:head><title>Rules - Orchard UI</title></svelte:head>

<div class="mb-8 flex flex-wrap items-center justify-between gap-3">
  <h1 class="text-display text-fg">Rules</h1>
  <div class="flex gap-2">
    <CopyText text={source} label="Copy rules" />
    <Button icon={FileText} href="/docs/rules.md" data-sveltekit-reload>Open as text</Button>
  </div>
</div>

<RuleList groups={ruleGroups} />
