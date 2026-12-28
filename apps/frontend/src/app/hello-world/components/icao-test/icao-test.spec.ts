import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControlName } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { icaoTestPath } from '@fleet-manager/contracts';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { IcaoTest } from './icao-test';

describe('IcaoTest', () => {
  let fixture: ComponentFixture<IcaoTest>;
  let http: HttpTestingController;
  let input: HTMLInputElement;
  let button: HTMLButtonElement;
  let status: HTMLElement;

  function enterCode(code: string): void {
    input.value = code;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function submit(code: string): void {
    enterCode(code);
    button.click();
    fixture.detectChanges();
  }

  function read(code: string | null): void {
    http.expectOne({ method: 'GET', url: icaoTestPath }).flush({ icaoCode: code });
    fixture.detectChanges();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [IcaoTest],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(IcaoTest);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    const root: HTMLElement = fixture.nativeElement;
    const field = root.querySelector('input');
    const submitButton = root.querySelector('button');
    const result = root.querySelector<HTMLElement>('[role="status"]');
    if (!field || !submitButton || !result) throw new Error('Missing ICAO test controls');
    input = field;
    button = submitButton;
    status = result;
  });

  afterEach(() => http.verify());

  it('displays the saved code independently of the input on startup', () => {
    expect(button.disabled).toBe(true);
    read('LFMN');
    expect(status.textContent).toContain('LFMN');
    expect(input.value).toBe('');
    expect(button.disabled).toBe(true);
  });

  it('enables submission only while the current code is valid', () => {
    read(null);
    expect(button.disabled).toBe(true);

    enterCode('lfm');
    expect(button.disabled).toBe(true);

    enterCode('lfmn');
    expect(button.disabled).toBe(false);

    enterCode('lfm');
    expect(button.disabled).toBe(true);
  });

  it('uses a placeholder instead of permanent help text', () => {
    read(null);
    expect(input.placeholder).toContain('LFMN');
    expect(fixture.nativeElement.querySelector('mat-hint')).toBeNull();
  });

  it('normalizes pasted text before the reactive control emits', () => {
    read(null);
    const field = fixture.debugElement.query(By.directive(FormControlName));
    const control = field.injector.get(FormControlName).control;
    const values: string[] = [];
    const subscription = control.valueChanges.subscribe((value) => values.push(value));

    input.value = ' l-f2mÉnZ';
    input.dispatchEvent(new InputEvent('input', { inputType: 'insertFromPaste' }));
    subscription.unsubscribe();

    expect(input.value).toBe('LFMN');
    expect(values).toEqual(['LFMN']);
    expect(input.selectionStart).toBe(4);
  });

  it('preserves the suffix and caret when editing in the middle', () => {
    read(null);
    input.value = 'Lf2xMN';
    input.setSelectionRange(4, 4);
    input.dispatchEvent(new Event('input'));
    expect(input.value).toBe('LFMN');
    expect(input.selectionStart).toBe(2);
  });

  it('blocks an invalid keystroke before it can replace selected letters', () => {
    read(null);
    input.value = 'LFMN';
    input.setSelectionRange(1, 3);
    const edit = new InputEvent('beforeinput', {
      cancelable: true,
      data: '2',
      inputType: 'insertText',
    });
    input.dispatchEvent(edit);
    expect(edit.defaultPrevented).toBe(true);
  });

  it.each(['', 'LFK', 'LFK2', 'LF K', 'LFÉA'])('rejects "%s" before sending', (code) => {
    read(null);
    enterCode(code);
    expect(button.disabled).toBe(true);
    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(input.getAttribute(code ? 'aria-invalid' : 'aria-required')).toBe('true');
    expect(fixture.nativeElement.querySelector('mat-error').textContent).toContain(
      code ? 'exactly 4 letters' : 'Enter an ICAO code',
    );
  });

  it('rejects direct form submission even when the disabled button is bypassed', () => {
    read(null);
    enterCode('LF');
    const form = input.form;
    if (!form) throw new Error('Missing ICAO form');

    form.requestSubmit();
    fixture.detectChanges();
    http.expectNone(icaoTestPath);
    expect(input.getAttribute('aria-invalid')).toBe('true');
  });

  it('writes once, waits for the GET and reports the actual code if it differs', () => {
    read(null);
    submit('lfmn');
    const write = http.expectOne({ method: 'PUT', url: icaoTestPath });
    expect(write.request.body).toEqual({ icaoCode: 'LFMN' });
    expect(button.disabled).toBe(true);
    input.form?.requestSubmit();
    http.expectNone(icaoTestPath);
    write.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();
    expect(status.textContent).not.toContain('LFMN');
    expect(button.disabled).toBe(true);
    read('LFKJ');
    expect(status.textContent).toContain('does not contain');
    expect(status.textContent).toContain('LFKJ');
    expect(button.disabled).toBe(false);
  });

  it('keeps the input for a retry and clears the previous result on failure', () => {
    read('LFPG');
    submit('EDDP');
    http
      .expectOne({ method: 'PUT', url: icaoTestPath })
      .flush('secret', { status: 500, statusText: 'Error' });
    fixture.detectChanges();
    expect(status.textContent).toContain('Could not save');
    expect(status.textContent).not.toContain('LFPG');
    expect(status.textContent).not.toContain('secret');
    expect(input.value).toBe('EDDP');
    button.click();
    http.expectOne({ method: 'PUT', url: icaoTestPath }).flush(null);
    read('EDDP');
    expect(status.textContent).toContain('Code read from JSON: EDDP');
  });

  it('cancels the readback when the component is destroyed', () => {
    read(null);
    submit('LFMN');
    http.expectOne({ method: 'PUT', url: icaoTestPath }).flush(null);
    const pending = http.expectOne({ method: 'GET', url: icaoTestPath });
    fixture.destroy();
    expect(pending.cancelled).toBe(true);
  });

  it('rejects an invalid read after a successful write', () => {
    read(null);
    submit('LFMN');
    http.expectOne({ method: 'PUT', url: icaoTestPath }).flush(null);
    read('1234');
    expect(status.textContent).toContain('Could not read');
    expect(status.textContent).not.toContain('LFMN');
  });
});
