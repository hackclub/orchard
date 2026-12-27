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
  group?: () => boolean;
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
    if (this.#options.group?.()) return undefined;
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
      if (this.#options.group?.()) return;
      const { owner } = this;
      const htmlFor = this.#options.htmlFor();
      if (owner && (!htmlFor || owner.id() === htmlFor)) return;
      const { describedby, invalid, required, fallbackId } = this;
      const own = new Map<string, string | null>();
      let wired: Element | undefined;
      const absorb = (records: MutationRecord[]) => {
        for (const { target, attributeName: name } of records) {
          if (name && target === wired && own.has(name)) own.set(name, wired.getAttribute(name));
        }
      };
      const undo = () => {
        for (const [name, value] of own) {
          if (value === null) wired?.removeAttribute(name);
          else wired?.setAttribute(name, value);
        }
        own.clear();
        wired = undefined;
      };
      const sync = () => {
        undo();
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
        wired = el;
        const next: Record<string, string | undefined> = {
          'aria-describedby': describedby && ids(el.getAttribute('aria-describedby'), describedby),
          'aria-invalid': invalid ? 'true' : undefined,
          'aria-required': required ? 'true' : undefined
        };
        for (const [name, value] of Object.entries(next)) {
          if (!value) continue;
          own.set(name, el.getAttribute(name));
          el.setAttribute(name, value);
        }
      };
      const observer = new MutationObserver((records) => {
        absorb(records);
        sync();
        observer.takeRecords();
      });
      untrack(sync);
      observer.observe(root, {
        childList: true,
        subtree: true,
        attributeFilter: ['aria-describedby', 'aria-invalid', 'aria-required']
      });
      return () => {
        absorb(observer.takeRecords());
        observer.disconnect();
        undo();
      };
    });
  };
}

export function provideField(options: FieldOptions) {
  return setContext(KEY, new FieldState(options));
}

export function useFieldLabel() {
  const field = getContext<FieldState | undefined>(KEY);
  return () => field?.labelId;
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
