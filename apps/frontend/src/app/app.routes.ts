import type { Routes } from '@angular/router';
import { View } from './core/pages/view/view';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'view' },
  { path: 'view', component: View },
  {
    path: 'edit',
    loadComponent: () => import('./core/pages/edit/edit').then((module) => module.Edit),
  },
  {
    path: 'hello-world',
    loadComponent: () =>
      import('./hello-world/pages/hello-world/hello-world').then((module) => module.HelloWorld),
  },
  { path: '**', redirectTo: 'view' },
];
