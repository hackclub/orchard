<script lang="ts">
  import { FrameworkIcon } from '@orchardlabs/ui';
  import { ComponentDoc, State, StateGrid } from '$lib';

  const props = [
    {
      name: 'framework',
      type: 'string | null | undefined',
      description: 'The framework, like sveltekit. An unknown one gets a plain symbol.'
    },
    { name: 'size', type: 'number', default: '16', description: 'Width and height in px.' }
  ];

  const known = [
    ['nextjs', 'Next.js'],
    ['sveltekit', 'SvelteKit'],
    ['astro', 'Astro'],
    ['vite', 'Vite'],
    ['node', 'Node.js'],
    ['python', 'Python'],
    ['go', 'Go'],
    ['rust', 'Rust'],
    ['dockerfile', 'Dockerfile'],
    ['static', 'Static site']
  ];
</script>

<ComponentDoc title="Framework icon" {props} guide={['Put the name beside it.', 'Show it alone.']}>
  <StateGrid columns={2}>
    <State label="Frameworks">
      <ul class="grid grid-cols-2 gap-x-6 gap-y-3">
        {#each known as [framework, name] (framework)}
          <li class="flex items-center gap-2 text-body"><FrameworkIcon {framework} />{name}</li>
        {/each}
      </ul>
    </State>
    <State label="Sizes">
      <div class="flex items-center gap-4">
        <FrameworkIcon framework="sveltekit" size={13} />
        <FrameworkIcon framework="sveltekit" />
        <FrameworkIcon framework="sveltekit" size={24} />
      </div>
    </State>
    <State label="Unknown framework">
      <span class="flex items-center gap-2 text-body"><FrameworkIcon framework={null} />App</span>
    </State>
  </StateGrid>

  {#snippet good()}<span class="flex items-center gap-2 text-body"
      ><FrameworkIcon framework="go" />Go</span
    >{/snippet}
  {#snippet bad()}<FrameworkIcon framework="go" />{/snippet}
</ComponentDoc>
