import type { CustomerInput } from '../../api/types';

export function validateCustomer(input: CustomerInput) {
  const value = { name: input.name.trim(), phone: input.phone.trim(), address: input.address.trim() };
  return {
    value,
    errors: {
      name: !value.name,
      phone: !/^\+?[0-9][0-9 ()-]*$/.test(value.phone) || !/^\d{7,15}$/.test(value.phone.replace(/\D/g, '')),
      address: !value.address,
    },
  };
}
