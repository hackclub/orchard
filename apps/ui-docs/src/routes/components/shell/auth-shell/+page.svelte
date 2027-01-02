<script lang="ts">
  import { AuthShell, Button, Field, Input, Monogram, lift } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import Stage from '../Stage.svelte';

  const props = [
    { name: 'children', type: 'Snippet', description: 'What goes on the card.' },
    { name: 'title', type: 'string', description: 'Heading on the card.' },
    {
      name: 'headline',
      type: 'Snippet',
      description: 'Adds the coloured side with a line of text.'
    },
    { name: 'wordmark', type: 'Snippet', description: 'Logo on the coloured side.' },
    { name: 'tagline', type: 'string | null', description: 'Small line under the headline.' },
    { name: 'footer', type: 'Snippet', description: 'Links under the card.' },
    {
      name: 'bloom',
      type: 'boolean',
      default: 'false',
      description: 'Opens the flowers on the vine.'
    },
    {
      name: 'landed',
      type: 'boolean',
      default: 'false',
      description: 'Moves the card to the middle once someone is in.'
    },
    {
      name: 'brand',
      type: 'string | null',
      description: 'Any CSS colour for the side and the main button.'
    },
    { name: 'ground', type: 'string | null', description: 'Any CSS colour for the page.' },
    { name: 'seed', type: 'number', default: '23', description: 'Picks which vine grows.' },
    { name: 'guides', type: 'Snippet', description: 'Drawn over everything, for lining things up.' }
  ];

  let landed = $state(false);
</script>

{#snippet form()}
  <div class="grid gap-(--gap-field)">
    <Field label="Email"><Input type="email" placeholder="you@example.com" /></Field>
    <Button variant="primary">Continue</Button>
  </div>
{/snippet}
{#snippet links()}<a href="#privacy" class="rounded-control" {@attach lift('text')}>Privacy</a
  >{/snippet}

<ComponentDoc
  title="Auth shell"
  {props}
  guide={['Show one way in first.', 'Put news or tips on the card.']}
>
  <StateGrid columns={1}>
    <State label="With a headline" align="fill">
      <Stage
        ><AuthShell title="Sign in"
          >{#snippet wordmark()}<Monogram name="North Pier" />North Pier{/snippet}{#snippet headline()}sign
            in to <em>North Pier</em
            >.{/snippet}{#snippet footer()}{@render links()}{/snippet}{@render form()}</AuthShell
        ></Stage
      >
    </State>
    <State label="Card alone" align="fill">
      <Stage
        ><AuthShell title="Sign in"
          >{#snippet footer()}{@render links()}{/snippet}{@render form()}</AuthShell
        ></Stage
      >
    </State>
    <State label="Brand colour, tagline and flowers" align="fill">
      <Stage
        ><AuthShell
          title="Sign in"
          brand="oklch(0.45 0.13 250)"
          tagline="Tickets and tide times"
          bloom
          >{#snippet wordmark()}<Monogram name="Harbour" />Harbour Trust{/snippet}{#snippet headline()}sign
            in to <em>Harbour Trust</em>.{/snippet}{@render form()}</AuthShell
        ></Stage
      >
    </State>
    <State label="Signed in" align="fill">
      <div class="grid gap-3">
        <Stage
          ><AuthShell title={landed ? undefined : 'Sign in'} {landed} bloom={landed}
            >{#if landed}<p class="text-center text-headline">
                Welcome back, Marlowe
              </p>{:else}{@render form()}{/if}</AuthShell
          ></Stage
        >
        <div>
          <Button size="sm" onclick={() => (landed = !landed)}
            >{landed ? 'Back to sign in' : 'Sign in'}</Button
          >
        </div>
      </div>
    </State>
    <State label="Page colour" align="fill">
      <Stage
        ><AuthShell title="Sign in" ground="var(--bg-sunken)"
          >{#snippet footer()}{@render links()}{/snippet}{@render form()}</AuthShell
        ></Stage
      >
    </State>
    <State label="No heading" align="fill">
      <Stage><AuthShell>{@render form()}</AuthShell></Stage>
    </State>
  </StateGrid>

  {#snippet good()}<div class="grid w-full max-w-64 gap-2">
      <Button variant="primary">Continue with a passkey</Button><Button>Use another way</Button>
    </div>{/snippet}
  {#snippet bad()}<div class="grid w-full max-w-64 gap-2">
      <Button variant="primary">Passkey</Button><Button variant="primary">Google</Button><Button
        variant="primary">GitHub</Button
      >
    </div>{/snippet}
</ComponentDoc>
