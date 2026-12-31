<script lang="ts">
	import { swap } from '$lib/utils/transitions';
	import { createQuery, keepPreviousData, useQueryClient } from '@tanstack/svelte-query';
	import { browser } from '$app/environment';
	import { beforeNavigate, goto } from '$app/navigation';
	import { page } from '$app/stores';
	import {
		ArrowUp,
		Boxes,
		ChevronDown,
		Eye,
		EyeOff,
		FileUp,
		FolderOpen,
		FolderPlus,
		FolderUp,
		HardDrive,
		Lock,
		ScrollText,
		Search,
		Timer,
		TerminalSquare,
		TriangleAlert,
		Upload
	} from '@lucide/svelte';
	import type { Pod } from '$lib/types/deployment';
	import { getNewestPod, podLabel } from './deployment-helpers';
	import {
		Alert,
		Button,
		Card,
		EmptyState,
		Input,
		Menu,
		MenuItem,
		SelectTrigger,
		Sheet,
		Skeleton,
		Tooltip,
		tip,
		FilePicker,
		Icon
	} from '@orchardlabs/ui';
	import GoldenReticle from '$lib/components/ui/GoldenReticle.svelte';
	import ConfirmModal from '$lib/components/ConfirmModal.svelte';
	import RenameModal from '$lib/components/RenameModal.svelte';
	import { toasts } from '$lib/stores/toast';
	import {
		describeFileError,
		filterPodEntries,
		folderStorage,
		hiddenCount,
		joinPath,
		mountLabel,
		opensAsFolder,
		parentPath,
		pathFromUrl,
		sortPodEntries,
		validFileName,
		type PodFileEntry,
		type PodFileSort,
		type PodListing
	} from '$lib/utils/pod-files';
	import FileListing, { type RowAction } from './files/FileListing.svelte';
	import FilePreview from './files/FilePreview.svelte';
	import PathBar from './files/PathBar.svelte';
	import UploadTray from './files/UploadTray.svelte';
	import { UploadQueue } from './files/upload-queue.svelte';
	import { carriesFiles, collectDrop, collectInput } from './files/collect-files';
	import {
		deleteEntry,
		downloadArchive,
		downloadUrl,
		fileErrorOf,
		listFolder,
		makeFolder,
		moveEntry,
		type PodTarget
	} from './files/pod-files-client';

	let {
		deploymentId,
		namespace,
		pods = [],
		active = true
	}: {
		deploymentId: string;
		namespace: string;
		pods?: Pod[];
		active?: boolean;
	} = $props();

	const queryClient = useQueryClient();

	const runningPods = $derived(
		pods.filter((p) => ['running', 'ready'].includes(p.status?.toLowerCase() ?? ''))
	);

	let chosenPod = $state<string>('');
	const podName = $derived(
		runningPods.some((p) => p.name === chosenPod)
			? chosenPod
			: (getNewestPod(runningPods)?.name ?? '')
	);
	const podContainer = $derived(
		runningPods.find((p) => p.name === podName)?.containers?.[0]?.name ?? ''
	);
	const target = $derived<PodTarget>({ pod: podName, namespace, container: podContainer });

	const path = $derived(pathFromUrl($page.url.searchParams.get('path')));
	const selectedName = $derived($page.url.searchParams.get('file'));

	function hrefFor(next: { path?: string; file?: string | null }): string {
		const url = new URL($page.url);
		url.searchParams.set('tab', 'files');
		const p = next.path ?? path;
		if (p === '/') url.searchParams.delete('path');
		else url.searchParams.set('path', p);
		const file = 'file' in next ? next.file : selectedName;
		if (file) url.searchParams.set('file', file);
		else url.searchParams.delete('file');
		return url.pathname + url.search;
	}

	function navigate(next: string) {
		void goto(hrefFor({ path: next, file: null }), { noScroll: true, keepFocus: true });
	}

	function select(name: string | null) {
		void goto(hrefFor({ file: name }), { replaceState: true, noScroll: true, keepFocus: true });
	}

	const listingKey = $derived(['pod-files', deploymentId, podName, path]);

	const listingQuery = createQuery(() => ({
		queryKey: listingKey,
		queryFn: () => listFolder(target, path),
		enabled: active && !!deploymentId && !!podName,
		placeholderData: keepPreviousData,
		staleTime: 10_000,
		retry: false
	}));

	const listing = $derived(listingQuery.data as PodListing | undefined);
	const listingError = $derived(listingQuery.error ? fileErrorOf(listingQuery.error) : null);
	const noShell = $derived(listingError?.code === 'no_shell');
	const stale = $derived(listingQuery.isPlaceholderData);
	const current = $derived(listing && !stale ? listing : undefined);

	function refresh() {
		void queryClient.invalidateQueries({ queryKey: ['pod-files', deploymentId, podName] });
	}

	const SAMPLE: PodFileEntry[] = Array.from({ length: 6 }, (_, i) => ({
		name: `some-file-${i}.txt`,
		kind: 'file',
		size: 1000,
		mtime: Date.now() / 1000,
		mode: '-rw-r--r--',
		owner: 'root'
	}));

	let filter = $state('');
	let filterInput = $state<HTMLInputElement | null>(null);
	let showHidden = $state(false);
	let sort = $state<PodFileSort | null>(null);

	let lastPath = '';
	$effect(() => {
		if (path === lastPath) return;
		lastPath = path;
		filter = '';
	});

	const entries = $derived(listing?.entries ?? []);
	const shown = $derived(
		sortPodEntries(filterPodEntries(entries, { query: filter, showHidden }), sort)
	);
	const hidden = $derived(hiddenCount(entries));
	const mounts = $derived(listing?.mounts ?? []);
	const storage = $derived(
		listing ? folderStorage(listing.path, listing.mounts, listing.writable) : null
	);
	const canWrite = $derived(!!current && storage?.kind !== 'read-only');

	const readOnlyReason = $derived.by(() => {
		if (!storage || storage.kind !== 'read-only') return '';
		if (storage.mount?.type === 'config') return 'Config mounts are read-only';
		if (storage.mount?.type === 'secret') return 'Secret mounts are read-only';
		if (storage.mount?.readOnly) return 'This volume is mounted read-only';
		return "The app's user can't write here";
	});

	const saveHint = $derived.by(() => {
		if (!storage) return '';
		if (storage.kind === 'volume') return `Saved on volume ${storage.mount.volume}`;
		if (storage.kind === 'temporary') return 'Cleared when the pod restarts';
		if (storage.kind === 'container') return 'Lost when the pod restarts or redeploys';
		return '';
	});

	const selectedEntry = $derived(
		selectedName && listing ? (entries.find((e) => e.name === selectedName) ?? null) : null
	);
	const previewEntry = $derived(
		selectedEntry && !opensAsFolder(selectedEntry) ? selectedEntry : null
	);

	let width = $state(1000);
	let root = $state<HTMLElement | null>(null);

	const guides = $derived($page.url.searchParams.has('guides'));
	let guideLines = $state<{ axis: 'x' | 'y'; at: number; label?: string }[]>([]);

	$effect(() => {
		const el = root;
		if (!guides || !el) return;
		let frame = 0;
		const half = (n: number) => Math.round(n * 2) / 2;
		const measure = () => {
			frame = 0;
			const xs = new Set<number>();
			const ys = new Set<number>();
			const toolbar = el.querySelector('[data-guide="toolbar"]')?.getBoundingClientRect();
			if (toolbar) {
				xs.add(half(toolbar.left));
				xs.add(half(toolbar.right));
				ys.add(half(toolbar.top));
				ys.add(half(toolbar.bottom));
			}
			const list = el.querySelector('[data-guide="list"]')?.getBoundingClientRect();
			if (list) {
				ys.add(half(list.top));
				xs.add(half(list.right));
			}
			for (const cell of el.querySelectorAll('[data-guide="column"]')) {
				const box = cell.getBoundingClientRect();
				const style = getComputedStyle(cell);
				xs.add(
					half(
						style.justifyContent === 'flex-end'
							? box.right - (parseFloat(style.paddingRight) || 0)
							: box.left + (parseFloat(style.paddingLeft) || 0)
					)
				);
			}
			const side = el.querySelector('[data-guide="preview"]')?.getBoundingClientRect();
			if (side) {
				xs.add(half(side.left));
				ys.add(half(side.top));
			}
			guideLines = [
				...[...xs].map((at) => ({ axis: 'x' as const, at, label: `${at}` })),
				...[...ys].map((at) => ({ axis: 'y' as const, at, label: `${at}` }))
			];
		};
		const schedule = () => {
			if (!frame) frame = requestAnimationFrame(measure);
		};
		const timer = setInterval(schedule, 500);
		addEventListener('scroll', schedule, { capture: true, passive: true });
		addEventListener('resize', schedule);
		schedule();
		return () => {
			cancelAnimationFrame(frame);
			clearInterval(timer);
			removeEventListener('scroll', schedule, { capture: true });
			removeEventListener('resize', schedule);
		};
	});
	const split = $derived(width >= 820);
	const compact = $derived(width < 560);

	let dirty = $state(false);
	let discardOpen = $state(false);
	let pendingDiscard: (() => void) | null = null;

	function guard(action: () => void) {
		if (!dirty) return action();
		pendingDiscard = action;
		discardOpen = true;
	}

	beforeNavigate((nav) => {
		if (!dirty || !nav.to) return;
		const to = nav.to.url;
		if (nav.type === 'leave') {
			nav.cancel();
			return;
		}
		const same =
			to.pathname === $page.url.pathname &&
			to.searchParams.get('tab') === 'files' &&
			pathFromUrl(to.searchParams.get('path')) === path &&
			to.searchParams.get('file') === selectedName;
		if (same) return;
		nav.cancel();
		const href = to.pathname + to.search;
		pendingDiscard = () => goto(href, { noScroll: true, keepFocus: true });
		discardOpen = true;
	});

	function discard() {
		dirty = false;
		const action = pendingDiscard;
		pendingDiscard = null;
		queueMicrotask(() => action?.());
	}

	$effect(() => {
		if (!browser || !dirty) return;
		const warn = (e: BeforeUnloadEvent) => e.preventDefault();
		window.addEventListener('beforeunload', warn);
		return () => window.removeEventListener('beforeunload', warn);
	});

	let lastOpenAt = 0;

	function open(entry: PodFileEntry) {
		if (stale) return;
		if (opensAsFolder(entry)) {
			const now = Date.now();
			if (now - lastOpenAt < 400) return;
			lastOpenAt = now;
			navigate(joinPath(path, entry.name));
			return;
		}
		if (entry.name === selectedName) return;
		select(entry.name);
	}

	function goUp() {
		if (path !== '/') navigate(parentPath(path));
	}

	let renameTarget = $state<PodFileEntry | null>(null);
	let renameOpen = $state(false);
	let renaming = $state(false);
	let renameError = $state<string | null>(null);

	let newFolderOpen = $state(false);
	let creating = $state(false);
	let createError = $state<string | null>(null);

	let deleteTarget = $state<PodFileEntry | null>(null);
	let deleteOpen = $state(false);

	async function downloadFolder(entry: PodFileEntry) {
		const name = `${entry.name}.tar.gz`;
		const id = toasts.add({ title: `Packing ${name}`, color: 'loading' });
		try {
			const blob = await downloadArchive(target, joinPath(path, entry.name));
			const url = URL.createObjectURL(blob);
			const a = document.createElement('a');
			a.href = url;
			a.download = name;
			document.body.append(a);
			a.click();
			a.remove();
			setTimeout(() => URL.revokeObjectURL(url), 30_000);
			toasts.update(id, { title: `Downloaded ${name}`, color: 'success' });
		} catch (err) {
			toasts.update(id, {
				title: "Couldn't download the folder",
				description: describeFileError(fileErrorOf(err), 'download-folder'),
				color: 'error'
			});
		}
	}

	async function copyPath(entry: PodFileEntry) {
		try {
			await navigator.clipboard.writeText(joinPath(path, entry.name));
			toasts.add({ title: 'Path copied', color: 'success' });
		} catch {
			toasts.add({ title: "Couldn't copy the path", color: 'error' });
		}
	}

	function onaction(action: RowAction, entry: PodFileEntry) {
		switch (action) {
			case 'open':
				open(entry);
				break;
			case 'download':
				if (opensAsFolder(entry)) void downloadFolder(entry);
				break;
			case 'copy-path':
				void copyPath(entry);
				break;
			case 'rename':
				renameTarget = entry;
				renameError = null;
				renameOpen = true;
				break;
			case 'delete':
				deleteTarget = entry;
				deleteOpen = true;
				break;
		}
	}

	async function rename(name: string) {
		const entry = renameTarget;
		if (!entry) return;
		renaming = true;
		renameError = null;
		try {
			await moveEntry(target, joinPath(path, entry.name), joinPath(path, name));
			renameOpen = false;
			refresh();
			if (selectedName === entry.name) select(name);
			toasts.add({ title: 'Renamed', color: 'success' });
		} catch (err) {
			renameError = describeFileError(fileErrorOf(err), 'move');
		} finally {
			renaming = false;
		}
	}

	async function createFolder(name: string) {
		creating = true;
		createError = null;
		try {
			await makeFolder(target, joinPath(path, name));
			newFolderOpen = false;
			refresh();
			toasts.add({ title: 'Folder created', color: 'success' });
		} catch (err) {
			createError = describeFileError(fileErrorOf(err), 'mkdir');
		} finally {
			creating = false;
		}
	}

	async function remove() {
		const entry = deleteTarget;
		if (!entry) return;
		try {
			await deleteEntry(target, joinPath(path, entry.name));
			if (selectedName === entry.name) {
				dirty = false;
				select(null);
			}
			refresh();
			toasts.add({ title: `Deleted ${entry.name}`, color: 'success' });
		} catch (err) {
			toasts.add({
				title: `Couldn't delete ${entry.name}`,
				description: describeFileError(fileErrorOf(err), 'delete'),
				color: 'error'
			});
		}
	}

	const deleteCopy = $derived.by(() => {
		const entry = deleteTarget;
		if (!entry) return { title: '', description: '', confirm: null as string | null };
		const folder = entry.kind === 'dir';
		const lasting = storage?.kind === 'volume';
		const after = lasting
			? "It is gone from the volume and can't be recovered."
			: storage?.kind === 'container'
				? 'Anything that came with the image returns on the next deploy.'
				: "This can't be undone.";
		return folder
			? {
					title: `Delete ${entry.name} and everything in it?`,
					description: `Every file and folder inside ${entry.name} is deleted. ${after}`,
					confirm: entry.name
				}
			: {
					title: `Delete ${entry.name}?`,
					description: entry.kind === 'symlink' ? `Only the link is removed. ${after}` : after,
					confirm: null
				};
	});

	let replaceOpen = $state(false);
	let replaceIds = $state<number[]>([]);
	let replaceNames = $state<string[]>([]);

	const queue = new UploadQueue(
		() => target,
		(q) => {
			refresh();
			const conflicts = q.conflicts;
			if (conflicts.length) {
				replaceIds = conflicts.map((c) => c.id);
				replaceNames = conflicts.map((c) => c.name);
				replaceOpen = true;
				return;
			}
			const failed = q.count('failed');
			const done = q.count('done');
			if (!failed && done) {
				toasts.add({
					title: done === 1 ? 'File uploaded' : `${done} files uploaded`,
					color: 'success'
				});
			}
		},
		() => refresh()
	);

	let fileInput = $state<HTMLInputElement | null>(null);
	let folderInput = $state<HTMLInputElement | null>(null);

	function onPicked(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		if (input.files?.length && canWrite) queue.add(collectInput(input.files, path));
		input.value = '';
	}

	let dragDepth = $state(0);
	const dragging = $derived(dragDepth > 0);

	function ondragenter(e: DragEvent) {
		if (!carriesFiles(e)) return;
		e.preventDefault();
		dragDepth += 1;
	}

	function ondragover(e: DragEvent) {
		if (!carriesFiles(e)) return;
		e.preventDefault();
		if (e.dataTransfer) e.dataTransfer.dropEffect = canWrite ? 'copy' : 'none';
	}

	function ondragleave(e: DragEvent) {
		if (!carriesFiles(e)) return;
		dragDepth = Math.max(0, dragDepth - 1);
	}

	async function ondrop(e: DragEvent) {
		if (!carriesFiles(e) || !e.dataTransfer) return;
		e.preventDefault();
		dragDepth = 0;
		if (!canWrite) return;
		const batch = await collectDrop(e.dataTransfer, path);
		if (batch.plan.files.length || batch.plan.folders.length) queue.add(batch);
	}

	let listingRef = $state<FileListing | null>(null);

	function closePreview() {
		guard(() => {
			dirty = false;
			select(null);
		});
	}

	function onsaved() {
		refresh();
	}

	function startNewFolder() {
		createError = null;
		newFolderOpen = true;
	}

	function choosePod(name: string) {
		guard(() => (chosenPod = name));
	}
