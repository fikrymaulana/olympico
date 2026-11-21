/**
 * Create a platform administrator. This is the only way to make an admin:
 * there is no admin sign-up page.
 *
 * Run with: npm run admin:create -- --email you@example.com --first Ada --last Lovelace
 * The password is asked for on the terminal and is not shown or logged.
 * For scripted setups, ADMIN_PASSWORD can be set in the environment instead.
 */

import { parseArgs } from 'node:util';
import { createInterface } from 'node:readline';
import { getDb } from '@/lib/db';
import { createAdmin } from './questions';

function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    const output = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
    let prompted = false;
    output._writeToOutput = (s: string) => {
      if (!prompted) { output.output.write(s); prompted = true; } // the prompt itself
      else if (s.includes('\n') || s.includes('\r')) output.output.write('\n');
    };
    rl.question(question, (answer) => { rl.close(); resolve(answer); });
  });
}

async function main() {
  const { values } = parseArgs({ options: { email: { type: 'string' }, first: { type: 'string' }, last: { type: 'string' } } });
  if (!values.email || !values.first || !values.last) {
    console.error('Usage: npm run admin:create -- --email <email> --first <first name> --last <last name>');
    process.exit(2);
  }
  let password = process.env.ADMIN_PASSWORD;
  if (!password) {
    if (!process.stdin.isTTY) {
      console.error('No terminal to ask for a password. Set ADMIN_PASSWORD instead.');
      process.exit(2);
    }
    password = await askHidden('Password for the new admin: ');
    if ((await askHidden('Type it again: ')) !== password) {
      console.error('The passwords do not match. Nothing was created.');
      process.exit(1);
    }
  }

  const result = await createAdmin(getDb(), { email: values.email, firstName: values.first, lastName: values.last, password });
  if (result.ok) {
    // eslint-disable-next-line no-console -- command-line output
    console.log(`Admin created for ${values.email}. Sign in at /signin.`);
    return;
  }
  if (result.code === 'EMAIL_IN_USE') console.error('An account with that email already exists. Nothing was created.');
  else for (const [field, message] of Object.entries(result.fields)) console.error(`${field}: ${message}`);
  process.exit(1);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('Could not create the admin:', error instanceof Error ? error.message : error);
    process.exit(1);
  });
