import type { Filter, Settings } from '../filters/filter.ts';
import { linkOf, readLink } from '../filters/link.ts';
import { t } from './language.ts';
import { preview } from './styles.ts';

/** A look that the user saved. It is written like a shared link, so it is checked in the same way. */
interface Look {
  name: string;
  link: string;
}

const STORED = 'wackify-looks';
const LONGEST_NAME = 24;

const isLook = (value: unknown): value is Look =>
  typeof (value as Look)?.name === 'string' && typeof (value as Look).link === 'string';

/** Anything could be in the storage, so only what is really a look gets in. */
export function parseLooks(text: string | null): Look[] {
  try {
    const looks: unknown = JSON.parse(text ?? '[]');
    return Array.isArray(looks) ? looks.filter(isLook) : [];
  } catch {
    return [];
  }
}

/** The name of the effect with the first number that is free. */
export function nextName(looks: Look[], effect: string): string {
  let number = 1;
  while (looks.some(({ name }) => name === `${effect} ${number}`)) number++;
  return `${effect} ${number}`;
}

interface Options {
  filters: Filter[];
  /** The look on screen. */
  current: () => { filter: Filter; settings: Settings };
  use: (filter: Filter, settings: Settings) => void;
  /** Some effects cannot be used all the time. */
  allows: (filter: Filter) => boolean;
}

/** The looks the user saved. They stay in this browser. */
export class MyLooks {
  private readonly options: Options;
  private readonly list = document.getElementById('my-looks')!;
  private readonly saveButton = document.getElementById('save-look') as HTMLButtonElement;
  private readonly editButton = document.getElementById('edit-looks') as HTMLButtonElement;
  private readonly problem = document.getElementById('look-problem')!;
  private editing = false;
  private shown: { link: string; filter: Filter; button: HTMLButtonElement }[] = [];

  constructor(options: Options) {
    this.options = options;
    this.saveButton.addEventListener('click', () => this.save());
    this.editButton.addEventListener('click', () => {
      this.editing = !this.editing;
      this.build();
    });
    // Another tab changed them.
    addEventListener('storage', ({ key }) => key === STORED && this.build());
  }

  /** Marks the look on screen, if it is one of these. */
  mark() {
    const { filter, settings } = this.options.current();
    const link = linkOf(filter, settings);
    let known = false;
    for (const look of this.shown) {
      known ||= look.link === link;
      look.button.setAttribute('aria-pressed', String(look.link === link));
      look.button.disabled = !this.options.allows(look.filter);
    }
    this.saveButton.setAttribute('aria-disabled', String(known));
    this.saveButton.textContent = known ? t('Look saved') : t('Save this look');
  }

  build() {
    const looks = this.read().flatMap((look) => {
      const found = readLink(this.options.filters, look.link);
      return found ? [{ look, ...found }] : [];
    });
    this.editing &&= looks.length > 0;
    this.editButton.hidden = !looks.length;
    this.saveButton.hidden = this.editing;
    this.editButton.textContent = this.editing ? t('Done') : t('Edit');
    this.list.className = this.editing ? 'edit-looks' : 'styles';
    this.list.hidden = !looks.length;
    this.shown = [];
    this.list.replaceChildren(
      ...looks.map(({ look, filter, settings }) => {
        const picture = preview(filter, settings);
        if (this.editing) return this.editor(look, picture);
        const button = document.createElement('button');
        button.type = 'button';
        button.append(picture, look.name);
        button.addEventListener('click', () => this.options.use(filter, settings));
        this.shown.push({ link: linkOf(filter, settings), filter, button });
        return button;
      }),
    );
    this.mark();
  }

  private editor(look: Look, picture: HTMLCanvasElement): HTMLElement {
    const row = document.createElement('div');
    const input = document.createElement('input');
    input.maxLength = LONGEST_NAME;
    input.autocomplete = 'off';
    const remove = document.createElement('button');
    remove.type = 'button';
    const showName = (name: string) => {
      input.value = name;
      input.setAttribute('aria-label', t('Name of {name}', { name }));
      remove.setAttribute('aria-label', t('Delete {name}', { name }));
    };
    showName(look.name);
    // Building the list again here would lose the click that ended the writing.
    input.addEventListener('change', () => {
      const name = input.value.trim() || look.name;
      this.write(this.read().map((l) => (l.link === look.link ? { ...l, name } : l)));
      showName(name);
    });
    remove.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>';
    remove.addEventListener('click', () => {
      const at = [...this.list.children].indexOf(row);
      this.write(this.read().filter(({ link }) => link !== look.link));
      this.build();
      const buttons = this.list.querySelectorAll('button');
      (buttons[Math.min(at, buttons.length - 1)] ?? this.saveButton).focus();
    });
    row.append(picture, input, remove);
    return row;
  }

  private save() {
    if (this.saveButton.getAttribute('aria-disabled') === 'true') return;
    const { filter, settings } = this.options.current();
    const looks = this.read();
    this.write([...looks, { name: nextName(looks, t(filter.name)), link: linkOf(filter, settings) }]);
    this.build();
  }

  // Always from the storage, because another tab may have changed them.
  private read(): Look[] {
    try {
      return parseLooks(localStorage.getItem(STORED));
    } catch {
      return [];
    }
  }

  private write(looks: Look[]) {
    this.problem.hidden = true;
    try {
      localStorage.setItem(STORED, JSON.stringify(looks));
    } catch {
      this.problem.hidden = false;
    }
  }
}
