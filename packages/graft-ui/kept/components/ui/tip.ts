type TipText = string | null | undefined | false;

export function tip(text: TipText | ((el: HTMLElement) => TipText)) {
	return (el: HTMLElement) => {
		const shown = typeof text === 'function' ? text(el) : text;
		if (!shown) return;
		el.title = shown;
		return () => el.removeAttribute('title');
	};
}
