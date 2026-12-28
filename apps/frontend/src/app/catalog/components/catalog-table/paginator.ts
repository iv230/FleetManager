import { MatPaginatorIntl } from '@angular/material/paginator';

export function catalogPaginator(): MatPaginatorIntl {
  const intl = new MatPaginatorIntl();

  intl.itemsPerPageLabel = $localize`:@@catalog.pageSize:Rows per page`;
  intl.firstPageLabel = $localize`:@@catalog.firstPage:First page`;
  intl.previousPageLabel = $localize`:@@catalog.previousPage:Previous page`;
  intl.nextPageLabel = $localize`:@@catalog.nextPage:Next page`;
  intl.lastPageLabel = $localize`:@@catalog.lastPage:Last page`;
  intl.getRangeLabel = (page, size, total) => {
    const start = page * size;
    const range = total ? `${start + 1}–${Math.min(start + size, total)}` : '0';

    return $localize`:@@catalog.range:${range}:range: of ${total}:total:`;
  };

  return intl;
}
