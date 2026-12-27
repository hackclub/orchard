<script lang="ts">
  import source from '../../../../../packages/ui/docs/rules.md?raw';
  import { Button } from '@orchardlabs/ui';
  import { FileText } from 'lucide-svelte';
  import Block from '$lib/Block.svelte';
  import CopyText from '$lib/CopyText.svelte';
  import Page from '$lib/Page.svelte';
  import RuleList from '$lib/RuleList.svelte';
  import { ruleGroups } from '$lib/rules';
</script>

<svelte:head><title>Rules - Orchard Design System</title></svelte:head>

<Page title="Rules">
  {#snippet actions()}
    <CopyText text={source} label="Copy rules" />
    <Button icon={FileText} href="/docs/rules.md" data-sveltekit-reload>Open as text</Button>
  {/snippet}
  <Block label="All rules"><RuleList groups={ruleGroups} /></Block>
</Page>
