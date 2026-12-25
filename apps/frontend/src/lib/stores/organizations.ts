import { writable, get } from 'svelte/store';
import { browser } from '$app/environment';

export interface Organization {
	id: string;
	name: string;
	slug: string;
	description?: string;
	avatarUrl?: string;
	plan?: string | null;
	myRole?: 'owner' | 'admin' | 'member' | 'guest' | null;
	myPermissions?: string[];
	ssoRequired?: boolean;
	workspaces?: unknown[];
	members?: unknown[];
}

const STORAGE_KEY = 'selectedOrganizationId';

export function canOpenOrgSettings(org: Organization | null): boolean {
	return (
		org?.myRole === 'owner' ||
		org?.myRole === 'admin' ||
		!!org?.myPermissions?.includes('org.audit.read')
	);
}

const organizationsList = writable<Organization[]>([]);
const selectedOrg = writable<Organization | null>(null);
const loadingState = writable(false);

export function loadSelectedFromStorage() {
	if (!browser) return null;
	return localStorage.getItem(STORAGE_KEY);
}

function saveSelectedToStorage(orgId: string | null) {
	if (!browser) return;
	if (orgId) {
		localStorage.setItem(STORAGE_KEY, orgId);
	} else {
		localStorage.removeItem(STORAGE_KEY);
	}
}

function setSelected(org: Organization | null) {
	selectedOrg.set(org);
	saveSelectedToStorage(org?.id ?? null);
}

function selectById(id: string) {
	const orgs = get(organizationsList);
	const org = orgs.find((o) => o.id === id);
	if (org) {
		setSelected(org);
	}
}

function initializeSelected(preferredSlug?: string | null) {
	const storedId = loadSelectedFromStorage();
	const orgs = get(organizationsList);

	// The org in the URL wins over the last-selected org in localStorage,
	// otherwise the sidebar mounts with the stored org and visibly flips to
	// the URL's org a frame later when [orgSlug]/+layout corrects it.
	if (preferredSlug) {
		const org = orgs.find((o) => o.slug === preferredSlug && !o.ssoRequired);
		if (org) {
			setSelected(org);
			return;
		}
	}

	if (storedId) {
		const org = orgs.find((o) => o.id === storedId && !o.ssoRequired);
		if (org) {
			selectedOrg.set(org);
			return;
		}
	}

	const firstOpen = orgs.find((o) => !o.ssoRequired);
	if (firstOpen) {
		setSelected(firstOpen);
	}
}

function getDefaultSlug(): string | null {
	const storedId = loadSelectedFromStorage();
	const orgs = get(organizationsList);

	if (storedId) {
		const org = orgs.find((o) => o.id === storedId && !o.ssoRequired);
		if (org) return org.slug;
	}

	return orgs.find((o) => !o.ssoRequired)?.slug ?? orgs[0]?.slug ?? null;
}

export const organizations = {
	subscribe: organizationsList.subscribe,
	set: organizationsList.set,
	update: organizationsList.update,
	setSelected,
	selectById,
	initializeSelected,
	getDefaultSlug,
	setLoading: loadingState.set
};

export const selectedOrganization = {
	subscribe: selectedOrg.subscribe
};

export const organizationsLoading = {
	subscribe: loadingState.subscribe
};
