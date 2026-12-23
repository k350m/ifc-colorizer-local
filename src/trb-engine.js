/* Experimental local TrimBIM TRB8 reader and material-index writer.
 * Only the observed IFC-derived FlatBuffers layout is supported. No vendor SDK or network.
 * Never translate an unknown binary model into a fictitious IFC.
 */
'use strict';
const trbFail=()=>{throw Error('TRB8: unsupported or damaged binary layout / неподдерживаемая или повреждённая структура');};
class TRBBuffer{
 constructor(buffer){this.buffer=buffer;this.bytes=new Uint8Array(buffer);this.d=new DataView(buffer);this.n=buffer.byteLength;this.decoder=new TextDecoder('utf-8',{fatal:true});}
 bounds(p,n){if(!Number.isSafeInteger(p)||!Number.isSafeInteger(n)||p<0||n<0||p+n>this.n)trbFail();return p;}
 u(p){return this.d.getUint32(this.bounds(p,4),true);}
 i(p){return this.d.getInt32(this.bounds(p,4),true);}
 h(p){return this.d.getUint16(this.bounds(p,2),true);}
 f(p){return this.d.getFloat64(this.bounds(p,8),true);}
 field(t,k,required=true){const v=t-this.i(t),n=this.h(v),sz=this.h(v+2);if(n<4||n>256||n%2||sz<4||sz>512)trbFail();this.bounds(v,n);this.bounds(t,sz);const o=4+2*k<n?this.h(v+4+2*k):0;if(!o){if(required)trbFail();return 0;}if(o<4||o+4>sz)trbFail();return t+o;}
 ptr(p){const a=this.u(p);if(!a)trbFail();return this.bounds(p+a,4);}
 table(t,k){return this.ptr(this.field(t,k));}
 vec(t,k,stride,optional=false){const f=this.field(t,k,!optional);if(!f)return {p:0,n:0,field:0};const v=this.ptr(f),n=this.u(v);if(n>10000000)trbFail();return {p:this.bounds(v+4,n*stride),n,field:f};}
 at(v,j,stride){if(j>=v.n||j<0||!Number.isInteger(j))trbFail();return v.p+j*stride;}
 str(v,j){if(j===0xffffffff)return '';const p=this.ptr(this.at(v,j,4)),n=this.u(p);if(n>16*1024*1024)trbFail();this.bounds(p+4,n+1);if(this.bytes[p+4+n]!==0)trbFail();return this.decoder.decode(this.bytes.subarray(p+4,p+4+n));}
 strings(v){return Array.from({length:v.n},(_,i)=>this.str(v,i));}
}
function isTRB8(buffer){return buffer.byteLength>=8&&String.fromCharCode(...new Uint8Array(buffer,4,4))==='TRB8';}
function trbGuid(bytes){
 // Preserve the stored UUID bytes in standard UUID spelling (little-endian first fields).
 const h=Array.from(bytes,b=>b.toString(16).padStart(2,'0')),rev=(a,b)=>h.slice(a,b).reverse().join('');
 return rev(0,4)+'-'+rev(4,6)+'-'+rev(6,8)+'-'+h.slice(8,10).join('')+'-'+h.slice(10).join('');
}
class TRBModel{
 constructor(buffer){if(!isTRB8(buffer))throw Error('Only experimental TRB8 is supported / поддерживается только TRB8 (экспериментально)');this.b=new TRBBuffer(buffer);this.format='trb';this.schema='TRB8';this.units='m';this.count=0;this.products=new Map();this.entities=new Map();this.children=new Map();this.parent=new Map();this.containers=new Map();this.materials=new Map();this.markKeys=new Map();this.relations=[];this.styles=new Map();this.warnings=[];this.metadata={schema:'TRB8',units:[['LENGTHUNIT','m']]};}
 async scan(progress=()=>{}){
  const b=this.b,root=b.u(0),obj=b.table(root,0),prop=b.table(root,1),geo=b.table(root,2);
  const ov=b.vec(obj,0,64),rv=b.vec(obj,1,12),guids=b.vec(obj,2,16),types=b.strings(b.vec(obj,6,4));
  const slots=b.vec(prop,0,8),descriptors=b.vec(prop,1,20),names=b.strings(b.vec(prop,4,4)),tags=b.strings(b.vec(prop,5,4));
  const sets=b.vec(prop,7,4),setNames=b.strings(b.vec(prop,8,4)),keys=b.strings(b.vec(prop,9,4)),defs=b.vec(prop,10,4),strings=b.vec(prop,16,4);
  const numbers=new Map([[0,b.vec(prop,11,8)],[1,b.vec(prop,12,8)],[2,b.vec(prop,13,8)],[3,b.vec(prop,14,8)],[7,b.vec(prop,17,8)]]);
  const materials=b.vec(geo,1,20),mesh=b.vec(geo,3,32),transforms=b.vec(geo,0,48),geometry=b.vec(geo,4,20),layers=b.vec(geo,2,4);
  if(!ov.n||ov.n!==guids.n||ov.n!==slots.n||!geometry.n||geometry.n!==transforms.n||!materials.n||!types.length||!types.every(t=>/^IFC[A-Z0-9_]+$/.test(t)))trbFail();
  this.geo=geometry;this.palette=materials;this.count=ov.n;this.meshCount=mesh.n;this.geometryCount=geometry.n;this.metadata.objectCount=ov.n;
  const geometryByObject=new Uint32Array(ov.n);
  for(let j=0;j<geometry.n;j++){const p=b.at(geometry,j,20),ti=b.u(p),oi=b.u(p+4),mi=b.u(p+8),ma=b.u(p+12),la=b.u(p+16);if(ti>=transforms.n||oi>=ov.n||mi>=mesh.n||ma>=materials.n||la>=layers.n)trbFail();geometryByObject[oi]++;if(j%50000===0){progress(5+10*j/geometry.n,'TRB: geometry / геометрия');await tick();}}
  const definition=[];
  for(let j=0;j<defs.n;j++){const t=b.ptr(b.at(defs,j,4)),f=b.field(t,0,false),si=f?b.u(f):0,v=b.vec(t,1,8);if(si>=setNames.length)trbFail();const fields=[];
   for(let k=0;k<v.n;k++){const a=b.at(v,k,8),ki=b.u(a),type=b.u(a+4);if(ki>=keys.length)trbFail();fields.push({key:keys[ki],norm:normKey(keys[ki]),type,pset:setNames[si]});}
   definition.push(fields);
  }
  const descriptorsByObject=new Int32Array(ov.n).fill(-1),entries=new Array(ov.n),selectedKeys=new Set([...preferred,'assemblypos','shippingtag','material','materialgrade','profile','profilename','assemblycastunitpositioncode','positioncode','guid']);
  // Property groups target actual object IDs, not the ordinal in the sorted descriptor table.
  for(let j=0;j<ov.n;j++){const sl=b.at(slots,j,8),oi=b.u(sl),di=b.u(sl+4);if(oi>=ov.n||descriptorsByObject[oi]!==-1||di>=descriptors.n)trbFail();descriptorsByObject[oi]=di;}
  for(let j=0;j<ov.n;j++){
   const a=b.at(ov,j,64),id=j+1,sourceId=b.u(a+4),ti=b.u(a+8),di=descriptorsByObject[j],slot=j;
   if(sourceId!==j||ti>=types.length||di<0||di>=descriptors.n)trbFail();
   const desc=b.at(descriptors,di,20),ni=b.u(desc+8),tagi=b.u(desc+12);if(ni>=names.length||tagi>=tags.length)trbFail();
   const coord=[b.f(a+16),b.f(a+24),b.f(a+32)];if(!coord.every(Number.isFinite))trbFail();
   const type=types[ti],isAssembly=type==='IFCELEMENTASSEMBLY',guid=trbGuid(b.bytes.subarray(guids.p+16*j,guids.p+16*j+16));
   const p={id,type,guid,name:names[ni],tag:tags[tagi],placement:id,rep:geometryByObject[j]?id:0,isAssembly,properties:new Map(),coord};
   this.entities.set(id,p);if(!nonPhysical.test(type)&&(isAssembly||p.rep))this.products.set(id,p);
   // Store associations compactly; decode full properties only when asked for a register.
   entries[slot]=[];
   Object.defineProperty(p,'propertySets',{get:()=>this.propertySetsFor(slot),enumerable:false});
   if(j%20000===0){progress(15+15*j/ov.n,'TRB: objects / объекты');await tick();}
  }
  const value=(type,i)=>{
   if(i===0xffffffff)return '';
   if(type===5)return b.str(strings,i);
   if(numbers.has(type)){const v=numbers.get(type);return i<v.n?String(b.f(b.at(v,i,8))):'';}
   // Integer and Boolean codes are deliberately not interpreted without a published schema.
   return '';
  };
  this._propData={definition,entries,value};
  for(let j=0;j<sets.n;j++){
   const t=b.ptr(b.at(sets,j,4)),f=b.field(t,0,false),di=f?b.u(f):0,fields=definition[di],vv=b.vec(t,1,4),targets=b.vec(t,2,4);
   if(!fields||fields.length!==vv.n)trbFail();
   const useful=[];
   for(let k=0;k<fields.length;k++){const d=fields[k];if(selectedKeys.has(d.norm)||axisPropertyKeys.test(d.norm)){const v=value(d.type,b.u(vv.p+k*4));if(v&&v!=='Undefined'&&v!=='-')useful.push([d.norm,v]);}}
   for(let k=0;k<targets.n;k++){const slot=b.u(targets.p+4*k);if(slot>=entries.length)trbFail();entries[slot].push([di,vv.p]);const p=this.entities.get(slot+1);for(const [key,v] of useful)if(!p.properties.has(key))p.properties.set(key,v);}
   if(j%20000===0){progress(30+55*j/sets.n,'TRB: properties / свойства');await tick();}
  }
  let validatedGUIDs=0,invalidGUIDs=0;
  for(const p of this.entities.values()){const propGUID=p.properties.get('guid');if(propGUID&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(propGUID)){validatedGUIDs++;if(propGUID.toLowerCase()!==p.guid.toLowerCase())invalidGUIDs++;}}
  this.guidValidation={validatedGUIDs,invalidGUIDs};if(invalidGUIDs)throw Error('TRB8: GUID/property association validation failed; refusing to misassign objects.');
  for(const d of definition)for(const f of d)if(f.type===5)this.markKeys.set(f.norm,f.key);
  // TRB stores parent/child relationship kinds. Do not invent physical connection pairs.
  for(let j=0;j<rv.n;j++){const a=b.at(rv,j,12),from=b.u(a)+1,to=b.u(a+4)+1,kind=b.u(a+8);if(from>ov.n||to>ov.n||from===to)trbFail();
   const category=kind===4?'assembly':kind===8?'opening':kind===2||kind===1?'spatial':'other';
   this.relations.push({relation:'TRB_REL_'+kind,id:j+1,guid:'',category,from,to,realizing:[],extra:''});
   if(kind===4||kind===1||kind===8){if(!this.children.has(from))this.children.set(from,[]);this.children.get(from).push(to);if(!this.parent.has(to))this.parent.set(to,from);}
   if(kind===2)this.containers.set(to,from);
  }
  for(const p of this.products.values()){const material=p.properties.get('material')||p.properties.get('materialgrade');if(material)this.materials.set(p.id,material);}
  this.assemblyRecordCount=0;const assemblyGUIDs=new Set();for(const p of this.products.values())if(p.isAssembly){this.assemblyRecordCount++;assemblyGUIDs.add(this.logicalIdentity(p)||'ID:'+p.id);}
  this.assemblyIdentityCount=assemblyGUIDs.size;
  if(this.assemblyRecordCount>this.assemblyIdentityCount)this.warnings.push('TRB: '+(this.assemblyRecordCount-this.assemblyIdentityCount)+' repeated assembly GUID records; consistent copies are grouped for selection / повторных записей GUID сборок; согласованные копии учитываются вместе.');
  this.warnings.push('TRB8 • Experimental / Экспериментально: native material export, no IFC conversion; geometry and properties are retained in the original binary model. Test in Trimble Connect.');
  progress(100,'TRB: ready / готово');return this;
 }
 propertySetsFor(slot){const {definition,entries,value}=this._propData,b=this.b;return entries[slot].map(([di,at])=>definition[di].map((f,k)=>({key:f.key,value:value(f.type,b.u(at+4*k)),raw:'',kind:'TRB',unit:0,quantity:[0,1,2,3].includes(f.type),pset:f.pset})));}
 async buildInventory(progress=()=>{}){progress(100);return this;}
 entityInfo(id){return this.entities.get(id)||null;}
 xyz(id){return {o:this.entities.get(id)?.coord||[0,0,0]};}
 positionOf(p){return this.entities.get(IFCModel.prototype.positionProduct.call(this,p).placement)?.coord||p.coord;}
 logicalIdentity(p){return p.guid&&p.guid!=='00000000-0000-0000-0000-000000000000'?p.guid:null;}
 parentAssembly(id){return IFCModel.prototype.parentAssembly.call(this,id);}
 spatialContainer(id){return IFCModel.prototype.spatialContainer.call(this,id);}
 unitName(){return '';}
 axesOf(p){const own=axesForItem(p);if(own.axisCodes.length)return own;const parent=this.products.get(this.parentAssembly(p.id));return parent?axesForItem(parent):own;}
 markOf(p,field){
  if(field==='name')return p.name;if(field==='tag')return p.tag;if(field.startsWith('prop:')){const key=field.slice(5);return p.properties.get(key)||p.propertySets.flat().find(f=>normKey(f.key)===key)?.value||'';}
  if(p.isAssembly)return p.properties.get('assemblycastunitmark')||p.properties.get('mark')||p.properties.get('assemblymark')||p.tag||p.name;
  return p.properties.get('assemblypos')||p.properties.get('assemblymark')||p.properties.get('mark')||p.tag||p.name;
 }
 makeIndex(...args){return IFCModel.prototype.makeIndex.apply(this,args);}
 async recolor(selected,base,progress=()=>{},index){
  const b=this.b,geo=this.geo,pal=this.palette;
  if(!index)throw Error('TRB8: selection index required');
  const members=id=>index.byId.get(id)?.memberIds||[id];
  const geometryFor=root=>{const ids=new Set();for(const member of members(root))for(const id of descendants(this,member))ids.add(id);return ids;};
  if(base!==null&&!validColor(base))throw Error('Invalid baseline color');if(base!==null)base=base.toUpperCase();const colors=physicalColors(this,selected,index);
  const preserveOriginal=base===null;
  const copy=b.buffer.slice(0),view=new DataView(copy),bytes=new Uint8Array(copy),newMaterials=[],cache=new Map(),supportedProducts=new Set(),appliedColors=new Map();
  let changed=0,styled=0;
  const materialFor=(mi,color)=>{
   const key=mi+'|'+color;if(cache.has(key))return cache.get(key);
   const p=pal.p+20*mi,record=b.bytes.slice(p,p+20);
   record[0]=parseInt(color.slice(1,3),16);record[1]=parseInt(color.slice(3,5),16);record[2]=parseInt(color.slice(5,7),16);
   // Preserve opacity and every other material attribute.
   const idx=pal.n+newMaterials.length;newMaterials.push(record);cache.set(key,idx);return idx;
  };
  for(let j=0;j<geo.n;j++){const a=geo.p+20*j,id=b.u(a+4)+1,p=this.products.get(id);if(!p)continue;
   supportedProducts.add(id);const color=colors.get(id)||base;if(color!==null){const mi=b.u(a+12);view.setUint32(a+12,materialFor(mi,color),true);changed++;styled++;if(colors.has(id)&&color!==base)appliedColors.set(id,color);}
   if(j%25000===0){progress(90*j/geo.n,'TRB: recoloring / раскраска');await tick();}
  }
  // FlatBuffers uoffsets are relative to the field and point forward. Append an aligned replacement material vector.
  const pad=(4-copy.byteLength%4)%4,vec=new Uint8Array(pad+4+20*(pal.n+newMaterials.length));const offset=copy.byteLength+pad;
  if(newMaterials.length&&offset-pal.field>0xffffffff)trbFail();
  new DataView(vec.buffer).setUint32(pad,pal.n+newMaterials.length,true);vec.set(b.bytes.subarray(pal.p,pal.p+pal.n*20),pad+4);
  newMaterials.forEach((v,j)=>vec.set(v,pad+4+(pal.n+j)*20));if(newMaterials.length)view.setUint32(pal.field,offset-pal.field,true);
  const rootResults=[];for(const [id,color] of selected){let geometry=0,applied=0,other=0,unsupported=0;for(const child of geometryFor(id)){const p=this.products.get(child);if(!p?.rep)continue;geometry++;if(!supportedProducts.has(child))unsupported++;else if((appliedColors.get(child)||base)===color.toUpperCase())applied++;else other++;}rootResults.push({id,color:color.toUpperCase(),geometry,applied,other,unsupported});}
  const products=[...this.products.values()].filter(p=>p.rep).length;
  progress(100,'TRB: ready / готово');
  return {parts:newMaterials.length?[bytes,vec]:[bytes],stats:{products,selected:appliedColors.size,targetApplied:[...colors].filter(([id,c])=>supportedProducts.has(id)&&(appliedColors.get(id)||base)===c).length,supportedProducts:supportedProducts.size,unsupportedProducts:products-supportedProducts.size,preserveOriginal,baselineProducts:preserveOriginal?0:supportedProducts.size-appliedColors.size,preservedProducts:preserveOriginal?products-appliedColors.size:0,selectedRoots:selected.size,selectedRootsComplete:rootResults.filter(r=>r.geometry>0&&r.applied===r.geometry).length,selectedRootsPartial:rootResults.filter(r=>r.applied>0&&r.applied<r.geometry).length,selectedRootsFailed:rootResults.filter(r=>!r.applied).length,originalStylesCovered:preserveOriginal?0:pal.n,originalStylesTotal:pal.n,styled,changed,newEntities:newMaterials.length},warnings:['TRB8 experimental export / экспериментальная выгрузка. Verify visual colors in Trimble Connect; no IFC conversion.'],rootResults,appliedColors,supportedProducts};
 }
}
