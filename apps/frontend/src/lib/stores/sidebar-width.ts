export const SIDEBAR_EXPANDED_W = 256;
export const SIDEBAR_COLLAPSED_W = 60;

export function sidebarWidthPx(collapsed: boolean, mobile: boolean): number {
	if (mobile) return 0;
	return collapsed ? SIDEBAR_COLLAPSED_W : SIDEBAR_EXPANDED_W;
}
