import type { Routes } from '@angular/router';
import { Edit } from './core/pages/edit/edit';
import { View } from './core/pages/view/view';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'view' },
  { path: 'view', component: View },
  { path: 'edit', component: Edit },
  {
    path: 'hello-world',
    loadComponent: () =>
      import('./hello-world/pages/hello-world/hello-world').then((module) => module.HelloWorld),
  },
  { path: '**', redirectTo: 'view' },
];
