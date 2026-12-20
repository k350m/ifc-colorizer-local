/* Dependency-free regression tests. No project data or model files are used. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test } = require('node:test');
const { TextDecoder, TextEncoder } = require('node:util');
const read = name => fs.readFileSync(path.join(__dirname, 'src', name), 'utf8');
const env = { console, setTimeout, TextEncoder, TextDecoder, Blob, Response,
  DecompressionStream, module: { exports: {} } };
vm.createContext(env);
for (const name of ['ifc-engine.js', 'spreadsheets.js', 'inventory.js']) vm.runInContext(read(name), env, { filename: name });
const run = code => vm.runInContext(code, env);
const { resolveRules, normalizeAlias } = run('({resolveRules, normalizeAlias})');
const { parseDelimited, makeWorkbook, ZipReader } = run('({parseDelimited, makeWorkbook, ZipReader})');
const plain = value => JSON.parse(JSON.stringify(value));

test('Mark matching, explicit/generated suffixes, missing and conflicting requests', () => {
  const a={id:1,alias:'DEMO-B01/001',generated:false}, b={id:2,alias:'DEMO-B01/002',generated:true};
  const index={groups:new Map([['DEMO-B01',[a,b]]]),alias:new Map([[a.alias,[a]],[b.alias,[b]]]),guid:new Map(),explicit:new Map()};
  const r=resolveRules(index,[{color:'#ff0000',text:'DEMO-B01/1'},{color:'#00ff00',text:'DEMO-B01/002'},{color:'#445566',text:'MISSING-01'}]);
  assert.equal(r.items.size,2);
  assert.equal(r.generated.length,1);
  assert.equal(r.missing.length,1);
  assert.equal(normalizeAlias('DEMO-B01/1'),'DEMO-B01/001');
  const conflict=resolveRules(index,[{color:'#ff0000',text:'DEMO-B01'},{color:'#00ff00',text:'DEMO-B01/002'}]);
  assert.equal(conflict.conflicts.length,1);
});
test('CSV/TSV input and in-memory XLSX output',async()=>{
  assert.deepEqual(plain(parseDelimited('Mark;Status\n"DEMO;01";Done\nDEMO-02;Open')), [['Mark','Status'],['DEMO;01','Done'],['DEMO-02','Open']]);
  assert.deepEqual(plain(parseDelimited('Mark\tStatus\nDEMO-01\tDone')), [['Mark','Status'],['DEMO-01','Done']]);
  const workbook=await makeWorkbook([{name:'Test',headers:['Mark','Quantity'],rows:[['DEMO-01',2],['<unsafe>&',3]]}]);
  const zip=new ZipReader(await workbook.arrayBuffer());
  assert.match(await zip.read('xl/workbook.xml'),/name="Test"/);
  const sheet=await zip.read('xl/worksheets/sheet1.xml');
  assert.match(sheet,/DEMO-01/);
  assert.match(sheet,/&lt;unsafe&gt;&amp;/);
});

test('Standalone HTML includes all five sections and no network or install dependencies', () => {
  const html=fs.readFileSync(path.join(__dirname,'IFC_Colorizer.html'),'utf8');
  for(const id of ['view-color','view-project','view-instances','view-bom','view-report']) assert(html.includes('id="'+id+'"'));
  assert(html.includes("connect-src 'none'"));
  assert.equal((html.match(/<script>/g)||[]).length,4);
  assert(!/<script[^>]+src=/.test(html));
  assert(!/rel="manifest"|serviceWorker|beforeinstallprompt|installApp|pwa-banner/.test(html));
  assert(!/@@LOGO@@|APP_STYLES|APP_SCRIPTS/.test(html));
});
