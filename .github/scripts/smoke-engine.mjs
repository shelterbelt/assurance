// Starts the bundled engine and expects an answer over its WebSocket.
//
// Usage: node smoke-engine.mjs ENGINE_JAR
//
// The engine needs a display, so CI runs this under xvfb-run. It is started in
// an empty folder with its own HOME, so no database from elsewhere is read.
//
// Exit status: 0 the engine answered a hello with its version, 1 anything else.
// The engine is ended in every case.
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const READY_SECONDS = 60;
const ANSWER_SECONDS = 10;
// The line the app's launcher waits for (ui/src/engine/launcher.ts).
const READY_LINE = /^ASSURANCE_READY (ws:\/\/127\.0\.0\.1:\d+) v\d+\s*$/m;

const [jar] = process.argv.slice(2);
if (!jar) {
  console.error('Usage: node smoke-engine.mjs ENGINE_JAR');
  process.exit(1);
}

const folder = mkdtempSync(join(tmpdir(), 'smoke-engine-'));
const home = join(folder, 'home');
mkdirSync(home);

let output = '';
const engine = spawn('java', ['-jar', resolve(jar), '--headless', '--port=0'], {
  cwd: folder,
  env: { ...process.env, HOME: home },
  stdio: ['ignore', 'pipe', 'pipe'],
});
const ended = new Promise((done) => {
  engine.on('exit', (code, signal) => done(`code=${code}, signal=${signal}`));
  engine.on('error', (error) => done(error.message));
});
const address = new Promise((found) => {
  let stdout = '';
  engine.stdout.on('data', (chunk) => {
    stdout += chunk;
    output += chunk;
    const match = stdout.match(READY_LINE);
    if (match) found(match[1]);
  });
});
engine.stderr.on('data', (chunk) => {
  output += chunk;
});

// Fails when the engine ends first or the time runs out.
async function within(seconds, what, promise) {
  let timer;
  const late = new Promise((_, fail) => {
    timer = setTimeout(() => fail(new Error(`no ${what} within ${seconds} s`)), seconds * 1000);
  });
  const gone = ended.then((how) => {
    throw new Error(`the engine ended before its ${what} (${how})`);
  });
  try {
    return await Promise.race([promise, late, gone]);
  } finally {
    clearTimeout(timer);
  }
}

async function hello(url) {
  const socket = new WebSocket(url);
  const answer = new Promise((done, fail) => {
    socket.addEventListener('open', () => {
      socket.send(
        JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'hello',
          params: { uiVersion: 'smoke', protocolVersion: 1 },
        }),
      );
    });
    socket.addEventListener('message', (event) => {
      try {
        const reply = JSON.parse(event.data);
        if (reply.id !== 1) return;
        const version = reply.result?.engineVersion;
        if (typeof version === 'string' && version !== '') done(version);
        else fail(new Error(`the answer to hello has no engineVersion: ${event.data}`));
      } catch (error) {
        fail(error);
      }
    });
    socket.addEventListener('error', () => fail(new Error(`no connection to ${url}`)));
  });
  const version = await within(ANSWER_SECONDS, 'answer to hello', answer);
  // The engine only closes the connection for this; the process is ended below.
  socket.send(JSON.stringify({ jsonrpc: '2.0', method: 'shutdown' }));
  return version;
}

async function end() {
  if (engine.exitCode !== null || engine.signalCode !== null || !engine.pid) return;
  engine.kill('SIGTERM');
  const forced = setTimeout(() => engine.kill('SIGKILL'), 5000);
  await ended;
  clearTimeout(forced);
}

let status = 1;
try {
  const url = await within(READY_SECONDS, 'ready line', address);
  const version = await hello(url);
  console.log(`Engine answered: ${version}`);
  status = 0;
} catch (error) {
  console.log(output);
  console.error(`Engine did not answer: ${error.message}`);
} finally {
  await end();
  rmSync(folder, { recursive: true, force: true });
}
process.exit(status);
