/* Axis/quantity selection. Explicit location codes are authoritative; no fuzzy mark or axis changes. */
'use strict';
const axisPropertyKeys = /^(?:(?:assembly|castunit|assemblycastunit)?(?:grid|gridaxis|gridaxes|gridline|gridlines|gridlocation|gridintersection|axis|axes|axislocation|axislocationcode|positioncode)|ось|оси|координационныеоси|разбивочныеоси|привязкакосям|кодпозиции)$/;
const axisNorm = v => String(v ?? '').normalize('NFKC').trim().toUpperCase().replace(/[‐‑‒–—−]/g,'-').replace(/\s*([/+\-])\s*/g,'$1');
const axisTokens = v => axisNorm(v).split(/[\s/+,;\-]+/).filter(Boolean);
function locationCodes(p){
 const out=[];
 for(const [k,v] of p.properties||[]){
  if(!axisPropertyKeys.test(k)||!v)continue;
  const code=axisNorm(v);
  // A location code containing only a signed height, a decimal value or a placeholder is not an axis.
  if(!code||/^(?:\$|\?|N\/?A|NONE|UNDEFINED|НЕТ|-)$/i.test(code)||/^[+-]\d+(?:[.,]\d+)?$/.test(code)&&/positioncode|кодпозиции/.test(k))continue;
  if(/^[+-]?\d+[.,]\d+$/.test(code)||!/[\p{L}\p{N}]/u.test(code))continue;
  out.push(code);
 }
 return [...new Set(out)];
}
function axesForItem(p){const codes=locationCodes(p);return {axisCodes:codes,axisLabels:[...new Set(codes.flatMap(axisTokens))],axisSource:codes.length?'property':'none'};}
function axisMatch(item,query){
 const q=axisNorm(query),codes=item.axisCodes||[],labels=item.axisLabels||[];
 if(codes.includes(q)||labels.includes(q))return true;
 // '+' means intersection of labels; '/' and '-' within a location code demand the exact recorded span.
 if(q.includes('+')||q.includes('/')&&!q.includes('-'))return q.split(/[+/]/).filter(Boolean).every(x=>labels.includes(x)||codes.includes(x));
 if(q.includes('/'))return codes.some(c=>c.split('/').sort().join('/')===q.split('/').sort().join('/'));
 return false;
}
function splitRequests(text){
 return String(text||'').split(/[\r\n;]+/).flatMap(s=>s.includes('|')?[s.trim()]:s.split(/[\t,]+/).map(x=>x.trim())).filter(Boolean);
}
function parseSelection(raw){
 const fields=raw.split('|').map(x=>x.trim());
 const mark=fields[0];let axis='',qty=null;
 if(fields.length===2){if(/^[+-]?\d+(?:[.,]\d+)?(?:[eE][+-]?\d+)?$/.test(fields[1]))qty=/^\d+$/.test(fields[1])?Number(fields[1]):NaN;else axis=fields[1];}
 else if(fields.length===3){axis=fields[1];if(fields[2])qty=/^\d+$/.test(fields[2])?Number(fields[2]):NaN;}
 if(axis==='*')axis='';
 if(!mark||fields.length>3||fields.length>1&&!axis&&qty===null||qty!==null&&(!Number.isSafeInteger(qty)||qty<1||qty>100000000)||axis.includes('+')&&axis.split('+').some(s=>!s.trim()))return {invalid:true,mark,axis,qty};
 return {mark,axis:axisNorm(axis),qty,invalid:false};
}
function selectionModeLabel(mode,T){return ({all:T('Все','All'),exact:T('Точный номер','Exact instance'),axis:T('По осям','By axes'),quantity:T('По очереди','Sequential'),fallback:T('Без осей → по очереди','No axes → sequential'),invalid:T('Неверная запись','Invalid input'),noaxes:T('Нет осей; укажите количество','No axes; specify quantity'),short:T('Недостаточно экземпляров','Insufficient instances'),identity:T('Конфликт GUID','GUID conflict')})[mode]||mode||'—';}
const uuidRE=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const lookupGuid=v=>uuidRE.test(v)?v.toLowerCase():v;
// Spreadsheet quantities are additive, unlike duplicate manual requests.
function aggregateImport(rows,{markCol,axisCol='',qtyCol='',countRows=false}){
 const requests=new Map();let total=0,invalid=0;const cols=[String(markCol),...(axisCol===''?[]:[String(axisCol)]),...(qtyCol===''?[]:[String(qtyCol)])];if(new Set(cols).size!==cols.length)return {values:[],total:0,invalid:1,counted:qtyCol!==''||countRows};
 for(const r of rows){
  const mark=String(r[markCol]??'').trim(),axis=axisCol===''?'':axisNorm(r[axisCol]??''),counted=qtyCol!==''||countRows;
  if(!mark)continue;
  const rawQty=qtyCol===''?'1':String(r[qtyCol]??'').trim(),qty=counted&&/^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(rawQty)?Number(rawQty):null;
  if(/[|\r\n;]/.test(mark)||!counted&&!axis&&/[,\t]/.test(mark)||/[|\r\n;]/.test(axis)||counted&&(!Number.isSafeInteger(qty)||qty<0||qty>100000000)){invalid++;continue;}
  if(counted&&qty===0)continue;
  const key=JSON.stringify([normalizeAlias(mark),axis]),prior=requests.get(key);
  if(prior&&counted){if(prior.qty+qty>100000000){invalid++;continue;}prior.qty+=qty;}
  else if(!prior)requests.set(key,{mark,axis,qty:counted?qty:null});
  if(counted)total+=qty;
 }
 const values=[...requests.values()].map(({mark,axis,qty})=>qty!==null?mark+' | '+(axis||'*')+' | '+qty:axis?mark+' | '+axis:mark);
 return {values,total,invalid,counted:qtyCol!==''||countRows};
}
function resolveRules(index,rules){
 let visual=null;const suggest=key=>{if(!visual){visual=new Map();for(const k of new Set([...index.groups.keys(),...index.alias.keys()])){const v=confusableKey(k);if(!visual.has(v))visual.set(v,[]);visual.get(v).push(k);}}return (visual.get(confusableKey(key))||[]).filter(x=>x!==key).slice(0,8);};
 const items=new Map(),missing=[],ambiguous=[],generated=[],conflicts=[],matched=[],details=[],groupStats=[],fallback=[];
 const reserved=new Set();
 for(const group of rules)for(const token of splitRequests(group.text)){
  const req=parseSelection(token);if(req.invalid)continue;const key=normalizeAlias(req.mark),direct=index.guid.get(lookupGuid(req.mark));
  const hits=direct?[direct]:/\/\d+$/.test(key)?index.alias.get(key)||[]:[];
  if(hits.length!==1||hits[0].identityConflict||index.guidConflicts?.has(lookupGuid(req.mark)))continue;
  const item=hits[0];if(req.axis&&!(item.axisSource&&item.axisSource!=='none'&&axisMatch(item,req.axis))&&!(req.qty!==null&&(!item.axisSource||item.axisSource==='none')))continue;
  reserved.add(item.id);
 }
 for(let gi=0;gi<rules.length;gi++){
  const g=rules[gi];if(!validColor(g.color))throw Error('Invalid color');
  const raw=splitRequests(g.text),requests=new Map(),ids=new Set();let found=0,miss=0,amb=0,gen=0,n=0;
  for(const token of raw){const req=parseSelection(token),direct=index.guid.has(lookupGuid(req.mark))||guidRE.test(req.mark)||uuidRE.test(req.mark),key=direct?'GUID:'+lookupGuid(req.mark):normalizeAlias(req.mark);const canonical=req.invalid?'INVALID:'+token:[key,req.axis,req.qty===null?'all':'quantity'].join('|');if(!requests.has(canonical))requests.set(canonical,{token,req,key});else if(!req.invalid&&req.qty!==null){const prior=requests.get(canonical);prior.req.qty+=req.qty;prior.token=prior.req.mark+' | '+(prior.req.axis||'*')+' | '+prior.req.qty;if(prior.req.qty>100000000)prior.req.invalid=true;}}
  for(const {token,req} of requests.values()){
   const key=normalizeAlias(req.mark),direct=index.guid.get(lookupGuid(req.mark)),individual=!!direct||/\/\d+$/.test(key);
   let hits=direct?[direct]:index.alias.get(key)||index.groups.get(key)||index.explicit.get(norm(req.mark))||[];
   let mode=req.axis?'axis':req.qty!==null?'quantity':individual?'exact':'all',status='found',needConfirm=false,shortfall=0;
   const available=hits.length;
   if(index.guidConflicts?.has(lookupGuid(req.mark))||hits.some(i=>i.identityConflict)){status='ambiguous';mode='identity';hits=[];}
   else if(req.invalid){status='ambiguous';mode='invalid';hits=[];}
   else if(!hits.length){status='missing';}
   else if(individual&&hits.length!==1){status='ambiguous';hits=[];}
   else if(req.axis){
    const known=hits.filter(i=>i.axisSource&&i.axisSource!=='none');
    if(known.length){hits=known.filter(i=>axisMatch(i,req.axis));}
    else if(req.qty!==null){mode='fallback';fallback.push(token);}
    else{status='ambiguous';mode='noaxes';hits=[];}
   }
   if(status==='found'&&req.qty!==null){
    // Repeated count rules allocate distinct instances in the index order; exact rules still detect overlaps.
    hits=hits.filter(i=>individual?(!items.has(i.id)||items.get(i.id)!==g.color.toUpperCase()):!items.has(i.id)&&!reserved.has(i.id)).slice(0,req.qty);
    shortfall=req.qty-hits.length;if(shortfall>0)status='missing';
   }
   if(status==='found'&&!hits.length)status='missing';
   if(individual&&!direct&&hits[0]?.generated){needConfirm=true;generated.push(token);gen++;}
   if(status==='ambiguous'){ambiguous.push(token);amb++;}
   else if(status==='missing'){missing.push(token+(shortfall?' (−'+shortfall+')':''));miss++;}
   else found++;
   const d={group:gi,token,status,count:hits.length,available,requestedQty:req.invalid?null:req.qty,axis:req.axis,mode,shortfall,generated:needConfirm,ids:hits.map(i=>i.id),suggestions:!available&&status==='missing'?suggest(key):[]};
   if(status==='missing'&&!req.invalid&&req.qty!==null&&!shortfall){d.shortfall=req.qty-hits.length;}
   details.push(d);
   for(const item of hits){const color=g.color.toUpperCase();if(items.has(item.id)&&items.get(item.id)!==color)conflicts.push(item.alias);items.set(item.id,color);ids.add(item.id);n++;}
  }
  matched.push(n);groupStats.push({group:gi,requested:requests.size,found,missing:miss,ambiguous:amb,generated:gen,instances:ids.size,duplicateInputs:raw.length-requests.size});
 }
 const requestedQuantity=details.reduce((n,d)=>n+(d.requestedQty||0),0),quantityShortfall=details.reduce((n,d)=>n+(d.shortfall||0),0);return {items,missing,ambiguous,generated,conflicts,matched,details,groupStats,fallback,requestedQuantity,quantityShortfall,requested:details.length,found:details.filter(x=>x.status==='found').length};
}
/* Straight polyline grid axes: use actual placement origins, not guessed nearest labels. */
function validLocalPlacement(m,id){
 const seen=new Set();if(!id)return false;
 while(id){if(seen.has(id)||seen.size>100)return false;seen.add(id);const r=m.get(id),ax=m.get(idOf(r?.a[1])),pt=m.get(idOf(ax?.a[0]));if(r?.t!=='IFCLOCALPLACEMENT'||!/^IFCAXIS2PLACEMENT[23]D$/.test(ax?.t||'')||pt?.t!=='IFCCARTESIANPOINT'||tuple(pt.a[0]).some(x=>!Number.isFinite(x)))return false;id=idOf(r.a[0]);}
 return true;
}
function axisSegments(m){
 const grids=[];
 for(const id of m.gridIds||[]){
  const r=m.get(id),pl=idOf(r.a[5]);if(pl&&!validLocalPlacement(m,pl))continue;
  const transform=m.xyz(pl),axes=[];
  for(const aid of [...new Set([7,8,9].flatMap(k=>refs(r.a[k])))]){
   const axis=m.get(aid),label=axisNorm(str(axis?.a[0])),curve=m.get(idOf(axis?.a[1]));if(axis?.t!=='IFCGRIDAXIS'||!label||curve?.t!=='IFCPOLYLINE')continue;
   const pts=refs(curve.a[0]).map(pid=>{const p=m.get(pid);if(p?.t!=='IFCCARTESIANPOINT')return null;const a=tuple(p.a[0]);while(a.length<3)a.push(0);return a.every(Number.isFinite)?add(transform.o,apply(transform,a)):null;});if(pts.length<2||pts.some(p=>!p))continue;
   const segments=[];for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],dx=b[0]-a[0],dy=b[1]-a[1];if(dx*dx+dy*dy>1e-12)segments.push({a,dx,dy,len:dx*dx+dy*dy});}
   if(segments.length)axes.push({label,segments});
  }
  if(axes.length)grids.push({container:m.spatialContainer(id),axes});
 }
 return grids;
}
function ifcAxesForItem(m,p){
 const explicit=axesForItem(p);if(explicit.axisCodes.length)return explicit;
 const part=m.positionProduct(p);if(part!==p){const viaPart=axesForItem(part);if(viaPart.axisCodes.length)return viaPart;}
 if(!m._axisGrids)m._axisGrids=axisSegments(m);
 if(!m._axisGrids.length||!validLocalPlacement(m,part.placement))return explicit;
 const tol={m:.05,mm:50,cm:5,dm:.5}[m.units];if(!tol)return explicit;
 const container=m.spatialContainer(p.id)||m.spatialContainer(part.id);
 const ancestry=new Set();let c=container;while(c&&!ancestry.has(c)){ancestry.add(c);c=m.parent.get(c)||0;}
 let grids=m._axisGrids.filter(g=>g.container&&ancestry.has(g.container));if(!grids.length&&m._axisGrids.length===1&&!m._axisGrids[0].container)grids=m._axisGrids;
 if(!grids.length)return explicit;
 const pt=m.positionOf(p),labels=new Set();
 for(const g of grids)for(const axis of g.axes)if(axis.segments.some(s=>{const x=pt[0]-s.a[0],y=pt[1]-s.a[1],t=Math.max(0,Math.min(1,(x*s.dx+y*s.dy)/s.len));return Math.hypot(x-t*s.dx,y-t*s.dy)<=tol;}))labels.add(axis.label);
 return {axisCodes:[],axisLabels:[...labels],axisSource:'grid'};
}

// Physical geometry may be shared by multiple selected roots (nested assemblies,
// coverings or TRB copies). Never apply an arbitrary last color.
function physicalColors(model,selected,index){
 const colors=new Map();
 for(const [root,raw] of selected){
  if(!validColor(raw))throw Error('Invalid color');
  if(index?.byId.get(root)?.identityConflict)throw Error('GUID identity conflict: '+root);
  const stack=[...(index?.byId.get(root)?.memberIds||[root])],seen=new Set(),color=raw.toUpperCase();
  while(stack.length){const id=stack.pop();if(seen.has(id))continue;seen.add(id);
   if(model.products.get(id)?.rep){if(colors.has(id)&&colors.get(id)!==color)throw Error('Geometry color conflict: #'+id);colors.set(id,color);}
   for(const child of model.children.get(id)||[])stack.push(child);
  }
 }
 return colors;
}
function requestLabel(d,T){return d.status==='found'?T('Найдено полностью','Fully matched'):d.status==='ambiguous'?T('Неоднозначно','Ambiguous'):d.count>0?T('Частично найдено','Partially matched'):T('Не найдено','Not found');}
