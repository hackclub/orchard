<script lang="ts">
  import { SegmentedControl } from '@orchardlabs/ui';
  import { ALLO_FEATURES, TYPE_ROLES } from '@orchardlabs/ui/tokens/type';
  import Block from '$lib/Block.svelte';
  import CopyText from '$lib/CopyText.svelte';
  import Page from '$lib/Page.svelte';
  import source from '../../../../../../packages/ui/research/typography.md?raw';
  import RoleRow from './RoleRow.svelte';
  import Row from './Row.svelte';
  import Schemes from './Schemes.svelte';

  type Density = 'regular' | 'compact';

  const densities = [
    { value: 'regular', label: 'Regular' },
    { value: 'compact', label: 'Compact' }
  ];
  let density = $state<Density>('regular');

  const named = [
    [100, 'Thin'],
    [200, 'Extra light'],
    [300, 'Light'],
    [400, 'Regular'],
    [500, 'Medium'],
    [600, 'Semibold'],
    [700, 'Bold'],
    [800, 'Extra bold'],
    [900, 'Black']
  ] as const;
  const optical = [9, 14, 20, 32];
  const natural = [11, 14, 20, 32];
  const round = [
    [0, 'Sharp'],
    [50, 'Friendly'],
    [100, 'Round']
  ] as const;
  const oblique = [
    [300, 'Light'],
    [400, 'Regular'],
    [500, 'Medium'],
    [600, 'Semibold'],
    [700, 'Bold']
  ] as const;
</script>

<svelte:head><title>Typography - Orchard Design System</title></svelte:head>

<Page title="Typography">
  {#snippet actions()}<CopyText text={source} label="Copy typography research" />{/snippet}

  <Block title="Roles" id="roles">
    {#snippet actions()}
      <SegmentedControl label="Density" options={densities} bind:value={density} />
    {/snippet}
    <Schemes>
      <ul data-specimen="roles">
        {#each TYPE_ROLES as role (role.step)}<RoleRow {role} {density} />{/each}
      </ul>
    </Schemes>
  </Block>

  <Block title="Weight" id="weight">
    <Schemes>
      <ul>
        {#each named as [weight, name] (weight)}
          <Row {name} detail={`${weight}`}>
            <span class="pair" style:font-weight={weight}>
              <span class="text-title-2" style:font-weight="inherit">Deployments</span>
              <span class="text-body" style:font-weight="inherit">Deployments</span>
            </span>
          </Row>
        {/each}
      </ul>
    </Schemes>
  </Block>

  <Block title="Optical size" id="optical-size">
    <Schemes>
      <ul>
        {#each optical as size (size)}
          <Row name="Set at 20" detail="opsz {size}">
            <span class="text-title-2" style:font-variation-settings="'ROND' 50, 'opsz' {size}"
              >Storage and backups</span
            >
          </Row>
        {/each}
        {#each natural as size (size)}
          <Row name="Follows the size" detail="{size} px">
            <span style:font-size="{size / 16}rem" style:line-height="1.3">Backups</span>
          </Row>
        {/each}
      </ul>
    </Schemes>
  </Block>

  <Block title="Roundness" id="roundness">
    <Schemes>
      <ul>
        {#each round as [value, name] (value)}
          <Row {name} detail="ROND {value}">
            <span class="pair" style:--rond={value}>
              <span class="text-title-1">Redeploy</span>
              <span class="text-body">Redeploy</span>
            </span>
          </Row>
        {/each}
      </ul>
    </Schemes>
  </Block>

  <Block title="Oblique" id="oblique">
    <Schemes>
      <ul>
        {#each oblique as [weight, name] (weight)}
          <Row {name} detail={`${weight}`}>
            <span class="pair oblique" style:font-weight={weight}>
              <span class="text-title-2" style:font-weight="inherit">No value set</span>
              <span class="text-body" style:font-weight="inherit">No value set</span>
            </span>
          </Row>
        {/each}
      </ul>
    </Schemes>
  </Block>

  <Block title="Features" id="features">
    <Schemes>
      <ul>
        {#each ALLO_FEATURES as { tag, name, sample } (tag)}
          <Row {name} detail={tag}>
            <span class="pair text-title-3">
              <span style:font-feature-settings="'{tag}' 0">{sample}</span>
              <span style:font-feature-settings="'{tag}' 1">{sample}</span>
            </span>
          </Row>
        {/each}
      </ul>
    </Schemes>
  </Block>

  <Block title="Names and code" id="code">
    <Schemes>
      <ul>
        <Row name="Allo" detail="Names, ids and addresses">
          <span class="ident">web-7f10lI-c91</span>
        </Row>
        <Row name="JetBrains Mono" detail="Code, logs and terminals">
          <span class="font-mono text-callout">const port = 8080;</span>
        </Row>
      </ul>
    </Schemes>
  </Block>
</Page>

<style>
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: baseline;
    gap: var(--space-4);
  }
  .oblique {
    font-style: italic;
  }
  .ident {
    --rond: var(--rond-ident);
    font-size: var(--text-ident);
    line-height: var(--lh-ident);
    font-feature-settings: var(--font-features-ident);
  }
</style>
