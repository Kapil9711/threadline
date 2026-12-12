type Ticket = { payload: string; key: string };

export function createSubmissionKeys(makeKey = () =>
  globalThis.crypto?.randomUUID?.() ?? `mobile-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`,
) {
  let ticket: Ticket | undefined;
  return {
    forPayload(input: object) {
      const payload = JSON.stringify(input);
      if (ticket?.payload !== payload) ticket = { payload, key: makeKey() };
      return ticket.key;
    },
    reset() {
      ticket = undefined;
    },
  };
}
