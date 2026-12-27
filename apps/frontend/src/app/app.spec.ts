import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { App } from './app';

it('switches the shell theme from the toolbar without reloading the greeting', async () => {
  TestBed.configureTestingModule({
    imports: [App],
    providers: [provideHttpClient(), provideHttpClientTesting()],
  });
  const fixture = TestBed.createComponent(App);
  const root: HTMLElement = fixture.nativeElement;
  const http = TestBed.inject(HttpTestingController);
  fixture.detectChanges();
  TestBed.tick();
  http.expectOne('/api/hello').flush({ message: 'Test greeting' });
  http.expectOne({ method: 'GET', url: '/api/hello/icao' }).flush({ icaoCode: null });
  await fixture.whenStable();

  const initialTheme = root.style.colorScheme;
  root.querySelector<HTMLElement>('[role="switch"]')?.click();
  TestBed.tick();
  expect(root.style.colorScheme).toBe(initialTheme === 'dark' ? 'light' : 'dark');
  expect(root.querySelector('main h1')?.textContent).toBe('Test greeting');
  http.verify();
});
