<script lang="ts">
  import source from '../../../../../packages/ui/docs/motion.md?raw';
  import { onMount } from 'svelte';
  import { onNavigate } from '$app/navigation';
  import { page } from '$app/state';
  import { Button, carryShared } from '@orchardlabs/ui';
  import { TEMPO, setTempo } from '@orchardlabs/ui/tokens/springs';
  import { Play } from 'lucide-svelte';
  import Block from '$lib/Block.svelte';
  import CopyText from '$lib/CopyText.svelte';
  import Frame from '$lib/Frame.svelte';
  import Page from '$lib/Page.svelte';
  import RuleList from '$lib/RuleList.svelte';
  import { ruleGroups, split } from '$lib/rules';
  import GroupDemo from './GroupDemo.svelte';
  import GrowDemo from './GrowDemo.svelte';
  import LiftDemo from './LiftDemo.svelte';
  import ListDemo from './ListDemo.svelte';
  import PressDemo from './PressDemo.svelte';
  import ResizeDemo from './ResizeDemo.svelte';
  import SharedDemo from './SharedDemo.svelte';
  import StaggerDemo from './StaggerDemo.svelte';

  const rows = (heading: string) =>
    source
      .split(`## ${heading}`)[1]
      .split('\n## ')[0]
      .split('\n')
      .filter((line) => line.startsWith('|'))
      .slice(2)
      .map((line) =>
        line
          .split('|')
          .slice(1, -1)
          .map((cell) => cell.trim())
      );

  const curves = rows('Curves').map(([name, response, damping, use]) => ({
    name: name.replaceAll('`', ''),
    response,
    damping,
    use
  }));
  const moves = rows('What moves');
  const rules = ruleGroups.filter(({ title }) => title === 'Motion' || title === 'Reduced motion');

  const usage = Object.groupBy(
    rows('The kit'),
    ([piece]) => piece.replaceAll('`', '').split(',')[0]
  );
  const code = (...pieces: string[]) =>
    pieces
      .flatMap((piece) => usage[piece] ?? [])
      .map(([, , line]) => line.replace(/^`|`$/g, ''))
      .filter((line, i, all) => all.indexOf(line) === i)
      .join('\n');

  onNavigate((navigation) => {
    if (navigation.to?.url.pathname !== page.url.pathname) return;
    return carryShared(navigation, { page: () => document.querySelector('#shared .views') });
  });

  onMount(() => {
    const slow = Number(page.url.searchParams.get('tempo'));
    if (!(slow > 0)) return;
    setTempo(slow);
    return () => setTempo(TEMPO);
  });

  let out = $state<Record<string, boolean>>({});
  let all = $state(false);

  function playAll() {
    all = !all;
    out = Object.fromEntries(curves.map(({ name }) => [name, all]));
  }
</script>

<svelte:head><title>Motion - Orchard Design System</title></svelte:head>

<Page title="Motion">
  {#snippet actions()}<CopyText text={source} label="Copy motion guide" />{/snippet}
  <Block title="Curves">
    {#snippet actions()}<Button icon={Play} onclick={playAll}>Play all</Button>{/snippet}
    <Frame>
      <ul class="grid gap-6">
        {#each curves as curve (curve.name)}
          <li class="curve">
            <div class="min-w-0">
              <p class="font-mono text-callout font-medium text-fg">{curve.name}</p>
              <p class="text-callout text-muted">{curve.use}</p>
            </div>
            <button
              type="button"
              class="track"
              aria-label="Play {curve.name}"
              title="Play {curve.name}"
              onclick={() => (out[curve.name] = !out[curve.name])}
            >
              <span
                class="puck"
                data-out={out[curve.name] || undefined}
                style:transition="transform var(--spring-{curve.name}-duration) var(--spring-{curve.name})"
              ></span>
            </button>
            <p class="numbers text-callout text-muted tabular-nums">
              {curve.response}s, {curve.damping}
            </p>
          </li>
        {/each}
      </ul>
    </Frame>
  </Block>
  <Block title="Lift" id="lift">
    <Frame code={code('lift', 'group')} label="Lift"><LiftDemo /></Frame>
  </Block>
  <Block title="Press" id="press">
    <Frame code={code('press')} label="Press"><PressDemo /></Frame>
  </Block>
  <Block title="Group" id="group">
    <Frame code={code('group')} label="Group"><GroupDemo /></Frame>
  </Block>
  <Block title="Grow" id="grow">
    <Frame code={code('grow')} label="Grow"><GrowDemo /></Frame>
  </Block>
  <Block title="Lists" id="lists">
    <Frame code={code('reflow', 'resize', 'arrive')} label="Lists"><ListDemo /></Frame>
  </Block>
  <Block title="Stagger" id="stagger">
    <Frame code={code('stagger')} label="Stagger"><StaggerDemo /></Frame>
  </Block>
  <Block title="Resize" id="resize">
    <Frame code={code('resize')} label="Resize"><ResizeDemo /></Frame>
  </Block>
  <Block title="Shared" id="shared">
    <Frame code={code('shared', 'carryShared')} label="Shared"><SharedDemo /></Frame>
  </Block>
  <Block title="What moves">
    <dl class="moves">
      {#each moves as [what, how] (what)}
        <div>
          <dt>{what}</dt>
          <dd>
            {#each split(how) as part, i (i)}{#if part.code}<code>{part.text}</code
                >{:else}{part.text}{/if}{/each}
          </dd>
        </div>
      {/each}
    </dl>
  </Block>
  <Block title="Rules"><RuleList groups={rules} /></Block>
</Page>

<style>
  .curve {
    display: grid;
    gap: 0.75rem 1.5rem;
    align-items: center;
  }
  .track {
    container-type: inline-size;
    width: 100%;
    height: 2.75rem;
    padding: 0.375rem;
    border: 0;
    border-radius: calc(var(--radius-control-lg) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--code-ground);
    cursor: pointer;
  }
  .puck {
    display: block;
    width: 2rem;
    height: 2rem;
    border-radius: calc(var(--radius-control-sm) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--accent);
  }
  .puck[data-out] {
    transform: translateX(calc(100cqi - 2rem));
  }
  .moves {
    border-top: 1px solid var(--border-default);
  }
  .moves > div {
    display: grid;
    gap: 0.25rem 2rem;
    padding: 0.75rem 0;
    border-bottom: 1px solid var(--border-default);
    font-size: var(--text-body);
    line-height: 1.375rem;
  }
  dt {
    font-weight: 550;
  }
  dd {
    color: var(--text-muted);
    text-wrap: pretty;
  }
  code {
    padding: 0.0625rem 0.25rem;
    border-radius: calc(var(--radius-floor) * var(--corner-scale));
    corner-shape: var(--corner);
    background: var(--code-ground);
    color: var(--text-default);
    font-family: var(--font-mono);
    font-size: var(--text-caption);
  }
  @media (width >= 48rem) {
    .curve {
      grid-template-columns: 17rem minmax(0, 1fr) 5.5rem;
    }
    .numbers {
      text-align: right;
    }
    .moves > div {
      grid-template-columns: 17rem minmax(0, 1fr);
    }
  }
</style>
