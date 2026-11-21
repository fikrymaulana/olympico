/**
 * Password input for the admin command-line tools. The password is typed
 * without being shown, asked twice, and never printed or logged. For scripted
 * setups ADMIN_PASSWORD can be set in the environment instead.
 */

import { createInterface } from 'node:readline';

export function askHidden(question: string): Promise<string> {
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

/** Returns the new password, or null (after printing why) when none could be read. */
export async function askNewPassword(prompt: string): Promise<string | null> {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  if (!process.stdin.isTTY) {
    console.error('No terminal to ask for a password. Set ADMIN_PASSWORD instead.');
    return null;
  }
  const password = await askHidden(prompt);
  if ((await askHidden('Type it again: ')) !== password) {
    console.error('The passwords do not match. Nothing was changed.');
    return null;
  }
  return password;
}
