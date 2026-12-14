/** Share concurrent native permission prompts while allowing a later retry. */
export function sharePermissionRequest(request: () => Promise<boolean>): () => Promise<boolean> {
  let pending: Promise<boolean> | undefined;
  return () => {
    if (!pending) {
      pending = Promise.resolve().then(request).finally(() => { pending = undefined; });
    }
    return pending;
  };
}
