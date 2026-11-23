import { render } from '@testing-library/angular';
import { SvDataTableComponent, type TableColumn } from './data-table.component';

/**
 * Live-user test m-5: a row model declared as an `interface` was rejected
 * (TS2322, "Index signature for type 'string' is missing"), because the table
 * was `SvDataTableComponent<T extends Record<string, unknown>>`. An interface
 * has no index signature; a `type` alias does, which is why the workaround
 * worked. The constraint is now `T extends object`.
 */
interface Order {
  id: number;
  customer: string;
  total: number;
  status: 'paid' | 'open';
}

// Type level: this line only compiles under the loosened constraint (the spec
// type check runs over it).
type OrderTable = SvDataTableComponent<Order>;
const typed: OrderTable | null = null;

const COLUMNS: TableColumn<Order>[] = [
  { key: 'customer', label: 'Customer', sortable: true },
  { key: 'total', label: 'Total', sortable: true, align: 'right' },
  { key: 'status', label: 'Status', badge: true, badgeColors: { paid: 'bg-accent-100' } },
];
const ROWS: readonly Order[] = [
  { id: 1, customer: 'Northwind', total: 120, status: 'open' },
  { id: 2, customer: 'Acme', total: 80, status: 'paid' },
];

describe('sv-data-table with an interface row model (m-5)', () => {
  it('renders, reads each cell by its column key, and colours the badge', async () => {
    expect(typed).toBeNull();
    const { container } = await render(SvDataTableComponent<Order>, { inputs: { columns: COLUMNS, rows: ROWS } });
    const text = container.textContent ?? '';
    for (const value of ['Northwind', 'Acme', '120', '80', 'open', 'paid']) expect(text).toContain(value);
    expect(container.querySelector('.bg-accent-100')?.textContent?.trim()).toBe('paid');
  });

  it('sorts and searches through the same reader', async () => {
    const { fixture } = await render(SvDataTableComponent<Order>, { inputs: { columns: COLUMNS, rows: ROWS } });
    const table = fixture.componentInstance;
    const names = () => table.sortedRows().map((r) => r.customer);
    table.sorts.set([{ key: 'total', direction: 'asc' }]);
    expect(names()).toEqual(['Acme', 'Northwind']);
    table.searchQuery.set('north');
    expect(names()).toEqual(['Northwind']);
  });
});
