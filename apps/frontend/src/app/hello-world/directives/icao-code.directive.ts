import { DestroyRef, Directive, ElementRef, inject, Renderer2 } from '@angular/core';

const codeLength = 4;

function letters(value: string): string {
  return value.replace(/[^A-Za-z]/g, '').toUpperCase();
}

@Directive({
  selector: 'input[appIcaoCode]',
  host: { '(beforeinput)': 'preventInvalidCharacter($event)' },
})
export class IcaoCodeDirective {
  private readonly input = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private readonly renderer = inject(Renderer2);
  private readonly destroyRef = inject(DestroyRef);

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
    if (!event.isComposing && event.data && !letters(event.data)) {
      event.preventDefault();
    }
  }

  private normalize(): void {
    const { value, selectionStart } = this.input;
    const caret = selectionStart ?? value.length;
    const suffix = letters(value.slice(caret)).slice(0, codeLength);
    const prefix = letters(value.slice(0, caret)).slice(0, codeLength - suffix.length);
    const code = prefix + suffix;

    if (value === code) return;

    this.input.value = code;
    this.input.setSelectionRange(prefix.length, prefix.length);
  }
}
