<script lang="ts">
  import Icon from '../icons/Icon.svelte';
  import { ChevronDown } from '@lucide/svelte';
  import Dropdown from '../overlays/Dropdown.svelte';
  import Field from '../forms/Field.svelte';
  import Input from '../forms/Input.svelte';
  import Tabs from '../navigation/Tabs.svelte';
  import { press } from '../../motion/index';
  import { swap, unfold } from '../settings/motion.svelte';
  import EnvRows from './EnvRows.svelte';
  import ScriptEditor from './ScriptEditor.svelte';
  import type { JobFormProps, JobStepDraft } from './types';

  let {
    step = $bindable(),
    index,
    deployments = []
  }: {
    step: JobStepDraft;
    index: number;
    deployments?: JobFormProps['deployments'];
  } = $props();

  let advanced = $state(false);

  const kinds = [
    { id: 'script', label: 'Script' },
    { id: 'app', label: 'App command' },
    { id: 'image', label: 'Custom image' }
  ] as const;
</script>

<div class="editor">
  <Field label="Step name">
    <Input placeholder="Step {index + 1}" bind:value={step.name} />
  </Field>

  <div><Tabs variant="toolbar" label="Step type" tabs={kinds} bind:value={step.type} /></div>

  <div {@attach swap(() => step.type)}>
    {#if step.type === 'script'}
      <ScriptEditor bind:script={step.script} bind:runtime={step.scriptRuntime} />
    {:else}
      <div class="fields">
        {#if step.type === 'app'}
          <Field label="App">
            <Dropdown
              bind:value={step.deploymentId}
              placeholder="Select an app…"
              options={deployments.map(({ id, name }) => ({ value: id, label: name }))}
            />
          </Field>
        {:else}
          <Field label="Image">
            <span class="ident">
              <Input placeholder="ghcr.io/acme/tool:latest" bind:value={step.image} />
            </span>
          </Field>
        {/if}
        <Field label="Command">
          <span class="mono">
            <Input
              placeholder={step.type === 'app' ? 'rails db:cleanup' : 'image entrypoint'}
              bind:value={step.command}
            />
          </span>
        </Field>
      </div>
    {/if}
  </div>

  <div role="group" aria-labelledby="env-{index}">
    <p class="label" id="env-{index}">
      {step.type === 'app' ? 'Environment overrides' : 'Environment variables'}
    </p>
    <EnvRows bind:envVars={step.envVars} />
  </div>

  <button
    type="button"
    class="more"
    aria-expanded={advanced}
    onclick={() => (advanced = !advanced)}
    {@attach press('tint')}
  >
    <span class="chevron" class:chevron--open={advanced}><Icon icon={ChevronDown} size={13} /></span
    >
    Advanced
  </button>
  {#if advanced}
    <div class="fields fields--three" transition:unfold>
      <Field label="Timeout (seconds)">
        <Input type="number" min="30" max="21600" bind:value={step.timeoutSeconds} />
      </Field>
      <Field label="Retries">
        <Input type="number" min="0" max="3" bind:value={step.retries} />
      </Field>
      <Field label="CPU (millicores)">
        <Input
          type="number"
          min="50"
          max="8000"
          placeholder="project default"
          bind:value={step.cpuRequestMilli}
        />
      </Field>
    </div>
  {/if}
</div>

<style>
  .editor {
    display: flex;
    flex-direction: column;
    gap: calc(var(--space-1) * 3.6);
  }
  .fields {
    display: grid;
    gap: var(--space-3);
  }
  @media (min-width: 48rem) {
    .fields {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .fields--three {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
  .mono {
    display: contents;
  }
  .mono :global(input) {
    font-family: var(--font-mono);
    font-size: var(--text-body);
    line-height: var(--lh-body);
  }
  .ident {
    display: contents;
  }
  .ident :global(input) {
    font-feature-settings: var(--font-features-ident);
    --rond: var(--rond-ident);
  }
  .label {
    margin: 0 0 calc(var(--space-1) * 1.8);
    color: var(--text-default);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-weight: calc((var(--weight-medium) + var(--weight-semibold)) / 2);
  }
  .more {
    --motion-also: color var(--fade-color) var(--curve-out);
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    gap: var(--space-1);
    margin-inline: calc(var(--space-1) * -1);
    padding: 0 var(--space-1);
    border: none;
    border-radius: var(--radius-control-sm);
    corner-shape: var(--corner-capsule);
    background: none;
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-weight: calc((var(--weight-medium) + var(--weight-semibold)) / 2);
    cursor: pointer;
  }
  @media (pointer: coarse) {
    .more {
      position: relative;
    }
    .more::after {
      content: '';
      position: absolute;
      inset: calc((var(--lh-caption) - 2.75rem) / 2) 0;
    }
  }
  @media (hover: hover) and (pointer: fine) {
    .more:hover {
      color: var(--text-default);
    }
  }
  .chevron {
    display: inline-flex;
    transition: rotate calc(var(--spring-snap-duration) * var(--motion-move)) var(--spring-snap);
  }
  .chevron--open {
    rotate: 180deg;
  }
</style>
