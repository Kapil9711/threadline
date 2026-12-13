import type { CustomerInput } from '../../api/types';

export function validateCustomer(input: CustomerInput) {
  const value = { name: input.name.trim(), phone: input.phone.trim(), address: (input.address ?? '').trim() };
  return {
    value,
    errors: {
      name: !value.name,
      phone: !/^\d{10}$/.test(value.phone),
    },
  };
}
