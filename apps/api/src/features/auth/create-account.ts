import { env } from '../../env.js';
import { connectDatabase, DatabaseConfigurationError } from '../../database/database.js';
import { ApiError } from '../../http/errors.js';
import { AuthRepository } from './auth.repository.js';
import { AuthService } from './auth.service.js';

async function main() {
  const [role, email, customerId] = process.argv.slice(2);
  if ((role !== 'admin' && role !== 'client') || !email || process.stdin.isTTY) {
    throw new Error('Usage: pipe the password to account:create -- <admin|client> <email> [customer-id].');
  }
  let password = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) {
    password += chunk;
    if (password.length > 512) throw new Error('Password input is too long.');
  }
  const database = await connectDatabase(env);
  try {
    const service = new AuthService(new AuthRepository(database.models), () => new Date());
    const account = await service.provision(email, password.replace(/\r?\n$/, ''), role, customerId ?? null);
    console.log(`Created ${account.role} account ${account.id}.`);
  } finally {
    await database.close();
  }
}

try {
  await main();
} catch (error) {
  console.error(error instanceof ApiError || error instanceof DatabaseConfigurationError ? error.message : 'Account creation failed. Check the command arguments, stdin, and database configuration.');
  process.exitCode = 1;
}
