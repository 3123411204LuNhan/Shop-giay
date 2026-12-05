import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../backend/ShopGiay.Api/', import.meta.url));
function sources(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (['bin', 'obj'].includes(entry.name)) return [];
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? sources(file) : entry.name.endsWith('.cs') ? [file] : [];
  });
}

test('BCE không còn lớp Repository, caller hoặc đăng ký DI cũ', () => {
  for (const file of sources(root)) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), /\b\w*Repository\b/, path.relative(root, file));
  }
  assert.equal(existsSync(path.join(root, 'Infrastructure', 'Repositories')), false);
});

test('Các View vẫn được ASP.NET nhận diện và không phụ thuộc route theo tên class', () => {
  const files = sources(path.join(root, 'Boundary'));
  assert.ok(files.length > 0);
  for (const file of files) {
    assert.ok(file.endsWith('View.cs'), file);
    const source = readFileSync(file, 'utf8');
    assert.match(source, /\[ApiController\]/, file);
    assert.match(source, /: ControllerBase/, file);
    assert.doesNotMatch(source, /\[controller\]/i, file);
  }
});
