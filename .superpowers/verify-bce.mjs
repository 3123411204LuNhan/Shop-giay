import 'dotenv/config';
import { runIntegration } from '../frontend/scripts/test-integration.js';
import { spawn } from 'node:child_process';
const api = (args, env, signal) => spawn('dotnet', ['.superpowers/bce-build/ShopGiay.Api.dll', ...args], { stdio: 'inherit', env, signal });
const vite = (env, signal) => spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'frontend'], { stdio: 'inherit', env, signal });
process.exitCode = await runIntegration(api, vite);
