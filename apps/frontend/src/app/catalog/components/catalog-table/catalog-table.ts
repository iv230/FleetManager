import {
  type AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginator, MatPaginatorIntl } from '@angular/material/paginator';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { label, type Field, type Lists, type Row, type Section } from '../../catalog';
import { catalogPaginator } from './paginator';

function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

@Component({
  selector: 'app-catalog-table',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginator,
    MatTableModule,
  ],
  providers: [{ provide: MatPaginatorIntl, useFactory: catalogPaginator }],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './catalog-table.html',
  styleUrl: './catalog-table.scss',
})
export class CatalogTable implements AfterViewInit {
  private readonly fb = inject(FormBuilder).nonNullable;

  readonly group = input.required<Section>();
  readonly lists = input.required<Lists>();
  readonly loading = input.required<boolean>();

  readonly edit = output<Row>();
  readonly remove = output<Row>();

  private readonly paginator = viewChild.required(MatPaginator);

  protected readonly form = this.fb.group({
    search: this.fb.control(''),
  });

  protected readonly source = new MatTableDataSource<Row>();

  constructor() {
    this.source.filterPredicate = (row, filter) => {
      const text = this.group()
        .fields.map((field) => this.cell(row, field))
        .join(' ');
      const normalized = normalize(text);

      return filter.split(/\s+/).every((term) => normalized.includes(term));
    };

    effect(() => {
      this.source.data = this.lists()[this.group().key];
    });

    this.form.controls.search.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => {
      this.source.filter = normalize(value);
      this.paginator().firstPage();
    });
  }

  ngAfterViewInit(): void {
    this.source.paginator = this.paginator();
  }

  protected clear(): void {
    this.form.reset();
  }

  protected cell(row: Row, field: Field): string {
    const value = row[field.key];

    if (!value)
      return field.optional && field.multiple ? $localize`:@@catalog.all:All network types` : '—';

    if (field.key === 'routePairId') {
      const other = this.lists().routes.find(
        (route) => route.id !== row.id && route.routePairId === value,
      );

      return String(other?.flightNumber ?? '—');
    }

    if (Array.isArray(value) && !field.source) return value.join(', ') || '—';
    if (!field.source) return String(value);

    const options = this.lists()[field.source];

    return (
      (Array.isArray(value) ? value : [value])
        .map((id) => {
          const match = options.find((item) => item.id === id);
          return match ? String(match.icaoCode ?? label(match, this.lists())) : id;
        })
        .join(', ') || '—'
    );
  }

  protected actionLabel(action: 'edit' | 'delete', row: Row): string {
    const identity = label(row, this.lists());

    return action === 'edit'
      ? $localize`:@@catalog.editRow:Edit ${identity}:name:`
      : $localize`:@@catalog.deleteRow:Delete ${identity}:name:`;
  }
}
