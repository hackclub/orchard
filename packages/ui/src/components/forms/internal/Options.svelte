<script lang="ts" module>
  import type { DropdownOption } from '../../../contracts';

  export type ListOption = DropdownOption & { group?: string };
</script>

<script lang="ts">
  import { Check } from '@lucide/svelte';
  import Icon from '../../icons/Icon.svelte';
  import type { Snippet } from 'svelte';
  import type { Size } from '../../../contracts';
  import { useFieldLabel } from './field.svelte';
  import ListPanel from './ListPanel.svelte';

  const MANY = 200;

  let {
    value,
    options,
    open = $bindable(false),
    id = undefined,
    size = 'md',
    disabled = false,
    label = undefined,
    labelledby = undefined,
    onpick,
    trigger: outer
  }: {
    value: string;
    options: readonly ListOption[];
    open?: boolean;
    id?: string;
    size?: Size;
    disabled?: boolean;
    label?: string;
    labelledby?: string;
    onpick: (option: ListOption) => void;
    trigger: Snippet<[Record<string, unknown>, boolean, ListOption | null]>;
  } = $props();

  const uid = $props.id();
  const fieldLabel = useFieldLabel();
  const base = $derived(id ?? uid);
  let current = $state<string>();
  let wasOpen = false;

  const chosenAt = $derived(options.findIndex((option) => option.value === value));
  const active = $derived.by(() => {
    const kept = options.findIndex((option) => option.value === current);
    if (kept >= 0) return kept;
    return chosenAt >= 0 ? chosenAt : enabled(0, 1);
  });

  function enabled(from: number, step: 1 | -1) {
    const count = options.length;
    for (let i = 0; i < count; i++) {
      const at = (((from + step * i) % count) + count) % count;
      if (!options[at].disabled) return at;
    }
    return -1;
  }

  const optionId = (at: number) => `${base}-opt-${at}`;

  function show() {
    document.getElementById(optionId(active))?.scrollIntoView({ block: 'nearest' });
  }

  $effect.pre(() => {
    const opened = open && !wasOpen;
    wasOpen = open;
    if (!open) return;
    if (opened) current = options[chosenAt]?.value;
    const next = options[active]?.value;
    if (!opened && next === current) return;
    current = next;
    requestAnimationFrame(show);
  });

  function pick(option: ListOption | undefined) {
    if (!option || option.disabled) return;
    onpick(option);
    open = false;
  }

  function triggerKeys(e: KeyboardEvent) {
    if (open) return listKeys(e);
    if (disabled || (e.key !== 'ArrowDown' && e.key !== 'ArrowUp')) return;
    e.preventDefault();
    open = true;
  }

  function startsWith(key: string) {
    for (let i = 1; i <= options.length; i++) {
      const at = (active + i) % options.length;
      if (!options[at].disabled && options[at].label.toLowerCase().startsWith(key)) return at;
    }
    return -1;
  }

  function listKeys(e: KeyboardEvent) {
    if (e.key === 'Tab') return e.preventDefault();
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pick(options[active]);
      return;
    }
    const moves: Record<string, () => number> = {
      ArrowDown: () => enabled(active + 1, 1),
      ArrowUp: () => enabled(active < 0 ? options.length - 1 : active - 1, -1),
      Home: () => enabled(0, 1),
      End: () => enabled(options.length - 1, -1)
    };
    const next = moves[e.key]?.() ?? (/^\S$/.test(e.key) ? startsWith(e.key.toLowerCase()) : -1);
    if (next < 0) return;
    e.preventDefault();
    current = options[next].value;
    show();
  }
</script>

<ListPanel
  bind:open
  {size}
  many={options.length >= MANY}
  role="listbox"
  aria-label={label}
  aria-labelledby={labelledby ?? (label ? undefined : fieldLabel())}
  aria-describedby={options.length === 0 ? `${base}-note` : undefined}
  aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
  onkeydown={listKeys}
>
  {#snippet trigger(props, isOpen)}
    {@render outer(
      {
        ...props,
        id: base,
        'aria-haspopup': 'listbox',
        'aria-expanded': isOpen,
        onkeydown: triggerKeys
      },
      isOpen,
      options[chosenAt] ?? null
    )}
  {/snippet}
  {#snippet children()}
    {#if options.length === 0}
      <p class="ui-dropdown-note" id="{base}-note" role="presentation">No options</p>
    {/if}
    {#each options as option, i (option.value)}
      {@const on = i === chosenAt}
      {#if option.group && option.group !== options[i - 1]?.group}
        <div class="ui-list-group" role="presentation">{option.group}</div>
      {/if}
      <button
        type="button"
        id={optionId(i)}
        role="option"
        tabindex="-1"
        aria-selected={on}
        aria-disabled={option.disabled || undefined}
        disabled={option.disabled}
        class="ui-dropdown-option"
        class:ui-dropdown-option--rich={!!option.description}
        class:ui-dropdown-option--selected={on}
        data-highlighted={i === active || undefined}
        onpointermove={() => {
          if (!option.disabled) current = option.value;
        }}
        onclick={() => pick(option)}
      >
        <span class="ui-dropdown-check" aria-hidden="true">
          {#if on}<Icon icon={Check} text="body" />{/if}
        </span>
        {#if option.icon}
          {@const Mark = option.icon}
          <span class="ui-dropdown-icon"><Icon icon={Mark} text="body" /></span>
        {/if}
        <span class="ui-dropdown-option-main">
          <span class="ui-dropdown-text">
            {#if option.mono}<code class="ui-dropdown-mono">{option.label}</code
              >{:else}{option.label}{/if}
          </span>
          {#if option.description}
            <span class="ui-dropdown-option-desc">{option.description}</span>
          {/if}
        </span>
      </button>
    {/each}
  {/snippet}
</ListPanel>
