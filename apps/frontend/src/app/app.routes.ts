import type { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dispatch' },
  { path: 'view', pathMatch: 'full', redirectTo: 'dispatch' },
  {
    path: 'dispatch',
    loadComponent: () => import('./core/pages/dispatch/dispatch').then((module) => module.Dispatch),
  },
  {
    path: 'edit',
    loadComponent: () => import('./core/pages/edit/edit').then((module) => module.Edit),
  },
  {
    path: 'hello-world',
    loadComponent: () =>
      import('./hello-world/pages/hello-world/hello-world').then((module) => module.HelloWorld),
  },
  { path: '**', redirectTo: 'dispatch' },
];