</script>

{#snippet fact()}
	{#if storage}
		{@const title =
			storage.kind === 'volume'
				? `Saved on volume ${storage.mount.volume}`
				: storage.kind === 'temporary'
					? `Temporary storage on ${storage.mount.volume}, cleared when the pod restarts`
					: storage.kind === 'read-only'
						? readOnlyReason
						: storage.kind === 'mounted'
							? `On volume ${storage.mount.volume}`
							: 'Container filesystem. Changes here are lost when the pod restarts or redeploys.'}
		<span
			class="fact fact--{storage.kind}"
			class:fact--compact={compact}
			{@attach tip(() => title)}
		>
			{#if storage.kind === 'volume' || storage.kind === 'mounted'}
				<Icon icon={HardDrive} text="footnote" />
				<span class="fact-text">Volume {storage.mount.volume}</span>
			{:else if storage.kind === 'temporary'}
				<Icon icon={Timer} text="footnote" />
				<span class="fact-text">Cleared on restart</span>
			{:else if storage.kind === 'read-only'}
				<Icon icon={Lock} text="footnote" />
				<span class="fact-text"
					>{storage.mount &&
					storage.mount.type !== 'persistent' &&
					storage.mount.type !== 'temporary'
						? `Read-only ${mountLabel(storage.mount.type).toLowerCase()}`
						: 'Read-only'}</span
				>
			{:else}
				<Icon icon={TriangleAlert} text="footnote" />
				<span class="fact-text">Lost on restart or redeploy</span>
			{/if}
			<span class="sr-only">. {title}</span>
		</span>
	{/if}
{/snippet}

{#snippet preview(inSheet: boolean)}
	{#if previewEntry}
		<FilePreview
			{target}
			entry={previewEntry}
			path={joinPath(path, previewEntry.name)}
			{canWrite}
			{readOnlyReason}
			{saveHint}
			{inSheet}
			bind:dirty
			onclose={closePreview}
			{onsaved}
		/>
	{/if}
{/snippet}

{#if guides}<GoldenReticle golden={false} lines={guideLines} />{/if}

{#if runningPods.length === 0}
	<Card size="md">
		<EmptyState
			title="No running pods"
			description="Files are read from a running pod. Start the app to browse them."
		>
			{#snippet icon()}<Icon icon={Boxes} />{/snippet}
			<Button size="sm" href="?tab=overview">Open overview</Button>
		</EmptyState>
	</Card>
{:else if noShell}
	<Card size="md">
		<EmptyState
			title="This image has no shell"
			description="Orchard reads files through a shell inside the container, so this app's files can't be browsed. The terminal won't open either."
		>
			{#snippet icon()}<Icon icon={TerminalSquare} />{/snippet}
			<Button size="sm" icon={ScrollText} href="?tab=observe&view=logs">View logs</Button>
		</EmptyState>
	</Card>
{:else}
	<div class="files" bind:clientWidth={width} bind:this={root}>
		<div class="toolbar" class:toolbar--compact={compact} data-guide="toolbar">
			<div class="nav">
				<Button
					size="sm"
					shape="capsule"
					icon={ArrowUp}
					label="Up one level"
					tooltip="Up one level"
					disabled={path === '/'}
					onclick={goUp}
				/>
				<PathBar {path} hrefFor={(p) => hrefFor({ path: p, file: null })} onnavigate={navigate}>
					{@render fact()}
				</PathBar>
			</div>
			<div class="tools">
				<div class="filter">
					<Input
						bind:value={filter}
						bind:element={filterInput}
						size="sm"
						shape="capsule"
						icon={Search}
						placeholder={compact ? 'Filter' : 'Filter this folder'}
						aria-label="Filter this folder"
						onkeydown={(e: KeyboardEvent) => {
							if (e.key === 'Escape') filter = '';
							if (e.key === 'ArrowDown') {
								e.preventDefault();
								listingRef?.focusFirst();
							}
						}}
					/>
				</div>
				{#if compact}
					<Button
						size="sm"
						shape="capsule"
						icon={showHidden ? Eye : EyeOff}
						aria-pressed={showHidden}
						label={showHidden ? 'Hide dotfiles' : 'Show dotfiles'}
						tooltip={showHidden ? 'Hide dotfiles' : 'Show dotfiles'}
						onclick={() => (showHidden = !showHidden)}
					/>
				{:else}
					<Button
						size="sm"
						shape="capsule"
						icon={showHidden ? Eye : EyeOff}
						aria-pressed={showHidden}
						tooltip={showHidden ? 'Hide dotfiles' : 'Show dotfiles'}
						onclick={() => (showHidden = !showHidden)}
					>
						{hidden ? `${hidden} hidden` : 'Hidden'}
					</Button>
				{/if}
				{#if runningPods.length > 1}
					<span class="pod">
						<Menu placement="bottom-end">
							{#snippet trigger(attrs, isOpen)}
								<SelectTrigger
									shape="capsule"
									{...attrs}
									open={isOpen}
									size="sm"
									mono
									value={podLabel(podName)}
									placeholder="Pick a pod"
								/>
							{/snippet}
							{#each runningPods as pod (pod.name)}
								<MenuItem
									icon={Boxes}
									checked={pod.name === podName}
									onclick={() => choosePod(pod.name)}
								>
									{podLabel(pod.name)}
								</MenuItem>
							{/each}
						</Menu>
					</span>
				{/if}
			</div>
			<div class="acts">
				{#snippet newFolder(disabled: boolean)}
					{#if compact}
						<Button
							size="sm"
							shape="capsule"
							icon={FolderPlus}
							label="New folder"
							{disabled}
							onclick={startNewFolder}
						/>
					{:else}
						<Button size="sm" shape="capsule" icon={FolderPlus} {disabled} onclick={startNewFolder}>
							New folder
						</Button>
					{/if}
				{/snippet}
				{#snippet upload(attrs: Record<string, unknown>, disabled: boolean)}
					{#if compact}
						<Button size="sm" shape="capsule" icon={Upload} label="Upload" {disabled} {...attrs} />
					{:else}
						<Button
							size="sm"
							shape="capsule"
							icon={Upload}
							iconRight={ChevronDown}
							{disabled}
							{...attrs}
						>
							Upload
						</Button>
					{/if}
				{/snippet}
				{#if canWrite}
					{@render newFolder(false)}
					<Menu placement="bottom-end">
						{#snippet trigger(attrs)}
							{@render upload(attrs, false)}
						{/snippet}
						<MenuItem icon={FileUp} onclick={() => fileInput?.click()}>Files</MenuItem>
						<MenuItem icon={FolderUp} onclick={() => folderInput?.click()}>Folder</MenuItem>
					</Menu>
				{:else}
					<Tooltip text={readOnlyReason || 'Loading this folder'}>
						{@render newFolder(true)}
					</Tooltip>
					<Tooltip text={readOnlyReason || 'Loading this folder'}>
						{@render upload({}, true)}
					</Tooltip>
				{/if}
			</div>
		</div>

		<div class="body" class:body--split={split && !!previewEntry}>
			<div
				class="pane drop"
				data-guide="list"
				role="region"
				aria-label="Files in {path}"
				{ondragenter}
				{ondragover}
				{ondragleave}
				{ondrop}
			>
				{#if listingError && !listing}
					{#if listingError.status === 404}
						<EmptyState
							kind="error"
							title="This folder doesn't exist"
							description="{path} isn't in this pod."
						>
							<Button size="sm" icon={ArrowUp} onclick={goUp}>Up one level</Button>
						</EmptyState>
					{:else}
						<EmptyState
							kind="error"
							title="Couldn't load this folder"
							description={describeFileError(listingError, 'list')}
							onretry={refresh}
						/>
					{/if}
				{:else if !listing}
					<span class="sr-only" role="status">Loading this folder</span>
					<Skeleton>
						<FileListing
							entries={SAMPLE}
							path="/"
							mounts={[]}
							canWrite={false}
							{readOnlyReason}
							downloadHref={() => ''}
							onopen={() => {}}
							onaction={() => {}}
							onup={() => {}}
						/>
					</Skeleton>
				{:else if listing.entries.length === 0}
					<EmptyState
						title="No files in this folder"
						description={canWrite ? 'Drop files here or upload them.' : undefined}
					>
						{#snippet icon()}<Icon icon={FolderOpen} />{/snippet}
						{#if canWrite}
							<Button size="sm" icon={Upload} onclick={() => fileInput?.click()}
								>Upload files</Button
							>
						{:else}
							<Button size="sm" icon={ArrowUp} onclick={goUp}>Up one level</Button>
						{/if}
					</EmptyState>
				{:else if shown.length === 0}
					{#if filter}
						<EmptyState
							kind="filtered"
							title="No files match “{filter}”"
							onclear={() => {
								filter = '';
								filterInput?.focus();
							}}
							clearLabel="Clear search"
						/>
					{:else}
						<EmptyState
							kind="filtered"
							title="Every file here is hidden"
							onclear={() => (showHidden = true)}
							clearLabel="Show dotfiles"
						/>
					{/if}
				{:else}
					<FileListing
						bind:this={listingRef}
						entries={shown}
						path={listing.path}
						{mounts}
						bind:sort
						selected={previewEntry?.name ?? null}
						{canWrite}
						{readOnlyReason}
						busy={stale}
						downloadHref={(e) => downloadUrl(target, joinPath(path, e.name))}
						onopen={open}
						{onaction}
						onup={goUp}
					/>
				{/if}
				{#if current?.truncated}
					<p class="more-note">
						This folder has more entries than Orchard lists. Showing the first {entries.length.toLocaleString()}.
					</p>
				{/if}
				{#if dragging}
					<div class="drop-cue" class:drop-cue--blocked={!canWrite}>
						{#if canWrite}
							<Icon icon={Upload} text="callout" weight="medium" />
							<span>Drop to upload to <span class="mono">{path}</span></span>
						{:else}
							<Icon icon={Lock} text="callout" weight="medium" />
							<span>{readOnlyReason}</span>
						{/if}
					</div>
				{/if}
			</div>
			{#if split && previewEntry}
				<aside
					in:swap
					class="pane side"
					data-guide="preview"
					aria-label="Preview of {previewEntry.name}"
				>
					{@render preview(false)}
				</aside>
			{/if}
		</div>

		{#if queue.items.length}
			<UploadTray {queue} />
		{/if}
	</div>
{/if}

<FilePicker bind:element={fileInput} multiple onchange={onPicked} />
<FilePicker bind:element={folderInput} directory onchange={onPicked} />

{#if !split}
	<Sheet
		open={!!previewEntry}
		title={previewEntry?.name}
		size="lg"
		dismissable={!dirty}
		onclose={closePreview}
	>
		{@render preview(true)}
	</Sheet>
{/if}

<RenameModal
	bind:open={newFolderOpen}
	title="New folder"
	label="Name"
	placeholder="uploads"
	icon={FolderPlus}
	actionLabel="Create"
	mono
	saving={creating}
	validate={validFileName}
	error={createError}
	onSave={createFolder}
/>

<RenameModal
	bind:open={renameOpen}
	title="Rename {renameTarget?.name ?? ''}"
	label="New name"
	value={renameTarget?.name ?? ''}
	mono
	saving={renaming}
	validate={validFileName}
	error={renameError}
	onSave={rename}
/>

<ConfirmModal
	bind:open={deleteOpen}
	title={deleteCopy.title}
	description={deleteCopy.description}
	confirmText={deleteCopy.confirm}
	confirmLabel="Delete"
	onconfirm={remove}
	oncancel={() => (deleteTarget = null)}
/>

<ConfirmModal
	bind:open={replaceOpen}
	title={replaceNames.length === 1
		? `Replace ${replaceNames[0]}?`
		: `Replace ${replaceNames.length} files?`}
	description={replaceNames.length === 1
		? 'A file with this name is already here. Replacing it overwrites its contents.'
		: 'Files with these names are already here. Replacing them overwrites their contents.'}
	confirmLabel="Replace"
	onconfirm={() => queue.replace(replaceIds)}
	oncancel={() => queue.skip(replaceIds)}
>
	{#if replaceNames.length > 1}
		<ul class="names">
			{#each replaceNames.slice(0, 6) as name (name)}<li>{name}</li>{/each}
			{#if replaceNames.length > 6}<li class="more">and {replaceNames.length - 6} more</li>{/if}
		</ul>
	{/if}
</ConfirmModal>

<ConfirmModal
	bind:open={discardOpen}
	title="Discard your changes?"
	description="Your edits to {previewEntry?.name ?? 'this file'} haven't been saved."
	confirmLabel="Discard"
	cancelLabel="Keep editing"
	onconfirm={discard}
	oncancel={() => (pendingDiscard = null)}
/>

<style>
	.files {
		--pane-h: 32rem;
		--pane-pad: var(--space-4);
		display: flex;
		flex-direction: column;
		gap: var(--gap-row);
		min-width: 0;
	}
	.toolbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--gap-related) var(--gap-card);
		min-width: 0;
	}
	.nav,
	.tools,
	.acts {
		display: flex;
		align-items: center;
		gap: var(--gap-related);
		min-width: 0;
	}
	.nav {
		flex: 1 1 24rem;
	}
	.tools {
		flex: 0 1 auto;
	}
	.acts {
		flex: 0 0 auto;
		margin-left: auto;
	}
	.filter {
		flex: 1 1 12rem;
		min-width: 8rem;
	}
	.pod {
		display: flex;
		flex-shrink: 0;
	}
	.fact {
		display: inline-flex;
		align-items: center;
		gap: var(--gap-related);
		flex-shrink: 0;
		color: var(--text-muted);
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
		white-space: nowrap;
	}
	.fact :global(svg) {
		flex-shrink: 0;
	}
	.fact--container {
		color: var(--status-warning);
	}
	.fact-text {
		text-box: trim-both cap alphabetic;
	}
	.fact--compact .fact-text {
		display: none;
	}
	.toolbar--compact {
		column-gap: var(--gap-related);
	}
	.toolbar--compact .tools {
		flex: 1 1 0;
	}
	.toolbar--compact .filter {
		flex-basis: 6rem;
		min-width: 6rem;
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-items: start;
		gap: var(--gap-card);
		min-width: 0;
	}
	.body--split {
		grid-template-columns: minmax(0, 1fr) minmax(22rem, 1fr);
	}
	.pane {
		position: relative;
		display: flex;
		flex-direction: column;
		min-width: 0;
		border-radius: calc(var(--section-r, var(--radius-card)) * var(--corner-scale));
		corner-shape: var(--corner);
		background: var(--bg-surface);
		box-shadow: var(--shadow-raised);
		overflow: clip;
	}
	.drop {
		max-height: var(--pane-h);
	}
	.side {
		height: var(--pane-h);
		padding: var(--pane-pad);
	}
	.more-note {
		flex-shrink: 0;
		margin: 0;
		padding: var(--space-3) var(--pane-pad);
		box-shadow: inset 0 1px 0 var(--border-default);
		color: var(--text-faint);
		font-size: var(--text-caption);
		line-height: var(--lh-caption);
	}
	.drop-cue {
		position: absolute;
		inset: 0;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--gap-related);
		background: color-mix(in oklab, var(--accent-7) 10%, var(--bg-surface));
		box-shadow: inset 0 0 0 1.5px var(--accent-7);
		color: var(--text-default);
		font-size: var(--text-callout);
		font-weight: var(--weight-medium);
		pointer-events: none;
	}
	.drop-cue--blocked {
		background: color-mix(in oklab, var(--neutral-10) 6%, var(--bg-surface));
		box-shadow: inset 0 0 0 1px var(--border-strong);
		color: var(--text-muted);
	}
	.mono {
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
	}
	.names {
		margin: 0;
		padding: var(--space-2) var(--space-3);
		border-radius: calc((var(--radius-card) - var(--card-pad)) * var(--corner-scale));
		corner-shape: var(--corner);
		background: var(--bg-sunken);
		font-feature-settings: var(--font-features-ident);
		--rond: var(--rond-ident);
		font-size: var(--text-caption);
		line-height: var(--lh-title-3);
		list-style: none;
	}
	.names .more {
		color: var(--text-muted);
	}
</style>
