import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { CatalogError } from '../catalog-error/catalog-error';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { routePairSchema } from '@fleet-manager/contracts';
import { defer, type Observable } from 'rxjs';
import { IcaoCodeDirective } from '../../../core/directives/icao-code.directive';
import {
  failure,
  type CatalogFailure,
  label,
  type Field,
  type Lists,
  type Row,
  type Section,
  type Values,
} from '../../catalog';
import { nameDirectory, type NameOption, suggestNames } from '../../name-suggestions';
import { suggestPairId, suggestReturnNumber } from '../../route-pair';
import { RouteService } from '../../services/route.service';

export type Operation = { action: 'create' } | { action: 'edit' | 'delete'; row: Row };
export type DialogData = Operation & { group: Section; lists: Lists };

function splitBases(input: string): string[] {
  return input.trim() ? input.split(',').map((code) => code.trim()) : [];
}

@Component({
  selector: 'app-catalog-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CatalogError,
    ReactiveFormsModule,
    MatDialogModule,
    MatAutocompleteModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatCheckboxModule,
    IcaoCodeDirective,
  ],
  templateUrl: './catalog-dialog.html',
  styleUrl: './catalog-dialog.scss',
})
export class CatalogDialog {
  private readonly data = inject<DialogData>(MAT_DIALOG_DATA);
  private readonly dialog = inject(MatDialogRef<CatalogDialog, boolean>);
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly destroyRef = inject(DestroyRef);
  private readonly routes = inject(RouteService);

  protected readonly group = this.data.group;
  protected readonly action = this.data.action;
  protected readonly directory = nameDirectory(this.group.key);
  protected readonly canPrepare = this.action === 'create' && this.group.key === 'routes';

  protected readonly fields =
    this.action === 'delete'
      ? []
      : this.group.fields.filter((field) => !this.canPrepare || field.key !== 'routePairId');

  protected readonly identity =
    this.data.action === 'delete' ? label(this.data.row, this.data.lists) : '';

  protected readonly form = this.fb.record<string | string[]>({});
  protected readonly prepareReturn = this.fb.control(false);

  protected readonly pair = this.fb.group({
    routePairId: this.fb.control('', [
      Validators.required,
      Validators.pattern(/^(?!import$|export$)[a-z0-9_-]{1,128}$/i),
    ]),
    returnFlightNumber: this.fb.control('', [Validators.required, Validators.pattern(/\S/)]),
  });

  protected readonly suggestions = signal<NameOption[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal<CatalogFailure | null>(null);

  constructor() {
    const initialValues = this.data.action === 'create' ? undefined : this.data.row;

    for (const field of this.fields) {
      const initial = initialValues?.[field.key] ?? (field.multiple ? [] : '');
      const rules = [];

      if (field.icao === 'bases') {
        rules.push(Validators.pattern(/^\s*[A-Z]{4}(\s*,\s*[A-Z]{4})*\s*$/));
      } else if (!field.multiple && !field.optional) {
        rules.push(Validators.required, Validators.pattern(/\S/));
      }

      if (field.pattern) rules.push(Validators.pattern(field.pattern));

      const value = field.icao === 'bases' && Array.isArray(initial) ? initial.join(', ') : initial;
      this.form.addControl(field.key, this.fb.control<string | string[]>(value, rules));
    }

    const { icaoCode, name } = this.form.controls;
    const directory = this.directory;

    if (directory && icaoCode && name) {
      let previous = directory[String(icaoCode.value)];

      icaoCode.valueChanges.pipe(takeUntilDestroyed()).subscribe((code) => {
        this.suggestions.set([]);

        const next = directory[String(code)];
        if (!name.value || (name.pristine && name.value === previous)) {
          name.reset(next ?? '');
        }

        previous = next;
      });
    }

    this.form.controls.baseIcaos?.addValidators((control) => {
      const codes = splitBases(control.value);
      return new Set(codes).size === codes.length ? null : { duplicate: true };
    });

    this.form.controls.networkId?.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      const control = this.form.controls.aircraftTypeIds;
      if (!control || !Array.isArray(control.value)) return;

      const allowed = this.allowedTypes();
      control.setValue(control.value.filter((id) => allowed.includes(id)));
    });

    if (this.canPrepare) {
      this.prepareReturn.valueChanges
        .pipe(takeUntilDestroyed())
        .subscribe(() => this.suggestPair());
      this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.suggestPair());
    }
  }

  protected searchNames(query: string): void {
    if (this.directory) this.suggestions.set(suggestNames(this.directory, query));
  }

  protected selectName(code: string): void {
    const name = this.directory?.[code];

    if (!name) return;

    this.form.controls.icaoCode?.setValue(code);
    this.form.controls.name?.reset(name);
  }

  private suggestPair(): void {
    if (!this.prepareReturn.value) return;

    const { routePairId, returnFlightNumber } = this.pair.controls;
    const values = this.form.getRawValue();

    if (routePairId.pristine) routePairId.setValue(suggestPairId(values, this.data.lists));
    if (returnFlightNumber.pristine)
      returnFlightNumber.setValue(suggestReturnNumber(String(values.flightNumber ?? '')));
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
    return this.form.valid && (!this.prepareReturn.value || this.pair.valid) && !this.busy();
  }

  protected submit(): void {
    if (!this.canSubmit()) {
      this.form.markAllAsTouched();
      this.pair.markAllAsTouched();
      return;
    }

    const rawValues = this.form.getRawValue();
    const values: Values = {};

    for (const field of this.fields) {
      const raw = rawValues[field.key];
      const value = typeof raw === 'string' ? raw.trim() : raw;

      if (field.optional && !value?.length) continue;

      values[field.key] = field.icao === 'bases' ? splitBases(String(value)) : value;
    }

    this.busy.set(true);
    this.error.set(null);
    this.dialog.disableClose = true;
    this.form.disable({ emitEvent: false });
    this.pair.disable();
    this.prepareReturn.disable({ emitEvent: false });

    this.perform(values)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.dialog.close(true),
        error: (error: unknown) => {
          this.busy.set(false);
          this.dialog.disableClose = false;
          this.form.enable({ emitEvent: false });
          this.prepareReturn.enable({ emitEvent: false });
          this.pair.enable();
          this.error.set(failure(error));
        },
      });
  }

  private perform(values: Values): Observable<unknown> {
    switch (this.data.action) {
      case 'delete':
        return this.group.remove(this.data.row.id);
      case 'edit':
        return this.group.save(values, this.data.row.id);
      case 'create':
        if (!this.prepareReturn.value) return this.group.save(values);

        return defer(() => {
          const { returnFlightNumber, routePairId } = this.pair.getRawValue();
          const input = routePairSchema.parse({
            ...values,
            routePairId,
            returnFlightNumber: returnFlightNumber.trim(),
          });

          return this.routes.createPair(input);
        });
    }
  }
}
