import type { ClientUpdateInput } from '../../api/types';
import { validateSignIn } from '../auth/validation.ts';

export type ClientEditDraft = {
  name: string;
  labelName: string;
  mobileNumber: string;
  email: string;
  password: string;
  roleId: string;
};

export type ClientEditValidation = {
  nameInvalid: boolean;
  labelInvalid: boolean;
  mobileInvalid: boolean;
  emailInvalid: boolean;
  passwordInvalid: boolean;
  roleInvalid: boolean;
  firstInvalidField: 'name' | 'labelName' | 'mobileNumber' | 'email' | 'password' | 'roleId' | null;
};

/**
 * Validates client edit fields with leading/trailing whitespace trimmed from email and password.
 */
export function validateClientEdit(draft: ClientEditDraft): ClientEditValidation {
  const nameInvalid = !draft.name.trim();
  const labelInvalid = !draft.labelName.trim();
  const mobileInvalid = !/^\d{10}$/.test(draft.mobileNumber.trim());
  const trimmedEmail = draft.email.trim();
  const emailInvalid = validateSignIn(trimmedEmail, '').email;
  const trimmedPassword = draft.password.trim();
  const passwordInvalid = trimmedPassword.length > 0 && trimmedPassword.length < 8;
  const roleInvalid = !draft.roleId;

  const firstInvalidField = nameInvalid
    ? 'name'
    : labelInvalid
      ? 'labelName'
      : mobileInvalid
        ? 'mobileNumber'
        : emailInvalid
          ? 'email'
          : passwordInvalid
            ? 'password'
            : roleInvalid
              ? 'roleId'
              : null;

  return {
    nameInvalid,
    labelInvalid,
    mobileInvalid,
    emailInvalid,
    passwordInvalid,
    roleInvalid,
    firstInvalidField,
  };
}

/**
 * Builds a normalized ClientUpdateInput payload, trimming spaces from email and password
 * and omitting password when blank.
 */
export function buildClientUpdateInput(draft: ClientEditDraft): ClientUpdateInput {
  const trimmedPassword = draft.password.trim();
  return {
    name: draft.name.trim(),
    labelName: draft.labelName.trim(),
    mobileNumber: draft.mobileNumber.trim(),
    email: draft.email.trim().toLowerCase(),
    ...(trimmedPassword.length > 0 ? { password: trimmedPassword } : {}),
    roleId: draft.roleId,
  };
}
