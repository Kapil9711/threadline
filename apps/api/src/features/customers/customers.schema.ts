import type { PageQuery } from '../../http/pagination.js';
import { object, pageProperties } from '../../http/validation.js';

export type CustomerInput = { name: string; phone: string; address?: string; verified?: boolean };
export type CustomerUpdateInput = CustomerInput;
export type CustomerQuery = PageQuery & { verified?: 'true' | 'false' };
export type Customer = { id: string; clientId: string; srno: number; name: string; phone: string; address: string; verified: boolean; createdAt: string; updatedAt: string };

export const customerBody = object({
  name: { type: 'string', minLength: 1, maxLength: 120 },
  phone: { type: 'string', minLength: 7, maxLength: 32, pattern: '^\\+?[0-9][0-9 ()-]*$' },
  address: { type: 'string', maxLength: 500 },
  verified: { type: 'boolean' },
}, ['name', 'phone']);
export const customerUpdateBody = customerBody;
export const customerQuery = object({
  ...pageProperties,
  verified: { type: 'string', enum: ['true', 'false'] },
}, []);
