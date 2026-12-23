'use strict';
// Reproducible, entirely synthetic input. No external files or dependencies.
const assert=require('node:assert/strict'),{test}=require('node:test');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const env={console,setTimeout,TextEncoder,TextDecoder,Blob,Response,DecompressionStream,DataView,ArrayBuffer,Uint8Array,Int32Array,Uint32Array,Map,Set};
vm.createContext(env);
for(const name of ['ifc-engine.js','selection.js','trb-engine.js','inventory.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'src',name),'utf8'),env,{filename:name});
const {IFCModel,Recolor,TRBModel,buildBomSheets}=vm.runInContext('({IFCModel,Recolor,TRBModel,buildBomSheets})',env);
const guid=n=>String(n).padStart(22,'0');
const BASE='#808080';
function fixture(schema){
 const v4=schema==='IFC4',g=n=>"'"+guid(n)+"'";
 const lines=[
 "#1=IFCPERSON($,'Synthetic',$,$,$,$,$,$);",
 "#2=IFCORGANIZATION($,'Synthetic QA',$,$,$);",
 "#3=IFCPERSONANDORGANIZATION(#1,#2,$);",
 "#4=IFCAPPLICATION(#2,'1','Fixture generator','QA');",
 "#5=IFCOWNERHISTORY(#3,#4,$,.ADDED.,$,$,$,0);",
 "#6=IFCCARTESIANPOINT((0.,0.,0.));",
 "#7=IFCAXIS2PLACEMENT3D(#6,$,$);",
 "#8=IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,0.00001,#7,$);",
 "#9=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);",
 "#10=IFCUNITASSIGNMENT((#9));",
 "#11=IFCPROJECT("+g(11)+",#5,'Synthetic QA',$,$,$,$,(#8),#10);",
 "#12=IFCDIRECTION((0.,0.,1.));",
 "#13=IFCCARTESIANPOINT((0.,0.));",
 "#14=IFCAXIS2PLACEMENT2D(#13,$);",
 "#15=IFCRECTANGLEPROFILEDEF(.AREA.,$,#14,0.4,0.6);",
 "#16=IFCEXTRUDEDAREASOLID(#15,#7,#12,2.);",
 "#17=IFCSHAPEREPRESENTATION(#8,'Body','SweptSolid',(#16));",
 "#18=IFCREPRESENTATIONMAP(#7,#17);",
 "#19=IFCCARTESIANTRANSFORMATIONOPERATOR3D($,$,#6,1.,$);",
 "#20=IFCMAPPEDITEM(#18,#19);",
 "#21=IFCSHAPEREPRESENTATION(#8,'Body','MappedRepresentation',(#20));",
 "#22=IFCPRODUCTDEFINITIONSHAPE($,$,(#21));",
 "#23=IFCPRODUCTDEFINITIONSHAPE($,$,(#17));",
 "#24=IFCCOLOURRGB($,0.2,0.3,0.4);",
 v4?"#25=IFCSURFACESTYLESHADING(#24,0.35);":"#25=IFCSURFACESTYLERENDERING(#24,0.35,#24,$,$,$,$,$,.NOTDEFINED.);",
 "#26=IFCSURFACESTYLE('Synthetic',.BOTH.,(#25));",
 ...(v4?["#28=IFCSTYLEDITEM(#16,(#26),$);"]:["#27=IFCPRESENTATIONSTYLEASSIGNMENT((#26));","#28=IFCSTYLEDITEM(#16,(#27),$);"]),
 "#29=IFCLOCALPLACEMENT($,#7);",
 "#30=IFCBUILDING("+g(30)+",#5,'Synthetic building',$,$,#29,$,$,.ELEMENT.,$,$,$);",
 "#31=IFCRELAGGREGATES("+g(31)+",#5,$,$,#11,(#30));",
 "#32=IFCBUILDINGSTOREY("+g(32)+",#5,'Synthetic level',$,$,#29,$,$,.ELEMENT.,0.);",
 "#33=IFCRELAGGREGATES("+g(33)+",#5,$,$,#30,(#32));",
 "#34=IFCPROPERTYSINGLEVALUE('Assembly Mark',$,IFCLABEL('TEST-01'),$);",
 "#35=IFCPROPERTYSET("+g(35)+",#5,'Synthetic properties',$,(#34));"
 ];
 const plan=new Map([[101,'#FF0000'],[102,'#00FF00'],[104,'#0000FF']]);
 if(v4){
  lines.push("#40=IFCCARTESIANPOINTLIST3D(((0.,0.,0.),(1.,0.,0.),(0.,1.,0.),(0.,0.,1.)));",
   "#41=IFCTRIANGULATEDFACESET(#40,$,.T.,((1,3,2),(1,2,4),(2,3,4),(3,1,4)),$);",
   "#42=IFCCOLOURRGBLIST(((0.2,0.3,0.4),(0.5,0.6,0.7)));",
   "#43=IFCINDEXEDCOLOURMAP(#41,0.6,#42,(1,2,1,2));",
   "#44=IFCSHAPEREPRESENTATION(#8,'Body','Tessellation',(#41));",
   "#45=IFCPRODUCTDEFINITIONSHAPE($,$,(#44));");
  plan.set(105,'#FFFF00');
 }
 const ids=v4?[101,102,103,104,105,106]:[101,102,103,104];
 for(const [i,id] of ids.entries()){
  const p=201+i*3;lines.push('#'+p+'=IFCCARTESIANPOINT(('+i*3+'.,1.,0.));','#'+(p+1)+'=IFCAXIS2PLACEMENT3D(#'+p+',$,$);','#'+(p+2)+'=IFCLOCALPLACEMENT(#29,#'+(p+1)+');',
  '#'+id+'=IFCBUILDINGELEMENTPROXY('+g(id)+",#5,'Synthetic "+id+"',$,$,#"+(p+2)+',#'+(id>=105?45:id===104?23:22)+",'TEST-01',"+(v4?'.NOTDEFINED.':'.ELEMENT.')+');');
 }
 lines.push("#36=IFCRELDEFINESBYPROPERTIES("+g(36)+",#5,$,$,("+ids.map(i=>'#'+i).join(',')+"),#35);",
 "#37=IFCRELCONTAINEDINSPATIALSTRUCTURE("+g(37)+",#5,$,$,("+ids.map(i=>'#'+i).join(',')+"),#32);");
 return {source:"ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition [CoordinationView]'),'2;1');\nFILE_NAME('synthetic.ifc','2026-01-01T00:00:00',('QA'),('Synthetic'),'generator','QA','');\nFILE_SCHEMA(('"+schema+"'));\nENDSEC;\nDATA;\n"+lines.join('\n')+"\nENDSEC;\nEND-ISO-10303-21;\n",plan};
}

function records(text){return new Map([...text.matchAll(/^#(\d+)\s*=\s*([^;]+);/gm)].map(m=>[+m[1],m[2]]));}
function reachable(model,root){const ids=new Set(),visit=id=>{if(ids.has(id))return;ids.add(id);const r=model.get(id);if(r)for(const m of r.raw.replace(/'(?:''|[^'])*'/g,'').matchAll(/#(\d+)/g))visit(+m[1]);};visit(root);return ids;}
function painted(model,product,color){
 const ids=reachable(model,model.products.get(product).rep);
 for(const id of ids)for(const styled of model.styles.get(id)||[]){const e=reachable(model,styled);for(const n of e){const r=model.get(n);if(r.t==='IFCCOLOURRGB'&&r.a.slice(1).map(x=>Math.round(Number(x)*255)).join(',')===color)return true;}}
 return false;
}
for(const schema of ['IFC2X3','IFC4']){
 test('Keep original colors: '+schema+' shared geometry, styles and unselected original records',async()=>{
  const {source}=fixture(schema),m=await new IFCModel(source).scan(),plan=new Map([[101,'#FF0000'],[104,'#0000FF']]);
  if(schema==='IFC4')plan.set(105,'#FFFF00');
  const out=await new Recolor(m,null).run(plan);
  const output=out.parts.join(''),old=records(source),now=records(output),reopened=await new IFCModel(output).scan();
  for(const [id,value] of old)if(!plan.has(id))assert.equal(now.get(id),value,'original record #'+id);
  for(const id of plan.keys()){assert.notEqual(now.get(id),old.get(id));assert.notEqual(reopened.products.get(id).rep,m.products.get(id).rep);}
  assert(painted(reopened,101,'255,0,0'));assert(painted(reopened,104,'0,0,255'));
  assert.equal(reopened.products.get(102).rep,m.products.get(102).rep);
  assert.equal(reopened.products.get(103).rep,m.products.get(103).rep);
  if(schema==='IFC4'){
   const clone=reachable(reopened,reopened.products.get(105).rep);
   assert(reopened.indexed.some(id=>id!==43&&clone.has(Number(reopened.get(id).a[0].slice(1)))&&reopened.get(id).a[1]==='0.6'));
   assert.equal(now.get(43),old.get(43));assert.equal(now.get(42),old.get(42));
  }
  assert.equal(out.stats.preservedProducts,m.products.size-plan.size);assert.equal(out.stats.baselineProducts,0);
  assert.equal(out.stats.selectedRootsComplete,plan.size);
  assert.equal((await new Recolor(m,null).run(new Map())).parts.join(''),source);
  // Classic mode still recolors unselected geometry and uses the old default.
  const baseline=await new Recolor(m,BASE).run(plan),bm=await new IFCModel(baseline.parts.join('')).scan();
  assert(painted(bm,102,'128,128,128'));assert.equal(baseline.stats.preservedProducts,0);

  assert.equal(baseline.stats.baselineProducts,m.products.size-plan.size);
 });
}
test('Keep original colors: TRB8 material-index isolation including selected logical copies and exact empty no-op',async()=>{
 // Exercise the real material writer against a miniature invented binary buffer.
 // This is a material/geometry vector fixture, not a vendor TRB model or viewer test.
 const source=new ArrayBuffer(160),d=new DataView(source),raw=new Uint8Array(source);
 const geo={p:20,n:3},palette={p:100,n:2,field:4};
 d.setUint32(4,92,true);d.setUint32(96,2,true);
 for(let i=0;i<40;i++)raw[100+i]=(i+11)%256;
 for(let j=0;j<3;j++){const pos=geo.p+20*j;d.setUint32(pos+4,j,true);d.setUint32(pos+12,j===2?1:0,true);}
 const snapshot=Buffer.from(raw.slice());
 const model=Object.create(TRBModel.prototype);
 Object.assign(model,{b:{buffer:source,bytes:raw,u:p=>d.getUint32(p,true)},geo,palette,products:new Map([1,2,3].map(id=>[id,{id,rep:id}])),children:new Map()});
 const index={byId:new Map([[1,{memberIds:[1,3]}]])},plan=new Map([[1,'#FF0000']]);
 const result=await model.recolor(plan,null,()=>{},index),out=Buffer.concat(result.parts.map(x=>Buffer.from(x)));
 assert.equal(out.readUInt32LE(20+20+12),0,'unselected material index');
 for(const j of [0,2]){
  const idx=out.readUInt32LE(20+20*j+12),start=4+out.readUInt32LE(4)+4+20*idx;
  assert(idx>=2);assert.deepEqual([...out.subarray(start,start+3)],[255,0,0]);
  assert.deepEqual(out.subarray(start+3,start+20),snapshot.subarray(100+(j===2?20:0)+3,100+(j===2?20:0)+20));
 }
 for(let i=0;i<snapshot.length;i++)if(![[4,8],[32,36],[72,76]].some(([a,b])=>i>=a&&i<b))assert.equal(out[i],snapshot[i],'immutable byte '+i);
 assert.deepEqual(Buffer.from(raw),snapshot);
 assert.equal(result.stats.preservedProducts,1);assert.equal(result.stats.selectedRootsComplete,1);
 assert.deepEqual(Buffer.concat((await model.recolor(new Map(),null,()=>{},index)).parts.map(x=>Buffer.from(x))),snapshot);
 const baseline=await model.recolor(plan,BASE,()=>{},index);
 assert.equal(baseline.stats.baselineProducts,1);assert.equal(baseline.stats.preservedProducts,0);
 const same=await model.recolor(new Map([[1,BASE]]),BASE,()=>{},index);assert.equal(same.stats.targetApplied,2);assert.equal(same.stats.selectedRootsComplete,1);
});
test('Keep original colors: RU/EN control and report wiring are present in standalone HTML',()=>{
 const html=fs.readFileSync(path.join(__dirname,'IFC_Colorizer.html'),'utf8');
 assert.match(html,/id="keepOriginal" type="checkbox"/);
 assert.match(html,/Keep original colors of unselected objects/);
 assert.match(html,/keepOriginal.*?checked\?null:/);
 assert.match(html,/base'\)\.disabled=busy\|\|\$\('keepOriginal'\)\.checked/);
 assert.match(html,/Original-color objects/);
});
test('Keep original colors: functional UI, export and report in both languages',async()=>{
 class NodeMock{
  constructor(tag='div',text=''){this.tag=tag;this.text=String(text);this.children=[];this.style={};this.dataset={};this.value='';this.checked=false;this.disabled=false;this.hidden=false;this.events=new Map();}
  set textContent(v){this.text=String(v??'');this.children=[];}
  get textContent(){return this.text+this.children.map(n=>n.textContent).join('');}
  append(...nodes){for(const n of nodes)this.children.push(n instanceof NodeMock?n:new NodeMock('text',n));}
  replaceChildren(...nodes){this.text='';this.children=[];this.append(...nodes);}
  querySelectorAll(){return [];}
  querySelector(){return null;}
  setAttribute(){}
  addEventListener(event,fn){this.events.set(event,fn);}
 }
 const template=fs.readFileSync(path.join(__dirname,'src/index.template.html'),'utf8'),nodes=new Map([...template.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new NodeMock()]));
 const get=id=>{assert(nodes.has(id),'Unknown ID '+id);return nodes.get(id);},document={getElementById:get,createElement:t=>new NodeMock(t),createTextNode:t=>new NodeMock('text',t),querySelectorAll:()=>[]};
 const ctx={...env,document,Node:NodeMock,source:fixture('IFC2X3').source,window:{confirm:()=>true,scrollTo(){}}};vm.createContext(ctx);
 const run=code=>vm.runInContext(code,ctx);
 for(const name of ['ifc-engine.js','selection.js','trb-engine.js','spreadsheets.js','inventory.js','app.js']){
  let text=fs.readFileSync(path.join(__dirname,'src',name),'utf8');
  if(name==='app.js')text=text.slice(0,text.indexOf('const on=(id,event,fn)'));
  vm.runInContext(text,ctx,{filename:name});
 }
 for(const [id,value] of Object.entries({field:'auto',scope:'part',order:'step',base:'#808080',instanceFilter:'all',auditFilter:'all'}))get(id).value=value;
 await run(`(async()=>{model=await new IFCModel(source).scan();await model.buildInventory();index=model.makeIndex('auto','part','step');allInstances=[...index.groups.values()].flat();markRowsCache=[...index.groups];stats=inventoryStats(model,index);selectedFile={name:'synthetic.ifc',size:source.length};groups=[{id:1,name:'',color:'#FF0000',text:'${guid(101)}'}];resolved=resolveRules(index,groups);downloadBlob=(blob,name)=>{fileResult={blob,name};};goView=v=>{view=v;};})()`);
 assert.equal(run('resolved.items.size'),1);
 for(const language of ['ru','en']){
  run('language='+JSON.stringify(language));
  get('keepOriginal').checked=true;run("updateControls();renderInstances()");
  assert.equal(get('base').disabled,true);assert.match(get('instanceRows').textContent,language==='ru'?/Исходные цвета/:/Original colors/);
  get('confirm').checked=true;run('updateControls()');
  await run('saveIfc()');assert(ctx.fileResult?.blob,'UI did not export');assert.equal(run('lastExport.preserveOriginal'),true);
  const old=records(ctx.source),now=records(await ctx.fileResult.blob.text());
  assert.equal(now.get(102),old.get(102));assert.equal(now.get(28),old.get(28));assert.notEqual(now.get(101),old.get(101));
  assert.match(get('reportMetrics').textContent,language==='ru'?/С исходными цветами/:/Original-color objects/);
  const sheets=run('buildBomSheets(model,index,{T,scope:"part",resolved,lastExport})');
  const summary=sheets[0].rows;
  assert.equal(summary.find(r=>r[0]===(language==='ru'?'Объектов с исходными цветами':'Original-color objects'))[1],3);
  const elements=sheets.find(s=>s.name===(language==='ru'?'Детали':'Elements'));
  const col=elements.headers.indexOf(language==='ru'?'Цвет после экспорта':'Exported color');
  assert.equal([...elements.rows].find(r=>r[0]===102)[col],language==='ru'?'Исходные цвета':'Original colors');
  // The first actual numeric data row must not be mistaken for a second header.
  get('importSheet').value='0';run("spreadsheet={read:async()=>[['Mark','Quantity','Other'],['101','2','3'],['102','4','5']]};");
  await run('readImportSheet()');assert.equal(Number(get('importStart').value),2);
  assert.equal(run('importPlan().total'),6);
  get('importFilterCol').value='0';get('importStart').value='1.5';run('updateImportFilter()');assert.equal(get('applyImport').disabled,true);
  run("spreadsheet={read:async()=>{throw Error('synthetic bad sheet')}}");await run('readImportSheet()');assert.equal(get('importFields').hidden,true);assert.equal(get('applyImport').disabled,true);
  get('keepOriginal').checked=false;run('updateControls()');
  assert.equal(get('base').disabled,false);assert.equal(run('baselineColor()'),BASE);
 }
});

test('IFC2X3/IFC4 recoloring preserves source transparency and indexed opacity',async()=>{
 for(const schema of ['IFC2X3','IFC4']){
  const {source}=fixture(schema),model=await new IFCModel(source).scan();
  const out=await new Recolor(model,BASE).run(new Map([[101,'#FF0000'],[104,'#0000FF']]));
  const reopened=await new IFCModel(out.parts.join('')).scan();
  for(const id of [101,102,104]){
   const all=reachable(reopened,reopened.products.get(id).rep),ts=[];
   for(const g of all)for(const sid of reopened.styles.get(g)||[])for(const n of reachable(reopened,sid)){
    const r=reopened.get(n);if(/^IFCSURFACESTYLE(?:SHADING|RENDERING)$/.test(r.t))ts.push(Number(r.a[1]));
   }
   assert(ts.length);assert(ts.every(v=>v===0.35),'Unexpected opacity: '+ts);
  }
  if(schema==='IFC4')for(const id of reopened.indexed){const r=reopened.get(id);assert.equal(Number(r.a[1]),0.6);assert.equal(r.a[3],'(1,1,1,1)');}
 }
});
test('IFC export refuses conflicting colors on overlapping geometry instead of silently overriding',async()=>{
 const {source}=fixture('IFC2X3'),m=await new IFCModel(source).scan();
 m.children.set(999,[101]);m.children.set(998,[101]);
 await assert.rejects(new Recolor(m,BASE).run(new Map([[999,'#FF0000'],[998,'#00FF00']])),/conflict/i);
});
