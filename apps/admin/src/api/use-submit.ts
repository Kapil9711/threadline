import { useRef } from 'react';
import { createSubmissionKeys } from './submission';

export function useSubmission<T extends object>(save: (request: { input: T; key: string }) => Promise<unknown>) {
  const keys = useRef(createSubmissionKeys());
  const busy = useRef(false);
  return async (input: T) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await save({ input, key: keys.current.forPayload(input) });
      keys.current.reset();
    } catch {
      // The mutation exposes the error to the form. Keep the same key for an unchanged retry.
    } finally {
      busy.current = false;
    }
  };
}
