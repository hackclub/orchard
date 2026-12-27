<script lang="ts">
  import { CommandSnippet } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    { name: 'command', type: 'string', description: 'The line to show and copy.' },
    {
      name: 'prompt',
      type: 'string',
      default: "'$'",
      description: 'Shown before the command, never copied. Empty for a URL or token.'
    },
    {
      name: 'label',
      type: 'string',
      default: "'Copy command'",
      description: 'Name of the copy button.'
    },
    { name: 'wrap', type: 'boolean', default: 'false', description: 'Wraps a long command.' }
  ];

  const long =
    'helm upgrade --install orchard-agent oci://ghcr.io/hackclub/charts/orchard-agent --namespace orchard --create-namespace --set cluster.id=eu-west-1';
</script>

<ComponentDoc
  title="Snippet"
  {props}
  guide={['Drop the prompt when it is not a command.', 'Put a prompt before a URL.']}
>
  <StateGrid columns={2}>
    <State align="fill" label="Command"><CommandSnippet command="orchard login" /></State>
    <State align="fill" label="No prompt">
      <CommandSnippet
        prompt=""
        command="https://deploy.orchard.dev/hooks/7f9c2b"
        label="Copy webhook URL"
      />
    </State>
    <State align="fill" label="Long, scrolls"><CommandSnippet command={long} /></State>
    <State align="fill" label="Long, wrapped"><CommandSnippet command={long} wrap /></State>
  </StateGrid>

  {#snippet good()}
    <CommandSnippet prompt="" command="https://storefront.orchard.dev" label="Copy URL" />
  {/snippet}
  {#snippet bad()}
    <CommandSnippet command="https://storefront.orchard.dev" />
  {/snippet}
</ComponentDoc>
