// The pages of the console (js/admin-page-*.js, audit lot E) are installed by js/admin.js with its kernel K: every name
// a page reads on K is given by the kernel or put on K by a page, and admin.html loads every page before js/admin.js.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
const pages = fs
  .readdirSync(path.join(ROOT, 'js'))
  .filter((f) => /^admin-page-.*\.js$/.test(f))
  .map((f) => 'js/' + f);

function kernelNames() {
  const block = read('js/admin.js').match(/\n {2}var K = \{\n([\s\S]*?)\n {2}\};/);
  assert.ok(block, 'js/admin.js declares its kernel K');
  return new Set([...block[1].matchAll(/^\s+(\w+): \1,$/gm)].map((m) => m[1]));
}

test('every name read on K is given by the kernel or by a page', () => {
  const given = kernelNames();
  pages.forEach((file) => [...read(file).matchAll(/\n\s+K\.(\w+) = \1;/g)].forEach((m) => given.add(m[1])));
  const missing = [];
  [...pages, 'js/admin.js'].forEach((file) => {
    const text = read(file).replace(/\n\s+K\.(\w+) = \1;/g, '');
    [...text.matchAll(/\bK\.(\w+)/g)].forEach((m) => {
      if (!given.has(m[1])) missing.push(file + ': K.' + m[1]);
    });
  });
  assert.deepStrictEqual(missing, []);
});

test('admin.html loads every page of the console before js/admin.js', () => {
  const order = [...read('admin.html').matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  const kernel = order.indexOf('js/admin.js');
  assert.ok(kernel > 0);
  assert.deepStrictEqual(
    pages.filter((p) => !(order.indexOf(p) >= 0 && order.indexOf(p) < kernel)),
    [],
    'pages missing or loaded after js/admin.js'
  );
});

test('the pages install on a kernel without touching the page at load time', () => {
  const installed = [];
  const scope = { VolleyAdminPages: [] };
  pages.forEach((file) => new Function('globalThis', read(file))(scope));
  assert.strictEqual(scope.VolleyAdminPages.length, pages.length);
  // The texts are translated when a page is installed (tx, js/admin-i18n.js): the only call made on K at that time.
  const K = new Proxy(
    { tx: (french) => french },
    {
      get: (target, name) => (name in target ? target[name] : { name: name }),
      set: (target, name, value) => {
        installed.push(name);
        target[name] = value;
        return true;
      },
    }
  );
  scope.VolleyAdminPages.forEach((install) => install(K));
  ['renderClubs', 'renderCalendar', 'renderPlayers', 'renderPlatform', 'renderMembers', 'renderClubMatches'].forEach(
    (name) => assert.ok(installed.includes(name), name + ' put on K')
  );
});
