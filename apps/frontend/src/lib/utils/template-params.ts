import type { ParamDef } from '@orchardlabs/ui';

function unitOf(name: string) {
	if (/gi$/i.test(name)) return 'GiB';
	if (/mi$/i.test(name)) return 'MiB';
	if (/interval|seconds/i.test(name)) return 'sec';
	return undefined;
}

export function templateParam(param: ParamDef): ParamDef {
	if (param.type === 'number') return { ...param, unit: param.unit ?? unitOf(param.name) };
	if (param.type === 'secret')
		return { ...param, placeholder: param.placeholder || 'Generated on deploy' };
	return param;
}
