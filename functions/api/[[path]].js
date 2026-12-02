// Cloudflare Pages Function: /api/* — storage is a D1 database bound as CAMP_DB, teacher key is the ADMIN_KEY secret.
/* Shared API logic. Runs inside the Cloudflare Pages Function (D1 store) and inside the page's demo mode (localStorage store). */
const ISSUE_IDS=["imm","abo","gun","hea","cli","pol","tax","edu"];
const PALETTE=["#f08a1c","#f7d117","#8fd14f","#0f5b34","#12a3a3","#6fd3f7","#2340c8","#a23bd1","#f77fb3","#9b1b30","#8a5a2b","#2f3542"];
const SYMBOLS=["🦅","🌲","⚓","🌾","🤝","🔥","⭐","🛠️","🌊","🏔️","🚀","🦫","🐻","🌵","🍎","⚡","🦉","🐺","🌽","🏭","🎸","🦬","🍊","🐢"];
const isClaimed=x=>!!(x.name||(x.stances&&Object.keys(x.stances).length)||(x.emoji&&x.emoji!=="★"));
const PIECE_TYPES={button:{cost:1,label:"Campaign button",reach:2},shirt:{cost:2,label:"T-shirt",reach:3},ad:{cost:3,label:"Commercial",reach:5}};
const STATE_ABS=["AL","AK","AZ","AR","CA","CO","CT","DE","DC","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY"];
const PHASES=["platform","campaign","election","done"];
const CODE_WORDS=["ELM","OAK","PINE","MAPLE","EAGLE","BELL","FLAG","STAR","RIVER","CEDAR","ORCA","LYNX","HAWK","BISON","FALCON","SUMMIT","HARBOR","PRAIRIE","CANYON","ASPEN"];
const rid=n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return Array.from(a,b=>"abcdefghjkmnpqrstuvwxyz23456789"[b%31]).join("")};
function makeCode(){const a=new Uint8Array(3);crypto.getRandomValues(a);return CODE_WORDS[a[0]%CODE_WORDS.length]+"-"+(1000+((a[1]<<8|a[2])%9000))}
const clampStr=(s,n)=>String(s==null?"":s).replace(/[\u0000-\u001f<>]/g,"").trim().slice(0,n);
function makeApi(store,adminKey){
 const J=(status,json)=>({status,json});
 const getCfg=async()=>(await store.get("cfg"))||{phase:"platform",event:null,revealed:0,results:null};
 async function pieces(){const rows=await store.list("piece:");return rows.map(r=>r.v)}
 async function partiesList(){return (await store.list("party:")).map(r=>r.v).sort((a,b)=>a.n-b.n)}
 async function partyByCode(code){code=clampStr(code,24).toUpperCase();const c=await store.get("code:"+code);if(!c)return null;const p=await store.get("party:"+c.pid);return p?{c,p,code}:null}
 async function newParty(label){
  const idx=((await store.get("counter"))||0)+1;await store.put("counter",idx);
  const used=(await partiesList()).map(x=>x.color);
  const p={id:"p"+idx,n:idx,label:label||("Group "+idx),name:"",color:PALETTE.find(x=>!used.includes(x))||PALETTE[(idx-1)%PALETTE.length],emoji:"★",slogan:"",stances:{},focus:[],funds:6,created:Date.now()};
  await store.put("party:"+p.id,p);return p}
 async function newCode(pid,label,fixed){let code=fixed;if(!code||(await store.get("code:"+code))){for(let i=0;i<20;i++){code=makeCode();if(!(await store.get("code:"+code)))break}}
  await store.put("code:"+code,{pid,label});return code}
 const voteCfg=cfg=>{const v=(cfg&&cfg.voting)||{};const w=+v.w;return {on:!!v.on,w:[1,1.5,2].includes(w)?w:1,blocked:Array.isArray(v.blocked)?v.blocked:[],norm:v.norm!==false}};
 const voterStats=pcs=>{const m={};let S=0,N=0;pcs.forEach(x=>Object.entries(x.votes||{}).forEach(([vp,s])=>{const o=m[vp]||(m[vp]={s:0,n:0});o.s+=s;o.n++;S+=s;N++}));return {m,center:N>=6?S/N:3}};
 const adjVote=(s,vp,vs,norm)=>{if(!norm)return s;const st=vs.m[vp];if(!st||st.n<2)return s;const f=Math.min(1,(st.n-1)/3),mean=st.s/st.n;return Math.max(1,Math.min(5,s-(mean-vs.center)*f))};
 const effScore=(pc,v,vs)=>{const ent=Object.entries(pc.votes||{}).map(([vp,s])=>adjVote(s,vp,vs,v.norm)),t=pc.score;if(!v.on)return t==null?null:t;let sum=ent.reduce((a,b)=>a+b,0),den=ent.length;if(t!=null){sum+=v.w*t;den+=v.w}return den?Math.round(sum/den*100)/100:null};
 const pub=(p,pcs,cfg)=>{const v=voteCfg(cfg),vst=voterStats(pcs),mine=pcs.filter(x=>x.pid===p.id);return {id:p.id,label:p.label,name:p.name,color:p.color,emoji:p.emoji,slogan:p.slogan,stances:p.stances,focus:p.focus,funds:p.funds,spent:mine.reduce((s,x)=>s+x.cost,0),pieces:mine.map(x=>{const vs=Object.values(x.votes||{});return {id:x.id,type:x.type,issue:x.issue,text:x.text,score:effScore(x,v,vst),tscore:x.score==null?null:x.score,nv:vs.length,avg:vs.length?Math.round(vs.reduce((a,b)=>a+b,0)/vs.length*100)/100:null,hasImg:!!x.hasImg,cost:x.cost,states:Array.isArray(x.states)?x.states:[]}})}};
 async function snapshot(){const [cfg,ps,pcs,pump]=await Promise.all([getCfg(),partiesList(),pieces(),store.get("pump")]);return {cfg,parties:ps.map(p=>pub(p,pcs,cfg)),pump:pump||null,ts:Date.now()}}
 function cleanParty(inp,cfg,old){
  const p={...old};
  if("name" in inp)p.name=clampStr(inp.name,28);
  if("slogan" in inp)p.slogan=clampStr(inp.slogan,70);
  if("emoji" in inp)p.emoji=clampStr(inp.emoji,4)||"★";
  if("color" in inp&&/^#[0-9a-f]{6}$/i.test(inp.color))p.color=inp.color;
  if(cfg.phase==="platform"||cfg.phase==="campaign"){
   if(inp.stances&&typeof inp.stances==="object"){const s={};ISSUE_IDS.forEach(i=>{const v=parseInt(inp.stances[i],10);if(v>=1&&v<=5)s[i]=v});p.stances=s}
   if(Array.isArray(inp.focus)){p.focus=[...new Set(inp.focus.filter(i=>ISSUE_IDS.includes(i)))].slice(0,3)}
  }
  return p}
 async function admin(b){
  if(!adminKey||b.key!==adminKey)return J(401,{error:"Wrong teacher key."});
  const a=b.action,cfg=await getCfg();
  if(a==="check")return J(200,{ok:true});
  if(a==="gen_codes"){const fx=Array.isArray(b.fixed)?b.fixed.map(x=>clampStr(x,24).toUpperCase()):null;const lb=Array.isArray(b.labels)?b.labels.map(x=>clampStr(x,30)).filter(Boolean).slice(0,40):null;const n=fx?fx.length:(lb&&lb.length)?lb.length:Math.max(1,Math.min(12,parseInt(b.n,10)||1));const out=[];for(let i=0;i<n;i++){const p=await newParty(lb&&lb[i]);const code=await newCode(p.id,p.label,fx&&fx[i]);out.push({code,pid:p.id,label:p.label})}return J(200,{codes:out})}
  if(a==="codes"){const rows=await store.list("code:");const ps=await partiesList();const have=new Set(rows.map(r=>r.v.pid));const out=rows.map(r=>{const p=ps.find(x=>x.id===r.v.pid)||{};return {code:r.k.slice(5),pid:r.v.pid,label:r.v.label,name:p.name||"",color:p.color||"",emoji:p.emoji||"",funds:p.funds,stances:Object.keys(p.stances||{}).length}});ps.filter(p=>!have.has(p.id)).forEach(p=>out.push({code:"",pid:p.id,label:p.label,name:p.name||"",color:p.color||"",emoji:p.emoji||"",funds:p.funds,stances:Object.keys(p.stances||{}).length,orphan:true}));return J(200,{codes:out.sort((x,y)=>x.pid.localeCompare(y.pid,undefined,{numeric:true}))})}
  if(a==="phase"){if(!PHASES.includes(b.phase))return J(400,{error:"bad phase"});cfg.phase=b.phase;if(b.phase==="platform"||b.phase==="campaign"){cfg.results=null;cfg.revealed=0}await store.put("cfg",cfg);return J(200,{cfg})}
  if(a==="event"){cfg.event=b.event||null;await store.put("cfg",cfg);return J(200,{cfg})}
  if(a==="label"){const p=await store.get("party:"+b.pid);if(!p)return J(404,{error:"no party"});p.label=clampStr(b.label,30);await store.put("party:"+p.id,p);const rows=await store.list("code:");for(const r of rows)if(r.v.pid===p.id){r.v.label=p.label;await store.put(r.k,r.v)}return J(200,{ok:true})}
  if(a==="funds"){const amt=Math.max(0,Math.min(99,parseInt(b.amount,10)||0));const ps=await partiesList();for(const p of ps){if(b.pid==="all"||b.pid===p.id){p.funds=b.add?p.funds+amt:amt;await store.put("party:"+p.id,p)}}return J(200,{ok:true})}
  if(a==="score"){const pc=await store.get("piece:"+b.id);if(!pc)return J(404,{error:"no piece"});const s=b.score===null?null:Math.max(0,Math.min(5,parseInt(b.score,10)||0));pc.score=s;await store.put("piece:"+pc.id,pc);return J(200,{ok:true})}
  if(a==="results"){if(!Array.isArray(b.results))return J(400,{error:"no results"});cfg.results=b.results.slice(0,260);cfg.revealed=0;cfg.phase="election";cfg.show=null;{const ch={};if(b.chances&&typeof b.chances==="object")for(const k of Object.keys(b.chances).slice(0,20)){const v=+b.chances[k];if(isFinite(v))ch[String(k).slice(0,12)]=Math.max(0,Math.min(1,v))}cfg.chances=ch}await store.put("cfg",cfg);return J(200,{cfg})}
  if(a==="pump"){const rp=b.rep&&typeof b.rep==="object"?{i:Math.max(0,parseInt(b.rep.i,10)||0),n:Math.max(1,parseInt(b.rep.n,10)||1),paused:!!b.rep.paused,loop:!!b.rep.loop}:null;await store.put("pump",{busy:!!b.busy,n:Math.max(0,parseInt(b.n,10)||0),hold:b.hold==="first"||b.hold==="again"?b.hold:null,rep:rp,ts:Date.now()});return J(200,{ok:true})}
  if(a==="show"){if(!["intro","winner","continue","report","rpause","rloop","rnext","rprev","rclose"].includes(b.kind))return J(400,{error:"bad kind"});cfg.show={kind:b.kind,ts:Date.now()};await store.put("cfg",cfg);return J(200,{cfg})}
  if(a==="reveal"){const len=(cfg.results||[]).length;cfg.revealed=Math.max(0,Math.min(len,parseInt(b.n,10)||0));cfg.phase=(len&&cfg.revealed>=len)?"done":"election";await store.put("cfg",cfg);return J(200,{cfg})}
  if(a==="delete_party"){const p=await store.get("party:"+b.pid);if(!p)return J(404,{error:"no party"});for(const r of await store.list("code:"))if(r.v.pid===p.id)await store.del(r.k);for(const x of await pieces())if(x.pid===p.id){await store.del("piece:"+x.id);await store.del("img:"+x.id)}await store.del("party:"+p.id);return J(200,{ok:true})}
  if(a==="seed"){ // practice parties so the board has something on it
   const demo=[["Prairie Compact","🌾",{imm:3,abo:3,gun:4,hea:3,cli:4,pol:4,tax:4,edu:4},["gun","tax","cli"]],
    ["Harbor Alliance","⚓",{imm:2,abo:1,gun:2,hea:2,cli:1,pol:2,tax:2,edu:2},["hea","cli","abo"]],
    ["Liberty First","🦅",{imm:5,abo:5,gun:5,hea:4,cli:5,pol:5,tax:5,edu:5},["imm","tax","gun"]],
    ["Common Ground","🤝",{imm:3,abo:3,gun:3,hea:3,cli:3,pol:3,tax:3,edu:3},["hea","tax","edu"]],
    ["Green Frontier","🌲",{imm:2,abo:2,gun:3,hea:2,cli:1,pol:3,tax:2,edu:2},["cli","hea","edu"]],
    ["Mountain Pioneers","🏔️",{imm:4,abo:4,gun:5,hea:4,cli:4,pol:4,tax:5,edu:3},["gun","tax","pol"]],
    ["Workers United","🛠️",{imm:3,abo:2,gun:3,hea:1,cli:2,pol:2,tax:1,edu:2},["hea","tax","edu"]],
    ["Heartland Alliance","🌽",{imm:4,abo:4,gun:4,hea:3,cli:3,pol:4,tax:3,edu:4},["abo","edu","imm"]],
    ["Rising Tide","🌊",{imm:1,abo:1,gun:1,hea:1,cli:1,pol:1,tax:2,edu:1},["cli","abo","hea"]],
    ["Frontier Futures","🚀",{imm:2,abo:3,gun:3,hea:3,cli:2,pol:3,tax:4,edu:1},["edu","tax","cli"]]];
   const n=Math.max(1,Math.min(10,parseInt(b.n,10)||5));
   const have=(await store.list("code:PRACTICE-")).length;
   for(let k=0;k<n;k++){const d=demo[(have+k)%demo.length],num=have+k+1;const p=await newParty("Practice "+num);const used=(await partiesList()).filter(x=>x.id!==p.id);p.name=d[0];p.emoji=used.some(x=>x.emoji===d[1])?SYMBOLS.find(s=>!used.some(x=>x.emoji===s)):d[1];p.stances=d[2];p.focus=d[3];p.funds=6;await store.put("party:"+p.id,p);await newCode(p.id,p.label,"PRACTICE-"+num)}
   return J(200,{ok:true})}
  if(a==="seed_ads"){ // made-up ads on the practice parties, so scoring and odds can be tested
   const per=Math.max(1,Math.min(4,parseInt(b.per,10)||2)),scored=!!b.scored;
   const LINES={imm:"Our borders and our welcome both matter. Here is a plan that does both.",abo:"This is a personal decision, and we trust people to make it with their families.",gun:"Safe streets and respected rights belong together. Our plan protects both.",hea:"Nobody should choose between a doctor visit and groceries. We are fixing that.",cli:"The weather is changing, and so is the economy. We are building what comes next.",pol:"Trust in government has to be earned back, and we are ready to earn it.",tax:"Your paycheck should work for you first. Here is what we would change.",edu:"Every kid in every town deserves a great school. Here is how we get there."};
   const kinds=["ad","button","shirt"],ps=await partiesList(),pcs=await pieces();let made=0;
   for(const r of await store.list("code:PRACTICE-")){const p=ps.find(x=>x.id===r.v.pid);if(!p)continue;
    const mine=pcs.filter(x=>x.pid===p.id);let spent=mine.reduce((s,x)=>s+x.cost,0),have=mine.length;
    const iss=(p.focus&&p.focus.length?p.focus:ISSUE_IDS).slice();
    for(let k=0;k<per;k++){const type=kinds[(made+k)%3],t=PIECE_TYPES[type];if(have>=12||spent+t.cost>p.funds)break;
     const issue=iss[k%iss.length],id="pc"+rid(7);const pool=["CA","TX","FL","NY","PA","IL","OH","GA","NC","MI","AZ","WI"].sort(()=>Math.random()-.5);const pc={id,pid:p.id,type,issue,text:LINES[issue],states:pool.slice(0,t.reach),score:scored?1+Math.floor(Math.random()*5):null,cost:t.cost,hasImg:false,test:true,created:Date.now()};
     await store.put("piece:"+id,pc);spent+=t.cost;have++;made++}}
   return J(200,{ok:true,made})}
  if(a==="clear_test_ads"){let n=0;for(const x of await pieces())if(x.test){await store.del("piece:"+x.id);n++}return J(200,{ok:true,removed:n})}
  if(a==="voting"){const v=cfg.voting||{on:false,w:1,blocked:[]};if(b.on!==undefined)v.on=!!b.on;if(b.w!==undefined){const w=+b.w;v.w=[1,1.5,2].includes(w)?w:1}if(b.toggle){const i=(v.blocked=v.blocked||[]).indexOf(b.toggle);if(i>=0)v.blocked.splice(i,1);else v.blocked.push(b.toggle)}if(b.allow==="all")v.blocked=[];if(b.norm!==undefined)v.norm=!!b.norm;cfg.voting=v;await store.put("cfg",cfg);return J(200,{cfg})}
  if(a==="votes"){const out=[];for(const x of await pieces())out.push({id:x.id,pid:x.pid,votes:x.votes||{},rub:x.rub||{}});return J(200,{pieces:out})}
  if(a==="clear_votes"){let n=0;for(const x of await pieces()){if(x.votes&&b.pid in x.votes){delete x.votes[b.pid];if(x.rub)delete x.rub[b.pid];await store.put("piece:"+x.id,x);n++}}return J(200,{ok:true,removed:n})}
  if(a==="reset"){
   if(b.scope==="election"){cfg.results=null;cfg.revealed=0;cfg.phase="campaign";await store.put("cfg",cfg)}
   else if(b.scope==="all"){for(const pre of ["party:","code:","piece:","img:"])for(const r of await store.list(pre))await store.del(r.k);await store.del("cfg");await store.del("counter")}
   return J(200,{ok:true})}
  return J(400,{error:"unknown action"})}
 async function handle(method,path,body){
  body=body||{};
  if(path==="/ping")return J(200,{ok:true,mode:store.mode||"live"});
  if(path==="/state"&&method==="GET")return J(200,await snapshot());
  if(path.startsWith("/img/")&&method==="GET"){const d=await store.get("img:"+path.slice(5));return d?J(200,{img:d}):J(404,{error:"none"})}
  if(path==="/login"&&method==="POST"){const r=await partyByCode(body.code);if(!r)return J(404,{error:"That code isn't right. Check it and try again."});const pcs=await pieces();return J(200,{code:r.code,party:pub(r.p,pcs,await getCfg())})}
  const cfg=await getCfg();
  if(path==="/party"&&method==="POST"){const r=await partyByCode(body.code);if(!r)return J(404,{error:"Bad code."});if(cfg.phase==="election"||cfg.phase==="done")return J(403,{error:"The election has started. Everything is locked."});const p=cleanParty(body.party||{},cfg,r.p);const others=(await partiesList()).filter(x=>x.id!==p.id&&isClaimed(x));if(others.some(x=>x.color===p.color))return J(409,{error:"Another party already has that color.",taken:"color"});if(p.emoji!=="★"&&others.some(x=>x.emoji===p.emoji))return J(409,{error:"Another party already has that symbol.",taken:"emoji"});await store.put("party:"+p.id,p);return J(200,{ok:true})}
  if(path==="/piece"&&method==="POST"){const r=await partyByCode(body.code);if(!r)return J(404,{error:"Bad code."});if(cfg.phase!=="campaign")return J(403,{error:"Campaign pieces open during the Campaign phase."});
   const t=PIECE_TYPES[(body.piece||{}).type];if(!t)return J(400,{error:"Pick a piece type."});const inp=body.piece;if(!ISSUE_IDS.includes(inp.issue))return J(400,{error:"Pick an issue to target."});
   const text=clampStr(inp.text,280);if(text.length<8)return J(400,{error:"Write your message (at least a sentence)."});
   const sts=[...new Set((Array.isArray(inp.states)?inp.states:[]).map(x=>String(x).toUpperCase()).filter(x=>STATE_ABS.includes(x)))].slice(0,t.reach);if(!sts.length)return J(400,{error:"Pick at least one state to target."});
   const pcs=(await pieces()).filter(x=>x.pid===r.p.id);const spent=pcs.reduce((s,x)=>s+x.cost,0);if(spent+t.cost>r.p.funds)return J(403,{error:"Not enough campaign funds."});
   if(pcs.length>=12)return J(403,{error:"That's the limit of 12 pieces."});
   let img=null;if(typeof inp.img==="string"&&inp.img.startsWith("data:image/")){if(inp.img.length>220000)return J(413,{error:"Image too large."});img=inp.img}
   const id="pc"+rid(7);const pc={id,pid:r.p.id,type:inp.type,issue:inp.issue,text,states:sts,score:null,cost:t.cost,hasImg:!!img,created:Date.now()};
   await store.put("piece:"+id,pc);if(img)await store.put("img:"+id,img);return J(200,{piece:pc})}
  if(path==="/myvotes"&&method==="POST"){const r=await partyByCode(body.code);if(!r)return J(404,{error:"Bad code."});const out={},rub={};for(const x of await pieces())if(x.votes&&x.votes[r.p.id]){out[x.id]=x.votes[r.p.id];if(x.rub&&x.rub[r.p.id])rub[x.id]=x.rub[r.p.id]}return J(200,{votes:out,rub})}
  if(path==="/vote"&&method==="POST"){const r=await partyByCode(body.code);if(!r)return J(404,{error:"Bad code."});const v=voteCfg(cfg);if(!v.on)return J(403,{error:"Voting isn't open right now."});if(cfg.phase!=="campaign")return J(403,{error:"Voting is open during the Campaign phase."});if(v.blocked.includes(r.p.id))return J(403,{error:"Your teacher hasn't opened voting for your team."});
   const pc=await store.get("piece:"+clampStr(body.id,20));if(!pc)return J(404,{error:"That piece is gone."});if(pc.pid===r.p.id)return J(403,{error:"You can't vote on your own campaign."});
   const rb=Array.isArray(body.r)?body.r.map(n=>parseInt(n,10)):null;if(!rb||rb.length<2||rb.length>3||rb.some(n=>!(n>=1&&n<=5)))return J(400,{error:"Rate both: 1 to 5."});
   pc.votes=pc.votes||{};pc.rub=pc.rub||{};pc.rub[r.p.id]=rb;pc.votes[r.p.id]=Math.round(rb.reduce((a,b)=>a+b,0)/rb.length*100)/100;await store.put("piece:"+pc.id,pc);return J(200,{ok:true,vote:pc.votes[r.p.id]})}
  if(path==="/piece/delete"&&method==="POST"){const r=await partyByCode(body.code);if(!r)return J(404,{error:"Bad code."});if(cfg.phase!=="campaign")return J(403,{error:"Locked."});const pc=await store.get("piece:"+body.id);if(!pc||pc.pid!==r.p.id)return J(404,{error:"Not found."});await store.del("piece:"+pc.id);await store.del("img:"+pc.id);return J(200,{ok:true})}
  if(path==="/admin"&&method==="POST")return admin(body);
  return J(404,{error:"not found"})}
 return {handle}}

const SCHEMA="CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL)";
function d1store(db){
 return {mode:"live",
  async get(k){const r=await db.prepare("SELECT v FROM kv WHERE k=?").bind(k).first();return r?JSON.parse(r.v):null},
  async put(k,v){await db.prepare("INSERT INTO kv (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(k,JSON.stringify(v)).run()},
  async del(k){await db.prepare("DELETE FROM kv WHERE k=?").bind(k).run()},
  async list(p){const r=await db.prepare("SELECT k,v FROM kv WHERE k LIKE ? ESCAPE '\\'").bind(p.replace(/[%_\\]/g,"\\$&")+"%").all();return (r.results||[]).map(x=>({k:x.k,v:JSON.parse(x.v)}))}}}
let ready=false;
export async function onRequest(ctx){
 const {request,env}=ctx;const url=new URL(request.url);
 const path=url.pathname.replace(/^\/api/,"")||"/";
 const H={"content-type":"application/json","cache-control":"no-store"};
 if(!env.CAMP_DB)return new Response(JSON.stringify({error:"setup",detail:"No D1 database is bound as CAMP_DB yet."}),{status:503,headers:H});
 if(!ready){await env.CAMP_DB.exec(SCHEMA);ready=true}
 let body={};if(request.method==="POST"){try{body=await request.json()}catch(e){return new Response(JSON.stringify({error:"bad json"}),{status:400,headers:H})}}
 const api=makeApi(d1store(env.CAMP_DB),env.ADMIN_KEY);
 const r=await api.handle(request.method,path,body);
 return new Response(JSON.stringify(r.json),{status:r.status,headers:H})}
