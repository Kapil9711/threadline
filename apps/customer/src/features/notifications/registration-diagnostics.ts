export type RegistrationStage = 'channel' | 'permission' | 'firebase-init' | 'device-registration' | 'fcm-token' | 'api-registration';

/** Include only known, non-sensitive error metadata in device logs. */
export function registrationDiagnostic(stage: RegistrationStage, error: unknown): string {
  const details = error && typeof error === 'object' ? error as { code?: unknown; status?: unknown; message?: unknown } : {};
  const code = typeof details.code === 'string' && /^[a-zA-Z0-9_/-]{1,80}$/.test(details.code) ? ` code=${details.code}` : '';
  const status = typeof details.status === 'number' && Number.isInteger(details.status) && details.status >= 100 && details.status <= 599
    ? ` status=${details.status}` : '';
  const knownReason = typeof details.message === 'string'
    ? ['SERVICE_NOT_AVAILABLE', 'AUTHENTICATION_FAILED', 'MISSING_INSTANCEID_SERVICE', 'TOO_MANY_REGISTRATIONS']
      .find((reason) => (details.message as string).includes(reason))
    : undefined;
  return `Push registration failed at ${stage}.${code}${status}${knownReason ? ` reason=${knownReason}` : ''}`;
}

export async function registrationStep<T>(stage: RegistrationStage, action: () => Promise<T> | T): Promise<T> {
  try {
    return await action();
  } catch (error) {
    throw new Error(registrationDiagnostic(stage, error));
  }
}
