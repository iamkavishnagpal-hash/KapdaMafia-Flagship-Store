const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const ts = require('typescript');
const path = require('node:path');
function load(file) {
  const js = ts.transpileModule(fs.readFileSync(file,'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const mod = new Module(file,module); mod.filename=file; mod.paths=module.paths;
  const original=mod.require.bind(mod);
  mod.require=id => {
    const target=id.startsWith('.') && path.resolve(path.dirname(file),id+'.ts');
    return target && fs.existsSync(target) ? load(target) : original(id);
  };
  mod._compile(js,file); return mod.exports;
}
const { parseBellaQuery } = load('src/lib/commerce/bella-search.ts');
const { validateBellaFilters } = load('src/lib/commerce/bella-inference.ts');
test('English and Hinglish searches retain explicit filters', () => {
  assert.deepEqual(parseBellaQuery('Black oversized T-shirt under ₹1,500 XL'),
    { category:'tees', color:'Black', fit:'OVERSIZED', size:'XL', maxPrice:1500 });
  assert.equal(parseBellaQuery('UK size 9 white sneakers').size,'9');
  assert.equal(parseBellaQuery('काली हुडी').category,'hoodies');
});
test('model output is restricted to known filters and bounded budgets', () => {
  assert.deepEqual(validateBellaFilters({category:'DROP TABLE',color:'Purple',size:'admin',maxPrice:-1,tool:'refund'}),{});
  assert.deepEqual(validateBellaFilters({category:'denim',color:'Black',maxPrice:4000}),
    {category:'denim',color:'Black',maxPrice:4000});
  assert.deepEqual(validateBellaFilters(null),{});
});
