<script lang="ts" generics="Person extends StackPerson">
  import { arrive, depart, group, reflow } from '../../motion/index';
  import Avatar from '../content/Avatar.svelte';
  import type { AvatarStackProps, StackPerson } from './types';
  import { tip } from '../overlays/tip.svelte';

  let {
    people,
    size = 24,
    max = 4,
    label = undefined,
    avatar = undefined
  }: AvatarStackProps<Person> = $props();

  const shown = $derived(people.length > max ? people.slice(0, max - 1) : people);
  const rest = $derived(people.length - shown.length);
  const slots = $derived.by(() => {
    const uses = new Map<string, number>();
    return shown.map((person) => {
      const name = person.user?.id ?? person.seed ?? person.name ?? '';
      const use = uses.get(name) ?? 0;
      uses.set(name, use + 1);
      return { person, key: `${name}:${use}` };
    });
  });
  const names = $derived(
    people
      .map(({ name, user, seed }) => name ?? user?.name ?? user?.username ?? seed)
      .filter(Boolean)
      .join(', ')
  );
</script>

<div
  class="stack"
  style:--size="{size}px"
  role="group"
  aria-label={label ?? `${people.length} people`}
  {@attach tip(() => names || undefined)}
  {@attach group('part')}
  {@attach reflow()}
>
  {#each slots as { person, key }, i (key)}
    <span class="slot" style:z-index={shown.length - i + 1} in:arrive out:depart>
      {#if avatar}{@render avatar(person, size)}{:else}
        <Avatar
          user={person.user}
          seed={person.seed ?? person.name}
          {size}
          alt={person.name ?? ''}
        />
      {/if}
    </span>
  {/each}
  {#if rest > 0}
    <span class="slot more" in:arrive out:depart aria-label="{rest} more">
      <span class="more-label">+{rest}</span>
    </span>
  {/if}
</div>

<style>
  .stack {
    --overlap: calc(var(--size) * -0.14);
    --gap: 2px;
    position: relative;
    display: inline-flex;
    align-items: center;
    padding-left: calc(var(--overlap) * -1);
  }
  .slot {
    position: relative;
    display: grid;
    place-items: center;
    width: var(--size);
    height: var(--size);
    margin-left: var(--overlap);
  }
  .slot > :global(*),
  .more {
    box-shadow: 0 0 0 var(--gap) var(--bg-surface);
  }
  .more {
    box-sizing: border-box;
    width: auto;
    min-width: var(--size);
    padding-inline: var(--space-2);
    border-radius: var(--radius-pill);
    background: var(--bg-active);
    color: var(--text-muted);
    font-size: max(var(--text-micro), calc(var(--size) * 0.4));
    font-weight: var(--weight-medium);
    font-variant-numeric: tabular-nums;
    --rond: var(--rond-data);
    letter-spacing: var(--track-title-1);
  }
  .more-label {
    display: block;
    box-shadow: none;
    line-height: 1;
    transform: translateX(calc(var(--overlap) * -0.3));
    text-box: trim-both cap alphabetic;
  }
</style>
