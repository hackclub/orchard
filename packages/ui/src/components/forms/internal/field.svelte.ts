import { getContext, onDestroy, setContext, untrack } from 'svelte';

const KEY = Symbol('orchard-ui-field');
const NATIVE =
  'input:not([type=hidden], [type=checkbox], [type=radio], [type=button], [type=submit], [type=reset]), select, textarea';

type Claim = { id: () => string | undefined; group: boolean };

export function ids(...values: unknown[]): string | undefined {
  const list = values.filter((value) => typeof value === 'string' && value !== '');
  return list.length ? list.join(' ') : undefined;
}

type FieldOptions = {
  uid: string;
  htmlFor: () => string | undefined;
  described: () => boolean;
  invalid: () => boolean;
  required: () => boolean;
};

export class FieldState {
  #options: FieldOptions;
  #claims = $state.raw<Claim[]>([]);
  #nativeId = $state<string>();

  constructor(options: FieldOptions) {
    this.#options = options;
  }

  get fallbackId() {
    return this.#options.htmlFor() ?? `${this.#options.uid}-control`;
  }

  get messageId() {
    return `${this.#options.uid}-message`;
  }

  get describedby() {
    return this.#options.described() ? this.messageId : undefined;
  }

  get invalid() {
    return this.#options.invalid();
  }

  get required() {
    return this.#options.required();
  }

  get labelFor() {
    const owner = this.#claims[0];
    if (this.#options.htmlFor()) return this.#options.htmlFor();
    if (owner?.group) return undefined;
    return owner?.id() ?? this.#nativeId ?? this.fallbackId;
  }

  claim(claim: Claim) {
    this.#claims = untrack(() => [...this.#claims, claim]);
    return () => {
      this.#claims = untrack(() => this.#claims.filter((other) => other !== claim));
    };
  }

  owns(claim: Claim) {
    return this.#claims[0] === claim;
  }

  wireNative = (root: HTMLElement) => {
    $effect(() => {
      if (this.#claims.length) return;
      const htmlFor = this.#options.htmlFor();
      const { describedby, invalid, required, fallbackId } = this;
      let undo = () => {};
      const sync = () => {
        undo();
        const el = htmlFor
          ? root.querySelector(`#${CSS.escape(htmlFor)}`)
          : root.querySelector(NATIVE);
        if (!el) {
          this.#nativeId = undefined;
          undo = () => {};
          return;
        }
        if (!el.id) el.id = fallbackId;
        this.#nativeId = el.id;
        const own = el.getAttribute('aria-describedby');
        const next: Record<string, string | undefined> = {
          'aria-describedby': describedby && ids(own, describedby),
          'aria-invalid': invalid ? 'true' : undefined,
          'aria-required': required ? 'true' : undefined
        };
        const before = Object.entries(next).flatMap(([name, value]) => {
          if (!value) return [];
          const previous = el.getAttribute(name);
          el.setAttribute(name, value);
          return [[name, previous] as const];
        });
        undo = () => {
          for (const [name, previous] of before) {
            if (previous === null) el.removeAttribute(name);
            else el.setAttribute(name, previous);
          }
        };
      };
      untrack(sync);
      const observer = new MutationObserver(sync);
      observer.observe(root, { childList: true, subtree: true });
      return () => {
        observer.disconnect();
        undo();
      };
    });
  };
}

export function provideField(options: FieldOptions) {
  return setContext(KEY, new FieldState(options));
}

export function useField(id: () => string | undefined, group: () => boolean = () => false) {
  const field = getContext<FieldState | undefined>(KEY);
  const claim: Claim = {
    id,
    get group() {
      return group();
    }
  };
  if (field) onDestroy(field.claim(claim));
  const owner = $derived(field?.owns(claim) ? field : undefined);
  return {
    get id() {
      return id() ?? (group() ? undefined : owner?.fallbackId);
    },
    get describedby() {
      return owner?.describedby;
    },
    get invalid() {
      return owner?.invalid ?? false;
    },
    get required() {
      return owner?.required || undefined;
    }
  };
}
