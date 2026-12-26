import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HelloWorld } from './hello-world';

describe('HelloWorld', () => {
  let fixture: ComponentFixture<HelloWorld>;
  let http: HttpTestingController;
  let root: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HelloWorld],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(HelloWorld);
    http = TestBed.inject(HttpTestingController);
    root = fixture.nativeElement;
    fixture.detectChanges();
    TestBed.tick();
  });

  afterEach(() => http.verify());

  it('displays the actual API response after loading', async () => {
    expect(root.textContent).toContain('Connecting');
    http.expectOne({ method: 'GET', url: '/api/hello' }).flush({ message: 'Test greeting' });
    await fixture.whenStable();
    expect(root.querySelector('h1')?.textContent).toBe('Test greeting');
  });

  it('rejects a malformed response and allows a retry', async () => {
    http.expectOne('/api/hello').flush({ message: 123 });
    await fixture.whenStable();
    expect(root.textContent).toContain('Connection failed');
    root.querySelector('mat-card-actions button')?.dispatchEvent(new MouseEvent('click'));
    TestBed.tick();
    http.expectOne('/api/hello').flush({ message: 'Recovered' });
    await fixture.whenStable();
    expect(root.textContent).toContain('Recovered');
  });

  it('does not expose server errors to the user', async () => {
    http.expectOne('/api/hello').flush('Internal details', { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    expect(root.textContent).toContain('Try again');
    expect(root.textContent).not.toContain('Internal details');
  });
});
