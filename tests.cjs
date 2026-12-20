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
for (const name of ['ifc-engine.js', 'selection.js', 'trb-engine.js', 'spreadsheets.js', 'inventory.js']) vm.runInContext(read(name), env, { filename: name });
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
  assert.equal((html.match(/<script>/g)||[]).length,6);
  assert(!/<script[^>]+src=/.test(html));
  assert(!/rel="manifest"|serviceWorker|beforeinstallprompt|installApp|pwa-banner/.test(html));
  assert(!/@@LOGO@@|APP_STYLES|APP_SCRIPTS/.test(html));
});

test('Quantity rules allocate 3 then 2 of 10 copies with no overlap; shortage is explicit',()=>{
 const copies=Array.from({length:10},(_,i)=>({id:i+1,alias:'DEMO-B01/'+String(i+1).padStart(3,'0'),generated:true,axisCodes:[],axisLabels:[],axisSource:'none'}));
 const idx={groups:new Map([['DEMO-B01',copies]]),alias:new Map(),guid:new Map(),explicit:new Map()};
 const r=resolveRules(idx,[{color:'#ABCDEF',text:'DEMO-B01 | 3'},{color:'#112233',text:'DEMO-B01 | 2'}]);
 assert.deepEqual([...r.items.keys()],[1,2,3,4,5]);assert.equal(r.conflicts.length,0);assert.equal(r.generated.length,0);
 const shortage=resolveRules(idx,[{color:'#112233',text:'DEMO-B01 | 12'}]);assert.equal(shortage.items.size,10);assert.equal(shortage.details[0].shortfall,2);assert.equal(shortage.missing.length,1);
 const fallback=resolveRules(idx,[{color:'#ABCDEF',text:'DEMO-B01 | 6-7/Б-В | 3'}]);
 assert.equal(fallback.items.size,3);assert.equal(fallback.fallback.length,1);
 assert.equal(resolveRules(idx,[{color:'#ABCDEF',text:'DEMO-B01 | 6-7/Б-В'}]).ambiguous.length,1);
});
test('Axis selection uses real recorded codes and intersection labels, never unrelated matches',()=>{
 const axes=run('axesForItem');
 const a={id:1,alias:'DEMO-A/001',...axes({properties:new Map([['assemblycastunitpositioncode','6-7/Б-В']])})};
 const b={id:2,alias:'DEMO-A/002',...axes({properties:new Map([['assemblycastunitpositioncode','7-8/В-Г']])})};
 const c={id:3,alias:'DEMO-A/003',...axes({properties:new Map()})};
 const idx={groups:new Map([['DEMO-A',[a,b,c]]]),alias:new Map(),guid:new Map(),explicit:new Map()};
 assert.deepEqual([...resolveRules(idx,[{color:'#ABCDEF',text:'DEMO-A | 6-7/Б-В | 1'}]).items.keys()],[1]);
 assert.deepEqual([...resolveRules(idx,[{color:'#ABCDEF',text:'DEMO-A | 6+Б'}]).items.keys()],[1]);
 const incomplete=resolveRules(idx,[{color:'#ABCDEF',text:'DEMO-A | 6+Б | 3'}]);
 assert.equal(incomplete.items.size,1);assert.equal(incomplete.details[0].shortfall,2);assert.equal(incomplete.fallback.length,0);
 const wrong=resolveRules(idx,[{color:'#ABCDEF',text:'DEMO-A | 99 | 1'}]);assert.equal(wrong.items.size,0);assert.equal(wrong.missing.length,1);
 assert.equal(resolveRules(idx,[{color:'#ABCDEF',text:'DEMO-A | * | -1'}]).ambiguous.length,1);
});
test('TRB8 parser rejects truncated binary model, no claimed IFC conversion',()=>{
 const {TRBModel,isTRB8}=run('({TRBModel,isTRB8})');
 const buf=new ArrayBuffer(16);new Uint8Array(buf).set(new TextEncoder().encode('TRB8'),4);
 assert(isTRB8(buf));return assert.rejects(new TRBModel(buf).scan(),/TRB8/);
});
