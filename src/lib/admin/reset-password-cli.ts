/**
 * Set a new password for an admin account (KI-084). Admins cannot use the
 * email reset, so this is the way back in. It signs that admin out everywhere.
 *
 * Run with: npm run admin:reset-password -- --email you@example.com
 * The password is asked for on the terminal and is not shown or logged.
 */

import { parseArgs } from 'node:util';
import { getDb } from '@/lib/db';
import { resetAdminPassword } from './accounts';
import { askNewPassword } from './prompt';

async function main() {
  const { values } = parseArgs({ options: { email: { type: 'string' } } });
  if (!values.email) {
    console.error('Usage: npm run admin:reset-password -- --email <admin email>');
    process.exit(2);
  }
  const password = await askNewPassword('New password: ');
  if (!password) process.exit(2);

  const result = await resetAdminPassword(getDb(), values.email, password);
  if (result.ok) {
    // eslint-disable-next-line no-console -- command-line output
    console.log(`Password changed for ${values.email}. That admin is signed out everywhere.`);
    return;
  }
  if (result.code === 'NOT_AN_ADMIN') console.error('No admin account has that email. Parents and students use "Forgot your password?" instead. Nothing was changed.');
  else console.error(`${result.message} Nothing was changed.`);
  process.exit(1);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Could not reset the password:', error instanceof Error ? error.message : error);
    process.exit(1);
  });
