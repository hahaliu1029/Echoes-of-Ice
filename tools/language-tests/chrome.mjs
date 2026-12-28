// Local Google Chrome only. No shared profile, server, extensions or automation library.
// Attach exclusively to the DevTools endpoint printed by the child we launch.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

const executable = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const tmp = process.platform === 'darwin' ? '/private/tmp' : '/tmp';
const port = 9477;
const screenshots = process.argv.includes('--shots');

async function launch(directory) {
  const child = spawn(executable, [
    '--headless=new', '--no-first-run', '--no-default-browser-check', '--mute-audio',
    '--disable-component-update', '--disable-default-apps', '--disable-sync',
    '--disable-background-networking', '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding', '--disk-cache-size=1048576',
    '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=' + port,
    '--user-data-dir=' + directory, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const ready = new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error('Chrome DevTools startup timed out')), 15000);
    child.once('error', reject);
    child.once('exit', code => { clearTimeout(timeout); reject(Error('Chrome exited ' + code)); });
    child.stderr.setEncoding('utf8').on('data', line => {
      const endpoint = line.match(/DevTools listening on (ws:\/\/127\.0\.0\.1:9477\/devtools\/browser\/[a-f\d-]+)/);
      if (endpoint) {
        clearTimeout(timeout);
        resolve(endpoint[1]);
      }
    });
  });
  return { child, ready };
}

export async function chrome(run) {
  const directory = await mkdtemp(join(tmp, 'ice-echoes-en-'));
  const { child, ready } = await launch(directory);
  const exit = once(child, 'exit').catch(() => {});
  const downloads = join(directory, 'Downloads');
  let socket, send, closed;
  const close = () => closed ??= (async () => {
    if (socket?.readyState === 1 && send) await Promise.race([send('Browser.close').catch(() => {}), wait(600)]);
    socket?.close();
    const alive = () => child.pid && child.exitCode === null && child.signalCode === null;
    if (alive()) await Promise.race([exit, wait(1700)]);
    if (alive()) child.kill('SIGTERM');
    if (alive()) await Promise.race([exit, wait(3000)]);
    if (alive()) child.kill('SIGKILL');
    if (alive()) await exit;
    // Remove only the fresh random folder created for this test invocation.
    await rm(directory, { recursive: true, force: true, maxRetries: 4 });
  })();
  const interrupt = () => close().then(() => process.exit(130));
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', interrupt);
  try {
    socket = new WebSocket(await ready);
    await once(socket, 'open');
    let seq = 0;
    const pending = new Map(), errors = [], externalRequests = [];
    socket.addEventListener('message', ({ data }) => {
      const { id, error, result, method, params } = JSON.parse(data);
      if (pending.has(id)) {
        const { ok, fail } = pending.get(id);
        pending.delete(id);
        error ? fail(Error(error.message)) : ok(result);
      } else if (method === 'Runtime.exceptionThrown') {
        errors.push(params.exceptionDetails.exception?.description || params.exceptionDetails.text);
      } else if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
        errors.push(params.args.map(a => a.value || a.description).join(' '));
      } else if (method === 'Network.requestWillBeSent' && /^https?:/.test(params.request.url)) {
        externalRequests.push(params.request.url);
      }
    });
    socket.addEventListener('close', () => {
      for (const { fail } of pending.values()) fail(Error('Chrome closed'));
      pending.clear();
    });
    send = (method, params = {}, sessionId) => new Promise((ok, fail) => {
      const id = ++seq;
      pending.set(id, { ok, fail });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
    const { targetInfos } = await send('Target.getTargets');
    const { targetId } = targetInfos.find(t => t.type === 'page' && t.url === 'about:blank');
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const cmd = (method, params) => send(method, params, sessionId);
    await mkdir(downloads, { recursive: true });
    await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });
    for (const domain of ['Page', 'Runtime', 'Network']) await cmd(domain + '.enable');
    await cmd('Network.setCacheDisabled', { cacheDisabled: true });
    await cmd('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    const { product } = await send('Browser.getVersion');
    console.log(product, '· offline · dedicated profile');
    const js = async expression => {
      const { result, exceptionDetails } = await cmd('Runtime.evaluate', {
        expression, returnByValue: true, awaitPromise: true, userGesture: true,
      });
      if (exceptionDetails) throw Error(exceptionDetails.exception?.description || exceptionDetails.text);
      return result.value;
    };
    const until = async (expr, limit = 13000, step = 55) => {
      const start = Date.now();
      while (Date.now() - start < limit) {
        if (errors.length) throw Error(errors.join('\n'));
        if (await js(expr)) return;
        await wait(step);
      }
      throw Error('Timed out waiting for ' + expr);
    };
    const nav = async (name = 'Echoes-of-Ice-en.html') => {
      const url = new URL('../../' + name, import.meta.url).href;
      await cmd('Page.navigate', { url });
      await until('location.href===' + JSON.stringify(url) + ' && window.Ice?.frameReady', 38000, 120);
      await wait(630);
    };
    const size = async (width, height, touch = false) => {
      await cmd('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: 5 });
      await cmd('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch });
      await wait(175);
    };
    const shot = async name => {
      if (!screenshots || !/^[\w-]+$/.test(name)) return;
      const { data } = await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 73 });
      const shots = new URL('../../qa/english/', import.meta.url);
      await mkdir(shots, {recursive:true});
      await writeFile(new URL(name + '.jpg', shots), Buffer.from(data, 'base64'));
    };
    const key = (code, down) => {
      const [key, windowsVirtualKeyCode] = ({
        Space: [' ', 32], Enter: ['Enter', 13], Escape: ['Escape', 27], ShiftLeft: ['Shift', 16],
      })[code] || [code.slice(-1).toLowerCase(), code.at(-1).charCodeAt(0)];
      return cmd('Input.dispatchKeyEvent', { type: down ? 'keyDown' : 'keyUp', code, key, windowsVirtualKeyCode });
    };
    const tap = async (code, duration = 58) => {
      await key(code, true); await wait(duration); await key(code, false);
    };
    const click = async (selector, touch = false) => {
      const query = JSON.stringify(selector);
      await js('document.querySelector(' + query + ').scrollIntoView({block:"center"})');
      await wait(80);
      const [x, y] = await js(`(() => {
        const e = document.querySelector(${query}), b = e.getBoundingClientRect();
        const x = b.left + b.width / 2, y = b.top + b.height / 2;
        if (!e.contains(document.elementFromPoint(x, y))) throw Error('Hidden control ' + ${query});
        return [x, y];
      })()`);
      if (touch) {
        await cmd('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        await cmd('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        for (const type of ['mousePressed', 'mouseReleased']) {
          await cmd('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 });
        }
      }
      await wait(80);
    };
    await run({ cmd, js, until, wait, nav, size, shot, key, tap, click, downloads });
    if (errors.length || externalRequests.length) throw Error(JSON.stringify({ errors, externalRequests }));
    console.log('No page exceptions, console errors or HTTP(S) requests.');
  } finally {
    await close();
    process.removeListener('SIGINT', interrupt);
    process.removeListener('SIGTERM', interrupt);
  }
}
