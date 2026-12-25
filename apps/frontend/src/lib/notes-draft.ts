export interface NotesDraft {
	value: string;
	baseline: string;
	remote: string;
	changed: boolean;
}

export function newDraft(notes: string | null | undefined): NotesDraft {
	const text = notes ?? '';
	return { value: text, baseline: text, remote: text, changed: false };
}

export function isDirty(d: NotesDraft): boolean {
	return d.value.trim() !== d.baseline.trim();
}

export function receive(
	d: NotesDraft,
	incoming: string | null | undefined,
	focused: boolean
): NotesDraft {
	const next = incoming ?? '';
	if (!isDirty(d) && !focused) return newDraft(next);
	return { ...d, remote: next, changed: next.trim() !== d.baseline.trim() };
}

export function conflicted(d: NotesDraft, current: string | null | undefined): NotesDraft {
	const next = current ?? '';
	return { ...d, remote: next, changed: next.trim() !== d.baseline.trim() };
}

export function saved(d: NotesDraft, sent: string, stored: string | null | undefined): NotesDraft {
	const text = stored ?? sent.trim();
	const unchanged = d.value.trim() === sent.trim();
	return { value: unchanged ? text : d.value, baseline: text, remote: text, changed: false };
}

export function loadLatest(d: NotesDraft): NotesDraft {
	return newDraft(d.remote);
}

export function keepMine(d: NotesDraft): NotesDraft {
	return { ...d, baseline: d.remote, changed: false };
}

export function previousFor(d: NotesDraft): string | null {
	return d.baseline.trim() || null;
}
