import { linkSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const read = file => readFileSync(file, 'utf8');
// Linking a prepared file makes both ownership and the PID visible in one operation.
export function withWriter(snapshot, publish) {
  const lock = snapshot + '.lock';
  const ticket = lock + '.' + randomUUID() + '.tmp';
  const wait = new Int32Array(new SharedArrayBuffer(4));
  writeFileSync(ticket, String(process.pid));
  try {
    for (;;) {
      try {
        linkSync(ticket, lock);
        break;
      } catch (e) {
        if (e.code !== 'EEXIST') throw e;
        let owner;
        try {
          owner = Number(read(lock));
        } catch (err) {
          if (err.code === 'ENOENT') continue;
          throw err;
        }
        if (!Number.isSafeInteger(owner) || owner < 1) throw new Error('导入锁缺少进程号 ' + lock);
        try {
          process.kill(owner, 0);
        } catch (err) {
          if (err.code === 'ESRCH') {
            try {
              if (read(lock) === String(owner)) unlinkSync(lock);
            } catch (missing) {
              if (missing.code !== 'ENOENT') throw missing;
            }
            continue;
          }
          if (err.code !== 'EPERM') throw err;
        }
        Atomics.wait(wait, 0, 0, 50);
      }
    }
    try { return publish(); } finally { unlinkSync(lock); }
  } finally { unlinkSync(ticket); }
}
