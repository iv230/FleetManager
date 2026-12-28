import { provideHttpClient } from '@angular/common/http';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogResources } from '@fleet-manager/contracts';
import { section, type Lists } from '../../catalog';
import { NetworkService } from '../../services/network.service';
import { CatalogTable } from './catalog-table';

describe('CatalogTable', () => {
  let fixture: ComponentFixture<CatalogTable>;
  let root: HTMLElement;
  let lists: Lists;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient()] });
    fixture = TestBed.createComponent(CatalogTable);
    root = fixture.nativeElement;
    const group = section(TestBed.inject(NetworkService), catalogResources.networks, 'Networks', [
      { key: 'name', label: 'Name' },
      { key: 'airlineId', label: 'Airline', source: 'airlines' },
    ]);

    lists = {
      airlines: [{ id: 'hidden-key', icaoCode: 'AFR', name: 'Air France' }],
      networks: Array.from({ length: 21 }, (_, index) => ({
        id: String(index),
        name: index === 0 ? 'Régional' : `Network ${index}`,
        airlineId: 'hidden-key',
      })),
      airframes: [],
      aircraftTypes: [],
      routes: [],
    };

    fixture.componentRef.setInput('group', group);
    fixture.componentRef.setInput('lists', lists);
    fixture.componentRef.setInput('loading', false);
    await fixture.whenStable();
  });

  function rows() {
    return root.querySelectorAll('tr[mat-row]');
  }

  async function click(label: string) {
    const button = root.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`);
    if (!button) throw new Error(`Missing button: ${label}`);

    button.click();
    await fixture.whenStable();
  }

  async function search(value: string) {
    const input = root.querySelector('input');
    if (!input) throw new Error('Missing search input');

    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  it('filters every page by visible values and returns to the first page', async () => {
    expect(rows()).toHaveLength(20);
    await click('Next page');
    expect(rows()).toHaveLength(1);
    expect(root.textContent).toContain('Network 20');

    await search(' afr REGIONAL ');
    expect(rows()).toHaveLength(1);
    expect(root.textContent).toContain('Régional');
    expect(root.textContent).toContain('1–1 of 1');

    await search('hidden-key');
    expect(rows()).toHaveLength(0);
    expect(root.textContent).toContain('No matching entries.');

    await click('Clear search');
    expect(rows()).toHaveLength(20);
    expect(root.textContent).toContain('1–20 of 21');
  });

  it('moves to a valid page after deletion and refilters when a linked label changes', async () => {
    await click('Next page');
    fixture.componentRef.setInput('lists', { ...lists, networks: lists.networks.slice(0, 20) });
    await fixture.whenStable();
    expect(rows()).toHaveLength(20);

    await search('AFR');
    fixture.componentRef.setInput('lists', {
      ...lists,
      airlines: [{ id: 'hidden-key', icaoCode: 'TVF' }],
    });
    await fixture.whenStable();
    expect(rows()).toHaveLength(0);
  });
});
