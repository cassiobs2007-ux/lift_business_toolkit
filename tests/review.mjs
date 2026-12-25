// Run with node tests/review.mjs from any directory. No applications or accounts needed.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
const read=(p,enc='utf8')=>readFileSync(new URL('../'+p,import.meta.url),enc);
const js=read('index.html').match(/<script>([\s\S]*?)<\/script>/)[1];
const stub=(seed={})=>{
  const nodes=new Map(),storage=new Map(Object.entries(seed));
  const q=id=>{
    if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',hidden:false,classList:{add(){},remove(){}},
      close(){this.open=false},showModal(){this.open=true},focus(){},scrollIntoView(){}});
    return nodes.get(id);
  };
  const sandbox=vm.createContext({
    console,document:{querySelector:q,getElementById:id=>q('#'+id),body:q('body'),addEventListener(){}},
    localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},window:{scrollTo(){}},
    setTimeout(){},clearTimeout(){},alert:assert.fail,confirm:()=>true,innerWidth:390,
    FormData:class{constructor(el){this.val=el.val}get(k){return this.val[k]??null}}
  });
  const run=s=>vm.runInContext(s,sandbox);
  for(const name of ['coach','review','workshops','language','walk'])run(read(name+'.js'));
  run(js);run('function eventFor(val){return {preventDefault(){},target:{val}}}');
  return {run,q,storage};
};
let count=0;
function check(label,fn){fn();console.log('PASS',label);count++}
const {run,q,storage}=stub(),main=()=>q('#main').innerHTML;
const original=run('JSON.stringify([w.profile,w.opening,w.tx,w.products,w.plans,w.campaigns])');
check('existing screens, settings and monthly sections render',()=>{
  run('for(const id of Object.keys(names)){go(id);if(!$("#main").innerHTML.includes("<h1>"))throw Error(id)}');
  assert.match(main(),/App version 4\.0/);assert.match(main(),/Check for updates/);
  for(const id of ['summary','scenario','margin']){
    run(`rvOpen('${id}')`);assert.equal(run('reviewTab'),id);
    assert.doesNotMatch(main(),/NaN|undefined|Infinity/);
  }
});
check('demo targets stay out of stored data and real accounts',()=>{
  assert(run('rvRecord(w,month).example'));assert.equal(run('w.tools.reviews'),undefined);
  run('workspace("live")');assert(!run('rvRecord(w,month).example'));assert.equal(run('Object.keys(rvRecord(w,month).goals).length'),0);
  run('workspace("demo")');
});
check('margin effects reconcile, including new and disappearing costs',()=>{
  run('const bridge=rvBridge(w,month)');
  assert(Math.abs(run('bridge.parts.reduce((s,x)=>s+x.impact,0)-bridge.delta'))<1e-9);
  assert.equal(run('bridge.parts[0].name'),'Transportation');assert.equal(run('bridge.parts[0].impact.toFixed(2)'),'-3.82');
  assert.equal(run('bridge.parts[1].impact.toFixed(2)'),'-2.85');
  assert.equal(run('bridge.parts.find(x=>x.name==="Stock losses").before'),0);
  run("rvOpen('margin');rvInspect(0)");
  const html=q('#modalbody').innerHTML;assert.match(html,/Wholesale delivery/);assert.match(html,/700\.00/);assert.match(html,/258\.00/);
  assert.match(run("rvImpact(bridge.a,bridge.parts[0],258)"),/1,230.85 .*10.9%/);
  run("rvInspect(1)");assert.match(q('#modalbody').innerHTML,/average stock cost per unit/);
});
check('contribution and target units follow the LIFT fruit-bowl example',()=>{
  run('const fruit=rvUnitMath({price:75,variable:30,fixed:4500,target:27000},58)');
  assert.equal(run('fruit.even'),100);assert.equal(run('fruit.goal'),700);assert.equal(run('fruit.left'),642);
  assert.equal(run('rvUnitMath({price:0.3,variable:0.1,fixed:4.4,target:0},6).even'),22);
  assert.equal(run('rvUnitMath({price:3,variable:3,fixed:300,target:0},0)'),null);
});
check('unit alert is tied to one product and only a completed month',()=>{
  run('rvSaveUnit(eventFor({id:"rice",price:"96",variable:"70",fixed:"3000",target:"250"}))');
  assert.equal(run('rvRecord(w,month).unit.fixed'),3000);
  assert(run('liftFindings(w,month).some(a=>a.kind==="unit-plan")'));
  assert(!run('liftFindings(w,month,month+"-19").some(a=>a.kind==="unit-plan")'));
  run('rvSaveUnit(eventFor({id:"rice",price:"96",variable:"70",fixed:"140",target:"250"}))');
  assert(!run('liftFindings(w,month).some(a=>a.kind==="unit-plan")'));
});
check('optional independent goals handle zero, overspend, loss and excluded periods',()=>{
  run('rvSaveGoals(eventFor({revenue:"11000",cost:"0",net:"",cash:"500"}),month)');
  assert.equal(run('rvRecord(w,month).goals.cost'),0);assert.equal(run('rvRecord(w,month).goals.net'),undefined);
  assert.equal(run('rvCompare("cost",2,0).good'),false);assert.equal(run('rvCompare("cost",0,0).good'),true);
  assert.equal(run('rvCompare("net",-10,150).ratio'),0);assert.equal(run('rvCompare("cost",50,80).good'),true);
  assert.equal(run('rvRange(w,"2099-01").total'),null);assert.equal(run('rvRange(w,"2001-01").total'),null);
});
check('saved cash checks stay tied to their date and never change balances',()=>{
  run('rvSaveMemo(eventFor({reflection:"Delivery & <costs>",action:"Compare quotes",counted:"17207",asOf:monthEnd(month),due:today()}))');
  assert.equal(run('rvCashGap(w,month,rvRecord(w,month).memo)'),1);
  assert.match(main(),/Delivery &amp; &lt;costs&gt;/);
  assert.equal(run('rvOpenTasks(w).length'),1);run('rvToggle(month)');assert.equal(run('rvOpenTasks(w).length'),0);
  run('rvToggle(month)');assert.equal(run('rvOpenTasks(w).length'),1);
});
check('business and per-product scenarios start at recorded totals and preserve unrelated costs',()=>{
  run('const actual=rvRange(w,month).total;const unchanged=rvSimulate(actual,"rice",{});const alt=rvSimulate(actual,"rice",{sales:10,units:-10,cost:5});');
  assert.equal(run('unchanged.difference'),0);assert.equal(run('alt.qty'),72);assert.equal(run('alt.price'),105.6);
  assert.equal(run('alt.revenue'),11263.2);assert.equal(run('alt.rest'),2481.02);
  assert.equal(run('rvSimulate(actual,"",{sales:-100}).margin'),null);
  assert.equal(run('rvSimulate(actual,"",{other:-100}).net'),run('actual.gross'));
  assert.throws(()=>run('rvSimulate(actual,"",{cost:101})'));
});
check('comparable current periods exclude future entries and shorten to the shorter month',()=>{
  run(`const z=fresh();z.profile.start="2024-01-01";z.profile.mode="services";
  z.tx=[{id:"a",type:"sale",date:"2024-02-01",qty:1,unit:100},{id:"b",type:"expense",date:"2024-02-03",amount:50,category:"Rent"},
    {id:"c",type:"sale",date:"2024-03-01",qty:1,unit:100},{id:"d",type:"expense",date:"2024-03-04",amount:70,category:"Marketing"},
    {id:"e",type:"sale",date:"2024-03-30",qty:1,unit:1000}];`);
  assert.equal(run('rvBridge(z,"2024-03","2024-03-30").p.end'),'2024-03-29');
  assert.equal(run('rvBridge(z,"2024-03","2024-03-30").delta'),-20);
  assert.equal(run('rvRange(z,"2024-03","2024-03-15").total.revenue'),100);
  assert(run('rvBridge(z,"2024-03","2024-03-06").reason'));
  assert(run('rvBridge(fresh(),month).reason'));
});
check('worksheets can be partially saved, safely previewed and linked to a review',()=>{
  run('wsSave(eventFor({answer0:"<b>Quality</b>",answer2:"New location",action:"Visit two markets",include:"on"}),"swot")');
  assert.equal(run('rvRecord(w,month).memo.action'),'Visit two markets');
  assert.equal(run('rvRecord(w,month).memo.counted'),17207);
  assert.match(run('wsOutput("swot",w.tools.worksheets.swot.values)'),/&lt;b&gt;/);
  assert(run('wsValid(WS_SHEETS.funnel.fields,["Fair","100","10","","3","2"])'));
  assert(!run('wsValid(WS_SHEETS.funnel.fields,["Fair","10","12","","3","2"])'));
  assert.match(run('wsFunnel(["Fair","100","10","","3","2"])'),/3\.0%/);
  assert.match(run('wsMap(["Shop","Price","4","9"])'),/width:90%/);
  assert(!run('wsValid(WS_SHEETS.forces.fields,["0","2","3","4","5",""])'));
  for(const id of JSON.parse(run('JSON.stringify(Object.keys(WS_SHEETS))'))){
    run(`wsSave(eventFor({answer0:"${id==='forces'?'8':'sample'}",action:"test"}),"${id}")`);
    assert(run(`w.tools.worksheets.${id}`));
  }
});
check('review data round trips, incomplete or invalid sections cannot replace records',()=>{
  const other=stub(Object.fromEntries(storage));
  assert.equal(other.run('JSON.stringify(w)'),run('JSON.stringify(w)'));
  assert.equal(run('JSON.stringify([w.profile,w.opening,w.tx,w.products,w.plans,w.campaigns])'),original);
  assert.throws(()=>run('validate({...w,tools:{reviews:{"2000-13":{}}}})'));
  assert.throws(()=>run('validate({...w,tools:{reviews:{"2026-05":{goals:{cost:-10}}}}})'));
  assert.throws(()=>run('validate({...w,tools:{worksheets:{swot:[]}}})'));
  assert.throws(()=>run('validate({...w,tools:{reviews:{"2026-05":{unit:{id:"bad"}}}}})'));
});
check('all generated action handlers parse',()=>{
  const sources=[];
  for(const name of JSON.parse(run('JSON.stringify(Object.keys(names))'))){
    run(`go('${name}')`);sources.push(main());
  }
  for(const tab of ['margin','summary','scenario']){
    run(`rvOpen('${tab}')`);sources.push(main());
  }
  for(const src of sources)for(const match of src.matchAll(/ on\w+="([^"]*)"/g)){
    const dec=match[1].replaceAll('&quot;','"').replaceAll('&#39;',"'").replaceAll('&gt;','>').replaceAll('&lt;','<').replaceAll('&amp;','&');
    new vm.Script(`(function(event){${dec}})`);
  }
});
check('offline integrity manifest matches the served files',()=>{
  const hashes=JSON.parse(read('sw.js').split('const SHELL_HASHES = ')[1].split(';')[0]);
  assert.equal(Object.keys(hashes).length,14);
  for(const [file,hash] of Object.entries(hashes))assert.equal('sha256-'+createHash('sha256').update(read(file,null)).digest('base64'),hash,file);
});
check('every page and review tab has an on-demand tour in each language',()=>{
  const v=stub();
  const ids=JSON.parse(v.run('JSON.stringify(Object.keys(names))'));
  assert.equal(ids.length,15);
  for(const page of ids){
    v.run(`go("${page}")`);
    const bar=v.q('#topbar').innerHTML;
    assert.match(bar,/onclick="startWalk\(\)"/);assert.match(bar,/onclick="liftLanguageDialog\(\)"/);
    assert.match(bar,/v4\.0/);assert.equal(v.run('walkId()'),page);
    assert.equal(v.q('#quick-nav').innerHTML.match(/<button/g).length,5);
  }
  for(const id of ['margin','scenario'])assert.equal(v.run(`rvOpen("${id}"); walkId()`),id);
  assert.equal(v.run('Object.values(liftWalks).flat().length'),83);
  for(const id of [...ids,'margin','scenario']){
    assert(v.run(`liftWalks.${id}.length>=4 && liftWalks.${id}.every(step=>step.target&&liftWords.has(step.title)&&new Set(step.copy).size===4)`),id);
  }
  assert(v.run('liftGlossary.every(row=>row.every(txt=>liftWords.has(txt)))'));
});
check('switching language is reversible and does not touch the ledger, workspace keys, currency or scenario',()=>{
  const v=stub();
  const state=()=>v.run('JSON.stringify([w,mode,month,page,reviewTab])');
  v.run("rvOpen('scenario')");
  const before=state(),keys=new Map(v.storage);
  for(const k of ['sw','kri','tw','en']){
    v.run(`liftChooseLanguage("${k}")`);
    assert.equal(v.run('liftLang'),k);
    assert.equal(v.storage.get('lift-toolkit-language-v1'),k);
    assert.equal(state(),before);
    assert.equal(stub(Object.fromEntries(v.storage)).run('liftLang'),k);
    for(const [key,val] of v.storage)if(key!=='lift-toolkit-language-v1')assert.equal(keys.get(key),val);
    assert.match(v.run("liftText('Goal SLE 11,000.00')"),/SLE 11,000\.00/);
  }
  assert.equal(stub({'lift-toolkit-language-v1':'bad-choice'}).run('liftLang'),'en');
  assert.match(v.run('liftChooseLanguage("sw");glossaryRows("mtiririko")'),/Cash flow/);
  assert.match(v.run('statements()'),/option value="Annual"/);
  assert.equal(v.run("liftText('Record sale')"),'Andika mauzo');
});
check('a title can be translated repeatedly without changing typed fields or protected text',()=>{
  const v=stub();
  v.run(`document.createTreeWalker=()=>({nextNode(){return null}});
    const caption={nodeType:3,parentElement:{closest:()=>false},nodeValue:"  Revenue "};
    const untouched={nodeType:3,parentElement:{closest:()=>true},nodeValue:"Revenue"};
    const redraw=lang=>{liftLang=lang;liftTranslate(caption,true);liftTranslate(untouched,true);return caption.nodeValue}`);
  for(const [k,name] of Object.entries({sw:'Mauzo',tw:'Adetɔn',kri:'Sel mɔni',en:'Revenue'})){
    assert.equal(v.run(`redraw('${k}')`),'  '+name+' ');
    assert.equal(v.run('untouched.nodeValue'),'Revenue');
  }
});
check('spotlight steps navigate, finish and dismiss without posting transactions',()=>{
  for(const [width,height] of [[320,568],[390,844],[1360,850]]){
    const v=stub(),{run,q}=v;
    run(`window.innerHeight=${height}; window.scrollX=0;window.scrollY=25;
      window.scrollTo=({top})=>window.scrollY=top;
      window.addEventListener=window.removeEventListener=()=>{};
      document.documentElement={clientWidth:${width},scrollHeight:1800,classList:document.body.classList};
      document.activeElement=$('#walk-open');
      const el={getClientRects:()=>[1],getBoundingClientRect:()=>({top:110-window.scrollY,bottom:160-window.scrollY,left:25,right:255,width:230,height:50})};
      $('#main').querySelector=()=>el;
      Object.assign($('.walk-card'),{offsetHeight:270,offsetWidth:Math.min(392,${width}-24)});
      for(const s of ['.walk-card','.walk-track i','#walk-ring'])$(s).style={};
      const startState=JSON.stringify(w);`);
    run('startWalk()');
    assert.equal(q('#walk-count').textContent,'1 / 6');
    run('walkMove(1); walkMove(-1)');assert.equal(q('#walk-back').disabled,true);
    run('walkMove(1); endWalk()');assert.equal(run('window.scrollY'),25);
    run('startWalk();for(let i=0;i<6;i++)walkMove(1)');
    assert.equal(run('walkSession'),null);assert(!q('#walk').open);
    assert(run('startState===JSON.stringify(w)'));
  }
});
console.log(count,'review checks passed.');

