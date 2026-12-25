import { getContext, onDestroy, setContext, untrack } from 'svelte';

const KEY = Symbol('orchard-ui-field');
const NATIVE =
  'input:not([type=hidden], [type=checkbox], [type=radio], [type=button], [type=submit], [type=reset]), select, textarea';

type Claim = { id: () => string | undefined; group: boolean; named: boolean };

export function ids(...values: unknown[]): string | undefined {
  const list = values.filter((value) => typeof value === 'string' && value !== '');
  return list.length ? list.join(' ') : undefined;
}

type FieldOptions = {
  uid: string;
  labelled: () => boolean;
  htmlFor: () => string | undefined;
  described: () => boolean;
  invalid: () => boolean;
  required: () => boolean;
};

export class FieldState {
  #options: FieldOptions;
  #claims = $state.raw<Claim[]>([]);
  #nativeId = $state<string>();
  #nativeTarget = $state(false);

  constructor(options: FieldOptions) {
    this.#options = options;
  }

  get fallbackId() {
    return this.#options.htmlFor() ?? `${this.#options.uid}-control`;
  }

  get labelId() {
    return this.#options.labelled() ? `${this.#options.uid}-label` : undefined;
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
    const owner = this.owner;
    if (this.#options.htmlFor()) return this.#options.htmlFor();
    if (owner?.group) return undefined;
    return owner?.id() ?? this.#nativeId ?? this.fallbackId;
  }

  get owner(): Claim | undefined {
    const htmlFor = this.#options.htmlFor();
    const target = htmlFor && this.#claims.find((claim) => claim.id() === htmlFor);
    if (target) return target;
    if (htmlFor && this.#nativeTarget) return undefined;
    const open = htmlFor ? this.#claims.filter((claim) => !claim.id()) : this.#claims;
    return open.find((claim) => !claim.named) ?? open[0];
  }

  claim(claim: Claim) {
    this.#claims = untrack(() => [...this.#claims, claim]);
    return () => {
      this.#claims = untrack(() => this.#claims.filter((other) => other !== claim));
    };
  }

  owns(claim: Claim) {
    return this.owner === claim;
  }

  wireNative = (root: HTMLElement) => {
    $effect(() => {
      const { owner } = this;
      const htmlFor = this.#options.htmlFor();
      if (owner && (!htmlFor || owner.id() === htmlFor)) return;
      const { describedby, invalid, required, fallbackId } = this;
      let undo = () => {};
      const sync = () => {
        undo();
        undo = () => {};
        const found = root.querySelectorAll(htmlFor ? `#${CSS.escape(htmlFor)}` : NATIVE);
        this.#nativeTarget = !!htmlFor && found.length > (owner && !owner.group ? 1 : 0);
        if (owner) return;
        const el = found[0];
        if (!el) {
          this.#nativeId = undefined;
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

export function useField(
  id: () => string | undefined,
  named: () => boolean,
  group: () => boolean = () => false
) {
  const field = getContext<FieldState | undefined>(KEY);
  const claim: Claim = {
    id,
    get group() {
      return group();
    },
    get named() {
      return named();
    }
  };
  if (field) onDestroy(field.claim(claim));
  const owner = $derived(field?.owns(claim) ? field : undefined);
  return {
    get id() {
      return id() ?? (group() ? undefined : owner?.fallbackId);
    },
    get labelId() {
      return owner?.labelId;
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
