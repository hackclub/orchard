<script lang="ts">
  import Icon from '../../icons/Icon.svelte';
  import { ChevronDown, ChevronUp } from '@lucide/svelte';
  import { announce, stepFree } from './native';

  let { field, disabled = false }: { field: HTMLInputElement | null; disabled?: boolean } =
    $props();

  let timer: ReturnType<typeof setTimeout> | undefined;

  $effect(() => {
    if (disabled) stop();
    return stop;
  });

  const live = () => !!field && !field.matches(':disabled') && !field.readOnly;

  function step(dir: 1 | -1) {
    if (!field || !live()) return;
    const before = field.value;
    if (field.step === 'any') field.value = stepFree(field, dir);
    else if (dir === 1) field.stepUp();
    else field.stepDown();
    if (field.value !== before) announce(field);
  }

  function hold(event: PointerEvent, dir: 1 | -1) {
    if (event.button !== 0 || disabled) return;
    event.preventDefault();
    field?.focus();
    step(dir);
    const again = () => {
      if (!live()) return;
      step(dir);
      timer = setTimeout(again, 70);
    };
    timer = setTimeout(again, 420);
  }

  function stop() {
    clearTimeout(timer);
  }
</script>

{#if !disabled}
  <span class="steps" aria-hidden="true">
    {#each [1, -1] as const as dir (dir)}
      <span
        class="step"
        data-step={dir === 1 ? 'up' : 'down'}
        onpointerdown={(event) => hold(event, dir)}
        onpointerup={stop}
        onpointerleave={stop}
        onpointercancel={stop}
      >
        {#if dir === 1}<Icon icon={ChevronUp} text="micro" weight="medium" />{:else}<Icon
            icon={ChevronDown}
            text="micro"
            weight="medium"
          />{/if}
      </span>
    {/each}
  </span>
{/if}

<style>
  .steps {
    position: absolute;
    top: 1px;
    right: 1px;
    bottom: 1px;
    display: none;
    grid-template-rows: 1fr 1fr;
    width: calc(var(--ctl-h) - var(--space-1));
    color: var(--text-muted);
    opacity: 0;
    transition: opacity var(--fade-color) var(--curve-out);
  }
  @media (pointer: fine) {
    .steps {
      display: grid;
    }
  }
  :global(.ui-control:focus-within) > .steps {
    opacity: 1;
  }
  .step {
    display: grid;
    place-items: center;
    cursor: pointer;
    user-select: none;
  }
  .step:first-child {
    align-items: end;
  }
  .step:last-child {
    align-items: start;
  }
  @media (hover: hover) and (pointer: fine) {
    :global(.ui-control:hover) > .steps {
      opacity: 1;
    }
    .step:hover {
      color: var(--text-default);
    }
  }
</style>
