const NOW = Date.UTC(2026, 11, 1, 12, 0, 0);
const SystemDate = Date;
const MOCK_FRAME = /\/mock\/|\.vite-temp|vite\.config/;

globalThis.Date = class extends SystemDate {
	constructor(...args) {
		if (args.length) super(...args);
		else super(NOW);
	}
	static now() {
		return NOW;
	}
};
Math.random = () => 0.5;

const { setInterval: every, setTimeout: later } = globalThis;
const fromMock = () => MOCK_FRAME.test(new Error().stack.split('\n')[3] ?? '');
const idle = () => {};

globalThis.setInterval = (fn, ms, ...rest) => every(fromMock() ? idle : fn, ms, ...rest);
globalThis.setTimeout = (fn, ms, ...rest) =>
	later(ms >= 1000 && fromMock() ? idle : fn, ms, ...rest);
