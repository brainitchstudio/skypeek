import { randomBytes, scryptSync } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';

if (process.argv.length !== 2) throw new Error('Enter the code at the hidden prompt, never as an argument.');

const cwd = process.cwd();
const marker = `${sep}hbuilds${sep}`;
const position = cwd.indexOf(marker);
const dataDirectory = process.env.SKY_PEEK_DATA_DIR ? resolve(process.env.SKY_PEEK_DATA_DIR)
  : position < 0 ? cwd : join(cwd.slice(0, position), '.sky-peek-data');
const verifierPath = join(dataDirectory, '.sky-peek-owner-code');

if (existsSync(join(dataDirectory, '.sky-peek-passkey-required'))) {
  throw new Error('A passkey is already enrolled. Use passkey sign-in or the documented recovery procedure.');
}
if (existsSync(verifierPath)) throw new Error('The one-time owner code has already been installed.');
if (!existsSync(join(dataDirectory, '.sky-peek-config.json')) && !process.env.BETA_SESSION_SECRET) {
  throw new Error('Install Sky Peek or configure BETA_SESSION_SECRET before setting the owner code.');
}

async function readCode() {
  if (!process.stdin.isTTY) {
    let input = '';
    for await (const part of process.stdin) {
      input += part.toString('utf8');
      if (input.length > 513) throw new Error('Invalid owner code.');
    }
    return input.replace(/\r?\n$/, '');
  }
  process.stdout.write('Owner code (hidden): ');
  process.stdin.setRawMode(true);
  process.stdin.resume();
  try {
    return await new Promise((resolveInput, reject) => {
      let input = '';
      const onData = (chunk) => {
        for (const character of chunk.toString('utf8')) {
          if (character === '\r' || character === '\n') {
            process.stdin.off('data', onData);
            resolveInput(input);
            return;
          }
          if (character === '\u0003') {
            process.stdin.off('data', onData);
            reject(new Error('Cancelled.'));
            return;
          }
          if (character === '\u007f' || character === '\b') input = input.slice(0, -1);
          else if (character >= ' ' && input.length <= 512) input += character;
        }
      };
      process.stdin.on('data', onData);
    });
  } finally {
    process.stdin.setRawMode(false);
    process.stdin.pause();
    process.stdout.write('\n');
  }
}

let code = await readCode();
if (!/^[a-fA-F0-9]{64,512}$/.test(code) || code.length % 2 !== 0) {
  throw new Error('Owner code must be 64–512 hexadecimal characters, with an even length.');
}
const salt = randomBytes(16);
const verifier = `scrypt$${salt.toString('hex')}$${scryptSync(code, salt, 32).toString('hex')}`;
code = '';
mkdirSync(dataDirectory, { recursive: true, mode: 0o700 });
writeFileSync(verifierPath, verifier, { flag: 'wx', mode: 0o600 });
// Read back only the verifier, never the supplied code.
if (readFileSync(verifierPath, 'utf8') !== verifier) throw new Error('Owner code verifier was not saved correctly.');
process.stdout.write('Owner code installed. Open /admin to sign in and enroll a passkey.\n');
