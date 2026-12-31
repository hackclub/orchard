export interface VisitOrder {
	id: string;
	failing: boolean;
}

export function visitOrder(
	held: VisitOrder | null,
	id: string | null | undefined,
	failing: boolean | null | undefined
): VisitOrder | null {
	if (!id) return null;
	if (held?.id === id) return held;
	if (failing == null) return null;
	return { id, failing };
}
