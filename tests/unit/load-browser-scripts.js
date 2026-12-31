// Loads classic browser scripts (which attach their API to `window`) into an isolated context for unit tests.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..', '..');

function loadBrowserScripts(...files) {
  return loadBrowserScriptsWith({}, ...files);
}

// Same as loadBrowserScripts, with extra globals (for example a fake document or localStorage).
function loadBrowserScriptsWith(globals, ...files) {
  // A French device, as in the browser tests (SYS-I18N-12), unless the test gives its own navigator.
  const context = vm.createContext({ console, navigator: { languages: ['fr-FR'], language: 'fr-FR' }, ...globals });
  context.window = context;
  for (const file of files) {
    const source = fs.readFileSync(path.join(ROOT, file), 'utf8');
    vm.runInContext(source, context, { filename: file });
  }
  return context;
}

// Reads a JSON fixture from the repository.
// The name 'capture-v1' is the capture format derived from the single reference match (./capture-v1.js).
function fixture(file) {
  if (file === 'capture-v1') return require('./capture-v1').captureFromReference();
  return JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8'));
}

// Converts values created inside the vm context into plain objects of this realm, so that
// assert.deepStrictEqual compares structure only (prototypes differ between contexts).
function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

module.exports = { loadBrowserScripts, loadBrowserScriptsWith, fixture, plain, ROOT };
