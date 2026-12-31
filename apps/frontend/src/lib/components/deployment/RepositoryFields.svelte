<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { DropdownOption, SearchPickerProps } from '@orchardlabs/ui';

	type Picker = Partial<Omit<SearchPickerProps, 'options' | 'query'>> & {
		options: DropdownOption[];
	};

	export type RepositorySource = {
		owner: {
			name: string;
			value?: string | null;
			placeholder: string;
			loading?: boolean;
			leading?: Snippet;
			menu: Snippet;
		};
		query: string;
		onquery: (query: string) => void;
		repository: Picker;
		url?: { value: string; placeholder: string; oninput: (url: string) => void };
		branch: Picker;
	};
</script>

<script lang="ts">
	import { Field, Input, Menu, SearchPicker, SelectTrigger, Swap, Icon } from '@orchardlabs/ui';
	import { GitBranch } from '@lucide/svelte';
	import SourcePath from '$lib/components/patterns/SourcePath.svelte';

	let { source }: { source: RepositorySource } = $props();

	const { repository, branch, url } = $derived(source);
</script>

<Field label="Repository">
	<SourcePath>
		{#snippet owner()}
			<Menu placement="bottom-start" size="lg">
				{#snippet trigger(attrs, open)}
					<SelectTrigger
						{...attrs}
						{open}
						size="lg"
						value={source.owner.value}
						placeholder={source.owner.placeholder}
						loading={source.owner.loading}
						leading={source.owner.leading}
						aria-label={source.owner.name}
					/>
				{/snippet}
				{@render source.owner.menu()}
			</Menu>
		{/snippet}
		{#snippet repo()}
			<div class="min-w-0 flex-1">
				<Swap key={!!url}>
					{#if url}
						<Input
							bind:value={() => url.value, (value) => url.oninput(String(value))}
							size="lg"
							placeholder={url.placeholder}
							mono
						/>
					{:else}
						<SearchPicker
							block
							size="lg"
							placeholder="Choose a repository"
							{...repository}
							bind:query={() => source.query, (query) => source.onquery(query ?? '')}
						/>
					{/if}
				</Swap>
			</div>
		{/snippet}
	</SourcePath>
</Field>
<Field label="Branch">
	<SearchPicker
		block
		size="lg"
		mono
		placeholder="main"
		searchPlaceholder="Search or type a branch"
		creatable
		createLabel={(typed) => `Use ${typed}`}
		{...branch}
	>
		{#snippet leading()}<Icon icon={GitBranch} text="body" class="text-muted" />{/snippet}
	</SearchPicker>
</Field>
