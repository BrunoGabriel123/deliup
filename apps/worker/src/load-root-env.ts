import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadEnvFile } from 'node:process';

const candidates = [resolve(process.cwd(), '../../.env'), resolve(__dirname, '../../../.env')];

for (const envFile of candidates) {
  if (!existsSync(envFile)) continue;
  loadEnvFile(envFile);
  break;
}
