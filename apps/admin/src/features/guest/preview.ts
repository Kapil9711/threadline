export const guestCustomers = [
  { id: 'C-01', name: 'Meera Sharma' },
  { id: 'C-02', name: 'Rohan Verma' },
  { id: 'C-03', name: 'Anita Kapoor' },
] as const;

type CustomerId = typeof guestCustomers[number]['id'];

export const guestOrders = [
  { id: 'TL-1042', customerId: 'C-01', dueDate: '2026-12-14', status: 'inProgress' },
  { id: 'TL-1041', customerId: 'C-02', dueDate: '2026-12-15', status: 'orderReady' },
  { id: 'TL-1040', customerId: 'C-03', dueDate: '2026-12-17', status: 'orderReceived' },
] as const satisfies readonly {
  id: string;
  customerId: CustomerId;
  dueDate: string;
  status: 'orderReceived' | 'inProgress' | 'orderReady';
}[];

export function formatDueDate(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(date + 'T00:00:00Z'),
  );
}
