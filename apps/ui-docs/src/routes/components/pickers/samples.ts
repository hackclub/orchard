import type { AccessItem, DropdownOption } from '@orchardlabs/ui';

export const LONG =
  'the-international-consortium-for-extraordinarily-long-repository-names/customer-billing-reconciliation-service';

export const repos: DropdownOption[] = [
  'storefront',
  'menu-planner',
  'delivery-api',
  'rota-worker',
  'receipts',
  'stock-sync',
  'table-booking',
  'kitchen-display',
  'loyalty-cards',
  'press-site'
].map((name) => ({ value: name, label: name }));

export const people: DropdownOption[] = [
  { value: 'marlowe', label: 'Marlowe Finch', description: 'marlowe@riverside.example' },
  { value: 'jo', label: 'Jo Li', description: 'jo@riverside.example' },
  { value: 'ansel', label: 'Ansel Okafor', description: 'ansel@riverside.example' },
  { value: 'priya', label: 'Priya Raman', description: 'priya@riverside.example' }
];

export const projects: AccessItem[] = [
  { id: 'storefront', name: 'Storefront', role: 'Admin', href: '#storefront' },
  { id: 'rota', name: 'Staff rota', role: 'Member', href: '#rota' },
  { id: 'stock', name: 'Stock count', role: 'Viewer', href: '#stock' }
];

export const eightProjects: AccessItem[] = [
  'Storefront',
  'Menu planner',
  'Staff rota',
  'Kitchen display',
  'Stock count',
  'Receipts',
  'Press site',
  'Table booking'
].map((name, i) => ({ id: `eight-${i}`, name, role: 'Member', href: `#eight-${i}` }));

export const manyProjects: AccessItem[] = Array.from({ length: 24 }, (_, i) => ({
  id: `site-${i + 1}`,
  name: `Site ${i + 1}`,
  role: i % 3 ? 'Member' : 'Admin',
  href: `#site-${i + 1}`
}));
