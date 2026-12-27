<script lang="ts">
  import { Field, Input, Disclosure } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { show } from '../../forms/pseudo';

  const props = [
    { name: 'title', type: 'string', description: 'Names what is inside.' },
    {
      name: 'note',
      type: 'string',
      description: 'What is set inside, so people can leave it closed.'
    },
    {
      name: 'size',
      type: "'md' | 'lg'",
      default: "'md'",
      description: 'Large for a part of a page, medium inside a form or card.'
    },
    { name: 'open', type: 'boolean', default: 'false', description: 'Can be bound.' },
    {
      name: 'children',
      type: 'Snippet',
      description: 'Stays mounted while closed, so fields keep what was typed.'
    }
  ];

  const keys = [{ keys: ['Enter', 'Space'], action: 'Opens or closes it' }];
</script>

<ComponentDoc
  title="Disclosure"
  {props}
  {keys}
  guide={['Hide settings that have a good default.', 'Hide a field people must fill in.']}
>
  <StateGrid columns={2}>
    <State label="Closed" align="fill">
      <Disclosure title="Health check" note="Every 10s">
        <Field label="Path"><Input value="/healthz" mono /></Field>
      </Disclosure>
    </State>
    <State label="Open" align="fill">
      <Disclosure title="Health check" note="Every 10s" open>
        <Field label="Path"><Input value="/healthz" mono /></Field>
      </Disclosure>
    </State>
    <State label="Hover" align="fill">
      <div {@attach show('hover', '.summary')}>
        <Disclosure title="Health check"><p class="text-body">/healthz</p></Disclosure>
      </div>
    </State>
    <State label="Focus" align="fill">
      <div {@attach show('focus', '.summary')}>
        <Disclosure title="Health check"><p class="text-body">/healthz</p></Disclosure>
      </div>
    </State>
    <State label="Large" align="fill">
      <Disclosure title="Resources" size="lg" note="0.5 CPU, 512 MB">
        <p class="text-body text-muted">Peaked at 318 MB in the last 24 hours.</p>
      </Disclosure>
    </State>
    <State label="Long text" align="fill">
      <Disclosure
        title="Variables shared by every app in the production and preview environments"
        note="128 set"
      >
        <p class="text-body text-muted">DATABASE_URL, REDIS_URL and 126 more</p>
      </Disclosure>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="w-full"><Disclosure title="Build settings" note="Vite" children={empty} /></div>
  {/snippet}
  {#snippet bad()}
    <div class="w-full"><Disclosure title="App name" note="Required" children={empty} /></div>
  {/snippet}
</ComponentDoc>

{#snippet empty()}{/snippet}
