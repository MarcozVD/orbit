import { generateKeyPairSync } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 3072,
  privateKeyEncoding: { format: 'pem', type: 'pkcs8' },
  publicKeyEncoding: { format: 'pem', type: 'spki' },
});

const directory = mkdtempSync(join(homedir(), '.orbit-agent-jwt-'));
writeFileSync(join(directory, 'public.pem'), publicKey, { flag: 'wx' });
writeFileSync(join(directory, 'private.pem'), privateKey, { flag: 'wx', mode: 0o600 });
console.info(directory);
