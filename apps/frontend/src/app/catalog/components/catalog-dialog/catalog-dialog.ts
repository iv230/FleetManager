import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import type { Catalog } from '@fleet-manager/contracts';
import type { Observable } from 'rxjs';
import {
  failure,
  label,
  type Field,
  type Key,
  type Lists,
  type Row,
  type Section,
  type Values,
} from '../../catalog';

export type Operation =
  | { action: 'create'; row?: Values }
  | { action: 'edit' | 'delete'; row: Row }
  | { action: 'import'; document: Catalog[Key] };

export type DialogData = Operation & { group: Section; lists: Lists };

export interface DialogResult {
  reverse?: Values;
}

@Component({
  selector: 'app-catalog-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatCheckboxModule,
  ],
  templateUrl: './catalog-dialog.html',
  styleUrl: './catalog-dialog.scss',
})
export class CatalogDialog {
  private readonly data = inject<DialogData>(MAT_DIALOG_DATA);
  private readonly dialog = inject(MatDialogRef<CatalogDialog, DialogResult>);
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly destroyRef = inject(DestroyRef);

  protected readonly group = this.data.group;
  protected readonly action = this.data.action;

  protected readonly fields =
    this.action === 'create' || this.action === 'edit' ? this.group.fields : [];

  protected readonly form = this.fb.record<string | string[]>({});
  protected readonly prepareReturn = this.fb.control(false);

  protected readonly canPrepare =
    this.data.action === 'create' && this.group.key === 'routes' && !this.data.row;

  protected readonly identity =
    this.data.action === 'delete' ? label(this.data.row, this.data.lists) : '';

  protected readonly count = this.data.action === 'import' ? this.data.document.items.length : 0;
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  constructor() {
    const initialValues = this.data.action === 'import' ? undefined : this.data.row;
    for (const field of this.fields) {
      const initial = initialValues?.[field.key] ?? (field.multiple ? [] : '');
      const rules = [];
      if (!field.multiple && !field.optional)
        rules.push(Validators.required, Validators.pattern(/\S/));
      if (field.pattern) rules.push(Validators.pattern(field.pattern));
      this.form.addControl(field.key, this.fb.control<string | string[]>(initial, rules));
    }

    this.form.controls.networkId?.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      const control = this.form.controls.aircraftTypeIds;
      if (!control || !Array.isArray(control.value)) return;
      const allowed = this.allowedTypes();
      control.setValue(control.value.filter((id) => allowed.includes(id)));
    });
  }

  private allowedTypes(): string[] {
    const networkId = this.form.controls.networkId?.value;
    const types = this.data.lists.networks.find((item) => item.id === networkId)?.aircraftTypeIds;
    return Array.isArray(types) ? types : [];
  }

  protected options(field: Field): Row[] {
    if (!field.source) return [];
    const rows = this.data.lists[field.source];
    if (this.group.key !== 'routes' || field.source !== 'aircraftTypes') return rows;
    const allowed = this.allowedTypes();
    return rows.filter((item) => allowed.includes(item.id));
  }

  protected describe(row: Row): string {
    return label(row, this.data.lists);
  }

  protected canSubmit(): boolean {
    return this.form.valid && !this.busy();
  }

  protected submit(): void {
    if (!this.canSubmit()) {
      this.form.markAllAsTouched();
      return;
    }

    const rawValues = this.form.getRawValue();
    const values: Values = {};
    for (const field of this.fields) {
      const raw = rawValues[field.key];
      const value = typeof raw === 'string' ? raw.trim() : raw;
      if (field.optional && !value?.length) continue;
      values[field.key] = field.key === 'icaoCode' ? String(value).toUpperCase() : value;
    }

    const result: DialogResult = {};
    if (this.canPrepare && this.prepareReturn.value) {
      values.routePairId ||= crypto.randomUUID();
      result.reverse = {
        ...values,
        flightNumber: '',
        departureAirportId: values.arrivalAirportId,
        arrivalAirportId: values.departureAirportId,
      };
    }

    this.busy.set(true);
    this.error.set('');
    this.dialog.disableClose = true;
    this.form.disable({ emitEvent: false });
    this.prepareReturn.disable();
    this.perform(values)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.dialog.close(result),
        error: (error: unknown) => {
          this.busy.set(false);
          this.dialog.disableClose = false;
          this.form.enable({ emitEvent: false });
          this.prepareReturn.enable();
          this.error.set(failure(error));
        },
      });
  }

  private perform(values: Values): Observable<unknown> {
    switch (this.data.action) {
      case 'delete':
        return this.group.remove(this.data.row.id);
      case 'import':
        return this.group.importJson(this.data.document);
      case 'edit':
        return this.group.save(values, this.data.row.id);
      case 'create':
        return this.group.save(values);
    }
  }
}
