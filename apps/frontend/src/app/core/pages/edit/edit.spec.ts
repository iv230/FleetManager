import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Edit } from './edit';

describe('Catalog editing', () => {
  let fixture: ComponentFixture<Edit>;
  let http: HttpTestingController;
  let root: HTMLElement;
  const airline = { id: 'afr', icaoCode: 'AFR', name: 'Air France', baseIcaos: [] };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(Edit);
    http = TestBed.inject(HttpTestingController);
    root = fixture.nativeElement;
    fixture.detectChanges();
    http.expectOne('/api/airlines').flush([airline]);
    for (const resource of ['aircraft-types', 'networks', 'airframes', 'routes']) {
      http.expectOne(`/api/${resource}`).flush([]);
    }
    await fixture.whenStable();
  });

  afterEach(() => {
    TestBed.inject(MatDialog).closeAll();
    http.verify();
  });

  async function open(selector: string) {
    const button = root.querySelector<HTMLButtonElement>(selector);
    expect(button).toBeTruthy();
    button?.click();
    await fixture.whenStable();
    const modal = document.querySelector('mat-dialog-container');
    if (!modal) throw new Error('Missing dialog');
    const submit = modal.querySelector<HTMLButtonElement>('button[type=submit]');
    if (!submit) throw new Error('Missing submit button');
    return { modal, submit, inputs: modal.querySelectorAll('input') };
  }

  function fill(input: HTMLInputElement, value: string) {
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  it('requires valid fields, normalizes codes and refreshes only the changed collection', async () => {
    const { inputs, submit } = await open('.tools button');
    expect(submit.disabled).toBe(true);
    fill(inputs.item(0), 'tv');
    fill(inputs.item(1), 'Transavia');
    expect(submit.disabled).toBe(true);
    fill(inputs.item(0), 'tvf');
    expect(inputs.item(0).value).toBe('TVF');
    await fixture.whenStable();
    expect(submit.disabled).toBe(false);
    submit.click();
    const post = http.expectOne({ method: 'POST', url: '/api/airlines' });
    expect(post.request.body).toEqual({ icaoCode: 'TVF', name: 'Transavia', baseIcaos: [] });
    const created = { id: 'tvf', ...post.request.body };
    post.flush(created, { status: 201, statusText: 'Created' });
    await vi.waitFor(() => expect(document.querySelector('mat-dialog-container')).toBeNull());
    http.expectOne('/api/airlines').flush([airline, created]);
    await fixture.whenStable();
    expect(root.textContent).toContain('Transavia');
  });

  it('follows the airline code until the suggested name is customized', async () => {
    const { inputs, submit } = await open('.tools button');
    const code = inputs.item(0);
    const name = inputs.item(1);

    fill(code, 'tvf');
    await fixture.whenStable();
    expect(name.value).toBe('Transavia France');
    fill(code, 'zzz');
    await fixture.whenStable();
    expect(name.value).toBe('');
    expect(submit.disabled).toBe(true);
    fill(code, 'ccm');
    await fixture.whenStable();
    expect(name.value).toBe('Air Corsica');
    fill(name, 'My virtual airline');
    fill(code, 'bcs');
    await fixture.whenStable();
    expect(name.value).toBe('My virtual airline');
  });

  it('fills both aircraft fields from a name and submits the actual name', async () => {
    root.querySelectorAll<HTMLElement>('mat-expansion-panel-header').item(1).click();
    await fixture.whenStable();
    const { inputs, submit } = await open('mat-expansion-panel:nth-of-type(2) .tools button');
    const code = inputs.item(0);
    const name = inputs.item(1);

    fill(code, 'a306');
    await fixture.whenStable();
    expect(name.value).toBe('Airbus A300-600');
    name.focus();
    fill(name, 'airbus 350-900');
    await fixture.whenStable();
    const panel = document.getElementById(name.getAttribute('aria-controls') ?? '');
    const option = panel?.querySelector<HTMLElement>('mat-option');

    expect(option?.textContent).toContain('A359');
    option?.click();
    await fixture.whenStable();
    expect(code.value).toBe('A359');
    expect(name.value).toBe('Airbus A350-900');
    submit.click();
    const post = http.expectOne({ method: 'POST', url: '/api/aircraft-types' });
    expect(post.request.body).toEqual({ icaoCode: 'A359', name: 'Airbus A350-900' });
    post.flush({ id: 'a359', ...post.request.body }, { status: 201, statusText: 'Created' });
    await vi.waitFor(() => expect(document.querySelector('mat-dialog-container')).toBeNull());
    http.expectOne('/api/aircraft-types').flush([]);
  });

  it('pre-fills edits and keeps the dialog open on a conflict', async () => {
    const { modal, inputs, submit } = await open('[aria-label^="Edit AFR"]');
    expect(inputs.item(0).value).toBe('AFR');
    fill(inputs.item(1), 'New name');
    submit.click();
    const put = http.expectOne({ method: 'PUT', url: '/api/airlines/afr' });
    expect(put.request.body).toEqual({ icaoCode: 'AFR', name: 'New name', baseIcaos: [] });
    put.flush(
      { error: 'Duplicate airlines.icaoCode: AFR' },
      { status: 409, statusText: 'Conflict' },
    );
    await fixture.whenStable();
    expect(modal.querySelector('[role=alert]')?.textContent).toContain('Conflict');
    const toggle = modal.querySelector<HTMLButtonElement>('[role=alert] button');
    if (!toggle) throw new Error('Missing error details button');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    toggle.click();
    await fixture.whenStable();
    expect(modal.querySelector('[role=alert]')?.textContent).toContain(
      'Duplicate airlines.icaoCode: AFR',
    );
    toggle.click();
    await fixture.whenStable();
    expect(modal.querySelector('[role=alert]')?.textContent).not.toContain(
      'Duplicate airlines.icaoCode: AFR',
    );
    expect(inputs.item(1).value).toBe('New name');
    expect(submit.disabled).toBe(false);
  });

  it('does not delete without confirmation', async () => {
    const { modal } = await open('[aria-label^="Delete AFR"]');
    expect(modal.textContent).toContain('Air France');
    modal.querySelector<HTMLButtonElement>('button[type=button]')?.click();
    await vi.waitFor(() => expect(document.querySelector('mat-dialog-container')).toBeNull());
    http.expectNone('/api/airlines/afr');
    const { submit } = await open('[aria-label^="Delete AFR"]');
    submit.click();
    http
      .expectOne({ method: 'DELETE', url: '/api/airlines/afr' })
      .flush(null, { status: 204, statusText: 'No Content' });
    await vi.waitFor(() => expect(document.querySelector('mat-dialog-container')).toBeNull());
    http.expectOne('/api/airlines').flush([]);
    await fixture.whenStable();
    expect(root.textContent).not.toContain('Air France');
  });

  it('requires an explicit backup choice, confirms replacement and reloads all five lists', async () => {
    const id = '1798776000000';
    root.querySelector<HTMLButtonElement>('header button:last-child')?.click();
    http.expectOne('/api/catalog/snapshots').flush([id]);
    await fixture.whenStable();
    const modal = document.querySelector('mat-dialog-container');
    expect(modal?.textContent).toContain('replaces all five collections');
    const submit = modal?.querySelector<HTMLButtonElement>('button[type=submit]');
    expect(submit?.disabled).toBe(true);
    modal?.querySelector<HTMLElement>('mat-select')?.click();
    await fixture.whenStable();
    document.querySelector<HTMLElement>('mat-option')?.click();
    await fixture.whenStable();
    http.expectNone('/api/catalog/restore');
    expect(submit?.disabled).toBe(false);
    submit?.click();
    const request = http.expectOne({ method: 'POST', url: '/api/catalog/restore' });
    expect(request.request.body).toEqual({ id });
    request.flush(null, { status: 204, statusText: 'No Content' });
    await vi.waitFor(() => expect(document.querySelector('mat-dialog-container')).toBeNull());
    for (const key of ['airlines', 'aircraft-types', 'networks', 'airframes', 'routes'])
      http.expectOne(`/api/${key}`).flush([]);
    await fixture.whenStable();
    expect(root.textContent).not.toContain('Air France');
  });
});
