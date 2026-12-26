<script lang="ts">
  import { ArrowRight, GitBranch, Plus, Rocket, Trash2 } from 'lucide-svelte';
  import { Button } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { show } from '../pseudo';

  const variants = ['primary', 'secondary', 'tinted', 'ghost', 'danger'] as const;
  const names = {
    primary: 'Primary',
    secondary: 'Secondary',
    tinted: 'Tinted',
    ghost: 'Ghost',
    danger: 'Danger'
  };

  const props = [
    {
      name: 'variant',
      type: "'primary' | 'secondary' | 'tinted' | 'ghost' | 'danger' | 'media'",
      default: "'secondary'",
      description: 'One primary per view. Media sits on images.'
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      default: "'md'",
      description: 'Buttons in a row share a size.'
    },
    {
      name: 'shape',
      type: "'rounded' | 'capsule'",
      default: "'rounded'",
      description: 'Corner shape.'
    },
    { name: 'href', type: 'string', description: 'Renders a link.' },
    {
      name: 'type',
      type: "'button' | 'submit' | 'reset'",
      default: "'button'",
      description: 'Native button type.'
    },
    {
      name: 'loading',
      type: 'boolean',
      default: 'false',
      description: 'Shows a spinner and blocks presses.'
    },
    { name: 'disabled', type: 'boolean', default: 'false', description: 'Blocks presses.' },
    { name: 'icon', type: 'IconComponent', description: 'Icon before the text.' },
    { name: 'iconRight', type: 'IconComponent', description: 'Icon after the text.' },
    { name: 'leading', type: 'Snippet', description: 'Custom content before the text.' },
    {
      name: 'label',
      type: 'string',
      description: 'Accessible name when it differs from the text.'
    },
    {
      name: 'shortcut',
      type: 'string',
      description: 'Key shown beside the text or in the tooltip.'
    },
    { name: 'tooltip', type: 'string', description: 'Tooltip on hover and focus.' }
  ];

  const keys = [{ keys: ['Enter', 'Space'], action: 'Presses the button' }];
</script>

<ComponentDoc
  title="Button"
  description="Starts an action or opens a page."
  {props}
  guide={['Give each view one primary action.', 'Make every action compete for attention.']}
  {keys}
>
  <StateGrid>
    {#each variants as variant (variant)}
      <State label={names[variant]}
        ><Button {variant}>{variant === 'danger' ? 'Delete' : 'Deploy'}</Button></State
      >
    {/each}
    <State label="Media, on an image">
      <div class="rounded-control bg-[linear-gradient(135deg,var(--blue-7),var(--accent-7))] p-2">
        <Button variant="media">Deploy</Button>
      </div>
    </State>
    <State label="Hover">
      <div class="flex min-w-0" {@attach show('hover', '.button')}><Button>Deploy</Button></div>
    </State>
    <State label="Focus">
      <div class="flex min-w-0" {@attach show('focus', '.button')}><Button>Deploy</Button></div>
    </State>
    <State label="Disabled"><Button disabled>Deploy</Button></State>
    <State label="Loading"><Button variant="primary" loading>Deploying</Button></State>
    <State label="Small"><Button size="sm">Deploy</Button></State>
    <State label="Large"><Button size="lg">Deploy</Button></State>
    <State label="Capsule"><Button shape="capsule">Deploy</Button></State>
    <State label="Icon"><Button icon={Rocket}>Deploy</Button></State>
    <State label="Trailing icon"><Button iconRight={ArrowRight}>Continue</Button></State>
    <State label="Link"><Button href="/">Overview</Button></State>
    <State label="Shortcut"><Button icon={Plus} shortcut="N">New app</Button></State>
    <State label="Tooltip, on hover"><Button tooltip="Deploy the main branch">Deploy</Button></State
    >
    <State label="Row">
      <div class="flex flex-wrap gap-2">
        <Button>Cancel</Button>
        <Button variant="danger" icon={Trash2}>Delete app</Button>
      </div>
    </State>
    <State label="Long text">
      <div class="min-w-0 max-w-full" data-allow-clip>
        <Button icon={GitBranch}
          >Deploy feature/customer-invoices-export-with-timezones to production</Button
        >
      </div>
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="flex flex-wrap justify-center gap-2">
      <Button>Cancel</Button>
      <Button variant="primary">Save changes</Button>
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="flex flex-wrap justify-center gap-2">
      <Button variant="primary">Cancel</Button>
      <Button variant="primary">Preview changes</Button>
      <Button variant="primary">Save changes</Button>
    </div>
  {/snippet}
</ComponentDoc>
