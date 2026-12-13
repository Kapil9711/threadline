import { useRef } from 'react';
import { createSubmissionKeys } from './submission';

export function useSubmission<T extends object, R = unknown>(save: (request: { input: T; key: string }) => Promise<R>) {
  const keys = useRef(createSubmissionKeys());
  const busy = useRef(false);
  return async (input: T): Promise<R | undefined> => {
    if (busy.current) return undefined;
    busy.current = true;
    try {
      const result = await save({ input, key: keys.current.forPayload(input) });
      keys.current.reset();
      return result;
    } catch {
      // The mutation exposes the error to the form. Keep the same key for an unchanged retry.
      return undefined;
    } finally {
      busy.current = false;
    }
  };
}
