const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const entry = process.argv[2];
if (!entry) {
  console.error('Usage: node scripts/run-bella-ts.cjs <script.ts> [arguments]');
  process.exit(1);
}

// Isolated CLI process. Register TypeScript so relative extensionless imports
// resolve on supported Node releases without downloading another runner.
require.extensions['.ts'] = (module, filename) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  module._compile(outputText, filename);
};

process.argv.splice(1, 1);
require(path.resolve(entry));
