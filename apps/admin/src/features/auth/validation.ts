export function validateSignIn(email: string, password: string) {
  return {
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()),
    password: password.length === 0,
  };
}
