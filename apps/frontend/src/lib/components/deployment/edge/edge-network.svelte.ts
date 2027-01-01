import { createQuery } from '@tanstack/svelte-query';
import { queryClient } from '$lib/query';
import { toasts } from '$lib/stores';
import {
	checkEdge,
	edgeErrorCode,
	edgeKey,
	edgeQueryOptions,
	saveEdgePresets,
	updateEdgeDomain,
	type DeploymentEdge,
	type EdgeDomain,
	type EdgeDomainPatch,
	type EdgePresets,
	type EdgeProvider,
	type LockMode
} from './edge-api';
import { PROVIDER_NAMES, blockedReason, usesProvider } from './edge-health';

function message(err: unknown) {
	return err instanceof Error ? err.message : undefined;
}

function fail(title: string, err: unknown) {
	toasts.add({ title, description: message(err), color: 'error' });
}

export class EdgeNetwork {
	#deploymentId: () => string;
	#query: { readonly data: unknown; refetch: () => Promise<unknown> };

	busyId = $state<string | null>(null);
	checkingId = $state<string | null>(null);
	pending = $state<{ ingressId: string; provider: EdgeProvider } | null>(null);

	recordOpen = $state(false);
	recordId = $state<string | null>(null);

	switchOpen = $state(false);
	switchId = $state<string | null>(null);
	switchTo = $state<EdgeProvider>('direct');

	vercelOpen = $state(false);
	vercelId = $state<string | null>(null);

	#autoChecked = new Set<string>();

	constructor(deploymentId: () => string) {
		this.#deploymentId = deploymentId;
		this.#query = createQuery(() => edgeQueryOptions(deploymentId()));
		$effect(() => {
			const data = this.data;
			const id = deploymentId();
			if (!data || this.#autoChecked.has(id)) return;
			if (!data.domains.some((d) => d.checkedAt === null)) return;
			this.#autoChecked.add(id);
			void this.#quietCheck(id);
		});
	}

	async #quietCheck(id: string) {
		try {
			queryClient.setQueryData(edgeKey(id), await checkEdge(id));
		} catch {
			return;
		}
	}

	get data(): DeploymentEdge | null {
		const edge = this.#query.data as DeploymentEdge | undefined;
		return edge?.available ? edge : null;
	}

	get showRules(): boolean {
		return !!this.data && usesProvider(this.data);
	}

	domain(ingressId: string | null): EdgeDomain | null {
		if (!ingressId) return null;
		return this.data?.domains.find((d) => d.ingressId === ingressId) ?? null;
	}

	providerOf(d: EdgeDomain): EdgeProvider {
		return this.pending?.ingressId === d.ingressId ? this.pending.provider : d.provider;
	}

	#store(next: DeploymentEdge) {
		queryClient.setQueryData(edgeKey(this.#deploymentId()), next);
	}

	showRecord(d: EdgeDomain) {
		this.recordId = d.ingressId;
		this.recordOpen = true;
	}

	showVercel(d: EdgeDomain) {
		this.vercelId = d.ingressId;
		this.vercelOpen = true;
	}

	async check(d: EdgeDomain) {
		if (this.checkingId) return;
		this.checkingId = d.ingressId;
		try {
			this.#store(await checkEdge(this.#deploymentId()));
		} catch (err) {
			fail("Couldn't check", err);
		} finally {
			this.checkingId = null;
		}
	}

	async patch(d: EdgeDomain, patch: EdgeDomainPatch): Promise<boolean> {
		this.busyId = d.ingressId;
		try {
			this.#store(await updateEdgeDomain(this.#deploymentId(), d.ingressId, patch));
			return true;
		} catch (err) {
			const code = edgeErrorCode(err);
			fail("Couldn't update the domain", err);
			if (code) void this.#query.refetch();
			return false;
		} finally {
			this.busyId = null;
		}
	}

	setLock(d: EdgeDomain, lock: LockMode) {
		if (lock !== d.lock) void this.patch(d, { lock });
	}

	setPaused(d: EdgeDomain, rulesPaused: boolean) {
		void this.patch(d, { rulesPaused });
	}

	#showSwitch(d: EdgeDomain, to: EdgeProvider) {
		this.switchId = d.ingressId;
		this.switchTo = to;
		this.switchOpen = true;
	}

	showSwitch(d: EdgeDomain) {
		this.#showSwitch(d, d.provider);
	}

	choose(d: EdgeDomain, next: EdgeProvider) {
		if (next === d.provider) return;
		const reason = blockedReason(d, next);
		if (reason) {
			toasts.add({
				title: `Can't use ${PROVIDER_NAMES[next]}`,
				description: reason,
				color: 'error'
			});
			return;
		}
		this.#showSwitch(d, next);
	}

	async startSwitch() {
		const d = this.domain(this.switchId);
		if (!d) return;
		this.pending = { ingressId: d.ingressId, provider: this.switchTo };
		const ok = await this.patch(d, { provider: this.switchTo });
		this.pending = null;
		if (ok && !this.domain(d.ingressId)?.move) this.switchOpen = false;
	}

	async cancelSwitch() {
		const d = this.domain(this.switchId);
		if (!d?.move) return;
		const back = d.move.from;
		if (!(await this.patch(d, { provider: back }))) return;
		if (this.domain(d.ingressId)?.move) this.switchTo = back;
		else this.switchOpen = false;
	}

	async skipCheck() {
		const d = this.domain(this.switchId);
		if (d?.move) await this.patch(d, { skipChecks: true });
	}

	async saveRules(patch: Partial<EdgePresets>): Promise<boolean> {
		const key = edgeKey(this.#deploymentId());
		const before = queryClient.getQueryData<DeploymentEdge>(key);
		if (before) {
			queryClient.setQueryData<DeploymentEdge>(key, {
				...before,
				presets: { ...before.presets, ...patch },
				applied: false,
				rulesError: null
			});
		}
		try {
			this.#store(await saveEdgePresets(this.#deploymentId(), patch));
			return true;
		} catch (err) {
			if (before) queryClient.setQueryData(key, before);
			fail("Couldn't save the rules", err);
			return false;
		}
	}
}
