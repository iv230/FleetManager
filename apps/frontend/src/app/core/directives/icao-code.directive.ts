import { DestroyRef, Directive, ElementRef, inject, input, Renderer2 } from '@angular/core';

export type IcaoKind = 'airline' | 'aircraft' | 'airport' | 'bases';

@Directive({
  selector: 'input[appIcaoCode]',
  host: { '(beforeinput)': 'preventInvalidCharacter($event)' },
})
export class IcaoCodeDirective {
  private readonly input = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private readonly renderer = inject(Renderer2);
  private readonly destroyRef = inject(DestroyRef);

  readonly appIcaoCode = input<IcaoKind | ''>('airport');

  private clean(value: string): string {
    const kind = this.appIcaoCode();

    if (kind === 'bases') return value.replace(/[^A-Za-z, ]/g, '').toUpperCase();
    if (kind === 'aircraft') return value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();

    return value.replace(/[^A-Za-z]/g, '').toUpperCase();
  }

  constructor() {
    // Normalize before Angular's value accessor reads the field, including after IME composition.
    for (const event of ['input', 'compositionend']) {
      const stop = this.renderer.listen(
        this.input,
        event,
        (edit: InputEvent) => {
          if (!edit.isComposing) this.normalize();
        },
        { capture: true },
      );
      this.destroyRef.onDestroy(stop);
    }
  }

  protected preventInvalidCharacter(event: InputEvent): void {
    // Reject invalid keystrokes before they can replace selected text.
    if (!event.isComposing && event.data && !this.clean(event.data)) {
      event.preventDefault();
    }
  }

  private normalize(): void {
    const { value, selectionStart } = this.input;
    const caret = selectionStart ?? value.length;
    const kind = this.appIcaoCode();
    const codeLength = kind === 'bases' ? value.length : kind === 'airline' ? 3 : 4;
    const suffix = this.clean(value.slice(caret)).slice(0, codeLength);
    const prefix = this.clean(value.slice(0, caret)).slice(0, codeLength - suffix.length);
    const code = prefix + suffix;

    if (value === code) return;

    this.input.value = code;
    this.input.setSelectionRange(prefix.length, prefix.length);
  }
}
