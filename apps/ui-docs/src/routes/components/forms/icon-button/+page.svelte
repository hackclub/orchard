<script lang="ts">
  import {
    Copy,
    ExternalLink,
    Orbit,
    Pencil,
    RotateCw,
    Search,
    Shapes,
    Trash2,
    Waypoints
  } from 'lucide-svelte';
  import { Button, IconButton } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';
  import { show } from '../pseudo';

  const variants = ['ghost', 'secondary', 'primary', 'tinted', 'danger'] as const;
  const names = {
    primary: 'Primary',
    secondary: 'Secondary',
    tinted: 'Tinted',
    ghost: 'Ghost',
    danger: 'Danger'
  };

  const props = [
    { name: 'icon', type: 'IconComponent', description: 'Required.' },
    {
      name: 'label',
      type: 'string',
      description: 'Required. The accessible name, and the tooltip unless one is set.'
    },
    {
      name: 'shape',
      type: "'rounded' | 'capsule'",
      default: "'rounded'",
      description: 'Capsule makes the button a circle.'
    },
    {
      name: 'variant',
      type: "'primary' | 'secondary' | 'tinted' | 'ghost' | 'danger' | 'media'",
      default: "'ghost'",
      description: 'Same looks as Button.'
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      default: "'md'",
      description: 'Same heights as Button.'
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
    { name: 'shortcut', type: 'string', description: 'Key shown in the tooltip.' },
    { name: 'tooltip', type: 'string', description: 'Tooltip text when it differs from the label.' }
  ];

  const keys = [{ keys: ['Enter', 'Space'], action: 'Presses the button' }];
</script>

<ComponentDoc
  title="Icon button"
  {props}
  guide={['Use icons people already know.', 'Use an icon that needs guessing.']}
  {keys}
>
  <StateGrid>
    {#each variants as variant (variant)}
      <State label={names[variant]}><IconButton {variant} icon={RotateCw} label="Restart" /></State>
    {/each}
    <State label="Media, on an image">
      <div class="rounded-panel bg-[linear-gradient(135deg,var(--blue-7),var(--accent-7))] p-1">
        <IconButton variant="media" icon={RotateCw} label="Restart" />
      </div>
    </State>
    <State label="Hover">
      <div class="flex min-w-0" {@attach show('hover', '.button')}>
        <IconButton icon={RotateCw} label="Restart" />
      </div>
    </State>
    <State label="Focus">
      <div class="flex min-w-0" {@attach show('focus', '.button')}>
        <IconButton icon={RotateCw} label="Restart" />
      </div>
    </State>
    <State label="Disabled"><IconButton icon={RotateCw} label="Restart" disabled /></State>
    <State label="Loading"><IconButton icon={RotateCw} label="Restarting" loading /></State>
    <State label="Small"><IconButton size="sm" icon={Copy} label="Copy" /></State>
    <State label="Large"><IconButton size="lg" icon={Copy} label="Copy" /></State>
    <State label="Capsule"
      ><IconButton shape="capsule" variant="secondary" icon={Copy} label="Copy" /></State
    >
    <State label="Link"><IconButton href="/" icon={ExternalLink} label="Overview" /></State>
    <State label="Shortcut"><IconButton icon={Search} label="Search" shortcut="/" /></State>
    <State label="Row">
      <div class="flex gap-1">
        <IconButton icon={Copy} label="Copy" />
        <IconButton icon={Pencil} label="Rename" />
        <IconButton icon={Trash2} label="Delete" />
      </div>
    </State>
    <State label="In a toolbar">
      <div class="flex gap-1" role="toolbar" aria-label="File">
        <IconButton icon={Copy} label="Copy" />
        <IconButton icon={Pencil} label="Rename" />
        <IconButton icon={Trash2} label="Delete" />
      </div>
    </State>
    <State label="In a toolbar, no tooltips">
      <div class="flex gap-1" role="toolbar" aria-label="File, no tooltips">
        <Button variant="ghost" icon={Copy} label="Copy" />
        <Button variant="ghost" icon={Pencil} label="Rename" />
        <Button variant="ghost" icon={Trash2} label="Delete" />
      </div>
    </State>
    <State label="Long label">
      <IconButton
        icon={RotateCw}
        label="Restart customer-invoices-export-worker and every process that depends on it"
      />
    </State>
  </StateGrid>

  {#snippet good()}
    <div class="flex gap-1">
      <IconButton icon={Copy} label="Copy" />
      <IconButton icon={Pencil} label="Rename" />
      <IconButton icon={Trash2} label="Delete" />
    </div>
  {/snippet}
  {#snippet bad()}
    <div class="flex gap-1">
      <IconButton icon={Orbit} label="Copy" />
      <IconButton icon={Shapes} label="Rename" />
      <IconButton icon={Waypoints} label="Delete" />
    </div>
  {/snippet}
</ComponentDoc>
