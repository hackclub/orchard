<script lang="ts">
  import type { Snippet } from 'svelte';
  import { page } from '$app/state';
  import { Button, IconButton, Kbd } from '@orchardlabs/ui';
  import { ArrowLeft, ArrowRight, CircleCheck, CircleX } from 'lucide-svelte';
  import Block from './Block.svelte';
  import Example from './Example.svelte';
  import type { Example as ExampleData } from './examples';
  import Frame from './Frame.svelte';
  import Page from './Page.svelte';
  import { placeOf } from './nav';
  import { inSheet } from './sheet';

  type Prop = { name: string; type: string; default?: string; description: string };
  type Key = { keys: string[]; action: string };

  let {
    title,
    props,
    keys,
    guide,
    good,
    bad,
    truncates = false,
    children
  }: {
    title: string;
    props: Prop[];
    keys?: Key[];
    guide: [string, string];
    good: Snippet;
    bad: Snippet;
    truncates?: boolean;
    children: Snippet;
  } = $props();

  const sheet = inSheet();
  const examples = $derived((page.data.examples ?? []) as ExampleData[]);
  const place = $derived(placeOf(page.url.pathname));
  const defaults = $derived(props.some((prop) => prop.default));
</script>

<svelte:head>
  {#if !sheet}<title>{title} - Orchard Design System</title>{/if}
</svelte:head>

{#snippet verdict(kind: 'Do' | "Don't", text: string, demo: Snippet)}
  <div class="grid min-w-0 grid-cols-1 grid-rows-[1fr_auto] gap-3">
    <div
      class="grid min-h-44 grid-cols-1 place-items-center rounded-card border border-edge p-5 sm:p-6"
      inert
    >
      {@render demo()}
    </div>
    <p class="flex items-start gap-2 text-body text-muted">
      <span class="flex h-5 shrink-0 items-center {kind === 'Do' ? 'text-success' : 'text-error'}">
        {#if kind === 'Do'}
          <CircleCheck size={16} aria-hidden="true" />
        {:else}
          <CircleX size={16} aria-hidden="true" />
        {/if}
      </span>
      <span><strong class="font-semibold text-fg">{kind}.</strong> {text}</span>
    </p>
  </div>
{/snippet}

<div class="contents" data-truncates={truncates || undefined}>
  {#if sheet}
    {@render children()}
  {:else}
    <Page {title}>
      {#snippet actions()}
        {#if place.previous}
          <IconButton
            icon={ArrowLeft}
            variant="secondary"
            label="Previous, {place.previous.title}"
            href={place.previous.href}
          />
        {/if}
        {#if place.next}
          <IconButton
            icon={ArrowRight}
            variant="secondary"
            label="Next, {place.next.title}"
            href={place.next.href}
          />
        {/if}
      {/snippet}
      {#each examples as example (example.title)}
        <Example {...example} />
      {/each}

      <Block title="States">
        <Frame>{@render children()}</Frame>
      </Block>

      {#if props.length}
        <Block title="Props">
          <dl class="border-t border-edge lg:hidden">
            {#each props as prop (prop.name)}
              <div class="border-b border-edge py-3">
                <dt class="font-mono text-callout font-medium text-fg">{prop.name}</dt>
                <dd class="mt-1 text-body">{prop.description}</dd>
                <dd class="mt-1 font-mono text-caption break-words text-muted">
                  {prop.type}{prop.default ? `, default ${prop.default}` : ''}
                </dd>
              </div>
            {/each}
          </dl>
          <div class="hidden lg:block" role="region" aria-label="Props table">
            <table class="w-full min-w-[32rem] border-collapse text-left text-body">
              <thead class="text-callout text-muted">
                <tr class="border-b border-edge">
                  <th class="py-2 pr-6 font-medium">Name</th>
                  <th class="py-2 pr-6 font-medium">Type</th>
                  {#if defaults}<th class="py-2 pr-6 font-medium">Default</th>{/if}
                  <th class="py-2 font-medium">Description</th>
                </tr>
              </thead>
              <tbody>
                {#each props as prop (prop.name)}
                  <tr class="border-b border-edge align-baseline">
                    <td class="py-2 pr-6 font-mono text-callout font-medium">{prop.name}</td>
                    <td class="py-2 pr-6 font-mono text-callout text-muted">{prop.type}</td>
                    {#if defaults}
                      <td class="py-2 pr-6 font-mono text-callout text-muted"
                        >{prop.default ?? ''}</td
                      >
                    {/if}
                    <td class="py-2">{prop.description}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        </Block>
      {/if}

      {#if keys?.length}
        <Block title="Keyboard">
          <table class="w-full border-collapse text-left text-body">
            <thead class="sr-only">
              <tr><th>Key</th><th>Action</th></tr>
            </thead>
            <tbody class="border-t border-edge">
              {#each keys as key (key.action)}
                <tr class="border-b border-edge">
                  <td class="w-36 py-2 pr-4 sm:w-52">
                    <span class="flex flex-wrap gap-1">
                      {#each key.keys as cap (cap)}<Kbd keys={cap} />{/each}
                    </span>
                  </td>
                  <td class="py-2">{key.action}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </Block>
      {/if}

      <Block title="Guidelines">
        <div class="grid grid-cols-1 gap-x-4 gap-y-6 md:grid-cols-2">
          {@render verdict('Do', guide[0], good)}
          {@render verdict("Don't", guide[1], bad)}
        </div>
      </Block>
    </Page>
  {/if}
</div>
