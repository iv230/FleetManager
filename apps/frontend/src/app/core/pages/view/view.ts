import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './view.html',
})
export class View {}
