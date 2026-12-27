<script lang="ts">
  import { ChevronDown } from 'lucide-svelte';
  import Dropdown from '../overlays/Dropdown.svelte';
  import Field from '../forms/Field.svelte';
  import Input from '../forms/Input.svelte';
  import Tabs from '../navigation/Tabs.svelte';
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
  >
    <span class="chevron" class:chevron--open={advanced}><ChevronDown size={13} /></span>
    Advanced
  </button>
  {#if advanced}
    <div class="fields fields--three">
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
    gap: 0.9rem;
  }
  .fields {
    display: grid;
    gap: 0.75rem;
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
    margin-bottom: 0.45rem;
    color: var(--text-default);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-weight: 600;
  }
  .more {
    display: inline-flex;
    align-items: center;
    align-self: flex-start;
    gap: 0.25rem;
    position: relative;
    padding: 0;
    border: none;
    background: none;
    color: var(--text-muted);
    font-size: var(--text-caption);
    line-height: var(--lh-caption);
    font-weight: 600;
    cursor: pointer;
  }
  .more::after {
    content: '';
    position: absolute;
    inset: -4px;
  }
  .more:hover {
    color: var(--text-default);
  }
  .more:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }
  .chevron {
    display: inline-flex;
    transition: transform var(--spring-snap-duration) var(--spring-snap);
  }
  .chevron--open {
    transform: rotate(180deg);
  }
</style>
