function copyFromField(text: string): boolean {
	const field = document.createElement('textarea');
	const back = document.activeElement;
	field.value = text;
	field.readOnly = true;
	field.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
	(document.querySelector('dialog[open]') ?? document.body).appendChild(field);
	field.select();
	let ok = false;
	try {
		ok = document.execCommand('copy');
	} catch {
		ok = false;
	}
	field.remove();
	if (back instanceof HTMLElement) back.focus({ preventScroll: true });
	return ok;
}

export async function copyText(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		return copyFromField(text);
	}
}
