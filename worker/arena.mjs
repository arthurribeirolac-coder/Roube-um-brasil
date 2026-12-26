import {identity} from './access.mjs'
const rates=[5,10,250,2500,7000,7500,14,15000,30,4500,5000,16,22,35,300,500,750,3000,4000,5000,12000,14000,100000,90000,25,450,700,3500,150000,35000,600,16000,45000,900,55000,250000,70000,20000]
export function rules(){
const X=i=>[0,0,-16,-16,16,16][i],S=i=>i%2?-1:1,px=j=>j>=12?2.12*((j-12)%5-2):j>=8?[-1.4,1.4,-4.2,4.2][j-8]:2.8*(j%4)-4.2,pz=j=>j>=12?(j<17?7.36:9.69):j>=8?9.35:7.22+2.8*Math.floor(j/4),dist=Math.hypot;
function base(x,z){return (x<-8?2:x>8?4:0)+(z<0?1:0)}
const stairSide=i=>X(i)>0?-1:1
function stairs(x,z,players){
 const i=base(x,z)
 return Math.abs(z)<=13.6&&Math.abs(x-X(i)-7*stairSide(i))<=1&&players[i]?.items?.length>8
}
const floorOf=j=>j>=12?2:j>=8?1:0
function height(x,z,upper,players){
 const i=base(x,z)
 if(upper&&players[i]?.items?.length>12&&Math.abs(z)>=11.65)
  return 3.96*(1+Math.min(1,Math.max(0,(3.55-(x-X(i))*stairSide(i))/7.1)))
 if(upper===2)return 7.92
 if(stairs(x,z,players))return 3.96*Math.min(1,Math.max(0,(Math.abs(z)-6)/5))
 return upper?3.96:0
}
function legal(x,z,p,players,now){
 const v=Math.abs(z),i=base(x,z),u=Math.abs(x-X(i)),old=Math.abs(p.x-X(i))
 if(z>12.92&&!p.upper&&z<=16.42&&Math.abs(x+8)<=(z<14.7?1.39:1.94)&&Math.abs(p.x+8)<=2&&(z>13.75||!stairs(x,12,players)))return true
 if(Math.abs(x)>23.1||v>12.92||Math.abs(x)>22.2&&v<2)return false
 if(v<=5.93)return !p.upper
 if(p.upper&&players[i]?.items?.length>12){
  const along=(x-X(i))*stairSide(i)
  if((v>=11.65)!==(Math.abs(p.z)>=11.65)&&(p.upper===2?along> -3.55:along<3.55))return false
  if(p.upper===2&&u>5.38)return false
 }
 if(u>5.38){
  if(Math.abs(x)>16)return false
  if(v>5.93&&Math.abs(x-p.x)>0&&base(p.x,z)!==i&&
   (stairs(p.x,z,players)||stairs(x,z,players)))return false
  if(u>=6.6)return true
  if(i!==p.id&&players[i]?.lock>now&&(old<6)!==(u<6))return false
  if(old>5.38&&((old>=6&&u>old)||(old<6&&u<old)))return true
  if((x-X(i))*stairSide(i)<0||v<11.45||!(players[i]?.items?.length>8)||(!p.upper&&old<6))return false
  return true
 }
 if(p.upper)return v>=7.1
 if(v<7.07&&u>1.38)return false
 if(i!==p.id&&players[i]?.lock>now&&v<7.07){
  const prev=Math.abs(p.z)
  if(prev>=6.5?v<prev:v>prev)return false
 }
 return true
}
function move(p,x,z,players,now){
 const n=Math.ceil(dist(x-p.x,z-p.z)*10),a=(x-p.x)/n,b=(z-p.z)/n
 for(let j=0;j<n;j++){
  if(legal(p.x+a,p.z,p,players,now)){
   const old=Math.abs(Math.abs(p.x)-8),next=Math.abs(Math.abs(p.x+a)-8)
   if(Math.abs(p.z)>=11.45&&((old<=2)!==(next<=2)))p.upper=next>2&&players[base(p.x+a,p.z)]?.items?.length>8
   p.x+=a
   const i=base(p.x,p.z)
   if(p.upper&&Math.abs(p.z)>=11.65&&players[i]?.items?.length>12)
    p.upper=(p.x-X(i))*stairSide(i)<=-3.55?2:true
  }
  if(legal(p.x,p.z+b,p,players,now))p.z+=b
 }
}
const pools=[[0,1,11,13,24,0,8,12,6],[2,14,15,16,25,26,30],[3,9,10,17,18,19,27],[4,20,21,31,37],[7,22,29,32,36],[35]]
const odds=[1.41,4.5,50,120.33,900,10000]
function laneType(id,special={}){
 if(special[id]!=null)return special[id]
 // Permute each block and carry fractional counts into the next block.
 const start=Math.floor(id/10000)*10000
 let slot=((id-start)*3819+1200)%10000
 for(let rank=5;rank>=0;rank--){
  const first=Math.floor(start/odds[rank])
  const count=Math.floor((start+10000)/odds[rank])-first
  if(slot<count){
   const pool=pools[rank],n=pool.length
   return pool[((first+slot)%n+n)%n]
  }
  slot-=count
 }
 return null
}
function laneX(id,now,g){
 const pos=-23+(now-id*2500)*.00155
 if(!g||id*2500>=g.start)return pos
 const duration=g.finale-g.start-5000
 return pos+Math.max(0,Math.min(duration,now-g.start-5000))*Math.max(0,23/duration-.00155)
}
function lane(now,special={},g,triple){
 const rows=[]
 for(let k=0;k<12;k++){
  const ticket=Math.floor(now/2500)-k,pos=laneX(ticket,now,g)
  if(pos>=23)continue
  for(let j=0;j<=(triple?.end>now&&now>=triple.start?2:0);j++){
   if(j&&Math.abs(pos)>20.45)continue
   const id=ticket+j*1e10,type=special[id]??laneType(ticket+[0,1739,4631][j])
   if(type!=null)rows.push({id,type,pos,z:[0,-3.12,3.12][j]})
  }
 }
 return rows
}
function saleValue(cost){return Math.floor(cost/2)}
function onLock(u,v){return Math.abs(u)<=.88&&Math.abs(v-9.9)<=.88}
return {X,S,px,pz,dist,base,floorOf,stairSide,stairs,height,move,lane,laneX,laneType,onLock,saleValue}}
const {X,S,px,pz,dist,base,floorOf,stairSide,stairs,height,move,lane,laneX,laneType,onLock}=rules()
const grades=['comum','comum','raro','lendário','god','god','comum','supreme','comum','lendário','lendário','comum','comum','comum','raro','raro','raro','lendário','lendário','lendário','god','god','supreme','og','comum','raro','raro','lendário','og','supreme','raro','god','supreme','raro','supreme','og','supreme','god'],bonus={comum:40,raro:100,'lendário':150,god:200,supreme:250,og:300};
const priceFactor={comum:2,raro:2,'lendário':2,god:3,supreme:3,og:6}
const prices=rates.map((rate,i)=>rate*priceFactor[grades[i]])
function boosted(base,grade,mask=0){if(mask&1024)return 4*boosted(base,grade,mask&1023);if(mask&512)return 6*boosted(base,grade,mask&511);if(mask&256)return 3*boosted(base,grade,mask&255);if(mask&128)return 4*boosted(base,grade,mask&127);return Math.round(base*([1,1.5,2,5,10,15][mask>>4]||1))+Math.round(base*bonus[grade]*((mask&1)+((mask>>1)&1)+((mask>>2)&1)+((mask>>3)&1))/100)}
function rainPart(i){let a=Math.imul(i^(i>>>16),0x45d9f3b);a=Math.imul(a^(a>>>16),0x45d9f3b);return ((a^(a>>>16))>>>0)/4294967296}
function dropAt(j,cycle,f){
let seed=j+cycle*997;
return [rainPart(seed+321)*46-23+Math.sin(f*5+j)*.43,rainPart(seed+649)*26-13+.36*Math.cos(f*4+j)]}
const headPhase=Math.sqrt(1-2.7/14)
function rainTrack(k,i,elapsed,start){
let j=i+(k==='pix'?730:k==='taco'?440:0)+997*(start%100003),speed=(.26+.19*rainPart(j+71))*.001,phase=rainPart(j)+elapsed*speed;
return {j,speed,phase}}
export const xmasPrize=n=>n<300?0:n<550?1:n<700?2:n<740?3:n<742?4:5
function fusion(items,baseRate,income){
 const base=items.reduce((s,v)=>s+baseRate(v.type),0)
 const total=items.reduce((s,v)=>s+income(v),0)
 const type=base>=20000?34:base>=7000?31:base>=2500?4:base>=800?3:base>=240?26:base>=70?2:13
 const events=items.reduce((m,v)=>m|(v.mask&1935),0)
 for(let rank=Math.max(...items.map(v=>(v.mask>>4)&7));rank<=5;rank++){
  const item={type,mask:events|(rank<<4)}
  if(income(item)>total)return item
 }
 return null
}
export function payout(it){return boosted(rates[it.type],grades[it.type],it.mask)}
function incomeRate(q){return q.items.reduce((sum,it)=>sum+(it?.arrived&&it.held==null?payout(it):0),0)
}
function protect(p,now){
 const rate=incomeRate(p)
 const seconds=rate>=200000?100:rate>=100000?50:15
 p.lock=now+seconds*1000
 p.cool=p.lock
 return seconds
}
function expand(q){
 const rate=incomeRate(q)
 const slots=rate>=1000000?22:rate>=500000?17:rate>=150000?12:rate>=100000?10:8
 if(slots<=q.items.length)return
 while(q.items.length<slots){q.items.push(null);q.cash.push(0)}
 q.levelNotice=slots
}
function settle(q,j,it,t){
if(it.held!=null||it.at>t)return;
const ticks=Math.floor((t-it.at)/1000);
q.cash[j]+=ticks*payout(it);it.at+=ticks*1000;it.arrived=true;q.seen[it.type]=true}
function collisions(state,now){
let tags=state.tags??={},P=state.players;
for(let id in tags)if(now-(id%1e10)*2500>31000||state.taken[id])delete tags[id]
let impacts=[];
for(let k of ['chinelo','taco','pix']){
let e=state.events[k];if(!e)continue;
let from=Math.max(e.checked??e.start,now-30000),to=Math.min(now,e.end);
if(to<=from)continue;
for(let i=1;i<=215;i++){
let {j,speed,phase}=rainTrack(k,i,from-e.start,e.start);
for(let cycle=Math.floor(phase-headPhase)+1;;cycle++){
let t=e.start+(cycle+headPhase-rainPart(j))/speed;
if(t>to)break;
if(t<=from||t>=e.end)continue;
let [x,z]=dropAt(j,cycle,headPhase);
impacts.push({x,z,t,bit:k==='pix'?4:k==='chinelo'?1:2})}}
e.checked=to}
for(const bit of [8,128,256,512,1024]){
const storm=state.events[bit===1024?"baile":bit===512?"natal":bit===256?"carnaval":bit===8?"tempestade":"invertido"];
if(storm){
const until=Math.min(now,storm.end-1);
let t=storm.next??storm.start+Math.min(800,(storm.end-storm.start)/2);
if(t<now-30000)t+=Math.ceil((now-30000-t)/2000)*2000;
for(;t<=until;t+=2000)impacts.push({t,bit});
storm.next=t}}
impacts.sort((a,b)=>a.t-b.t);
for(let {x,z,t,bit} of impacts){
let nearest=.25**2,hit=null;
const candidates=bit>=8?lane(t,state.special,state.events.gigante,state.events.tripla).filter(w=>!state.taken[w.id]&&!(tags[w.id]&bit)&&Math.abs(w.pos)<21).map(w=>({id:w.id,x:w.pos,z:w.z})):null;
if(Math.abs(z)<4){
for(const {id,pos,z:trackZ} of lane(t,state.special,state.events.gigante,state.events.tripla)){
 const d=(pos-x)**2+(z-trackZ)**2
 if(!state.taken[id]&&d<nearest){nearest=d;hit={id}}
}
}
for(let q of P)if(q&&now-q.last<=30000){
let B=X(q.id),A=S(q.id);
for(let j=0;j<q.items.length;j++){
let it=q.items[j];if(!it||t<it.start)continue;
let u=B+px(j),v=A*(pz(j)+1.38),carrier=null;
if(it.held!=null){
carrier=P[it.held];if(!carrier?.carry)continue;
u=carrier.x+.82*Math.sin(carrier.a);v=carrier.z+.82*Math.cos(carrier.a)
}else if(!it.arrived&&t<it.at){
let first=t<it.gate,r=first?(t-it.start)/(it.gate-it.start):(t-it.gate)/(it.at-it.gate);
u=first?it.from+(B-it.from)*r:B+px(j)*r;v=first?(it.fromZ||0)*(1-r)+6.9*A*r:6.9*A+(v-6.9*A)*r}
if(candidates){if(!(it.mask&bit))candidates.push({it,q,j,carrier,x:u,z:v});continue}
let d=(u-x)**2+(v-z)**2;
if(d<nearest){nearest=d;hit={it,q,j,carrier}}}}
if(candidates){
if(rainPart(t+573)<.72)hit=candidates[Math.floor(rainPart(t+89)*candidates.length)];
state.events[bit===1024?"baile":bit===512?"natal":bit===256?"carnaval":bit===8?"tempestade":"invertido"].bolt={t,x:hit?.x??rainPart(t+179)*40-20,z:hit?.z??(rainPart(t+187)<.5?-4:4),id:hit?.id,hit:!!hit}}
if(!hit)continue;
if(hit.id!=null)tags[hit.id]=(tags[hit.id]||0)|bit;
else{
let {it,q,j,carrier}=hit;
if(it.mask&bit)continue;
settle(q,j,it,t);it.mask=(it.mask||0)|bit;
if(carrier)carrier.carry.mask=it.mask
}}
return tags}
function release(q,P,now){
let c=q.carry;if(!c)return;
let owner=P[c.from],it=owner?.items[c.j];
if(it?.held===q.id){delete it.held;it.at=now;owner.saved=now+2500}
delete q.carry
}
function clearPath(p,q,P,now){
for(let j=1;j<16;j++){
let x=p.x+(q.x-p.x)*j/16,z=p.z+(q.z-p.z)*j/16,i=base(x,z),d=Math.abs(x-X(i));
if(Math.abs(z)>6.15&&d>5.9)return false;
if(Math.abs(Math.abs(z)-6.5)<.26&&(d>1.65||P[i]?.lock>now))return false
}return true}
function visible(q,now){return !!q&&q.active===true&&now-q.last<4500}
export function play(state,key,m,now,owns=false,admin=false,saved=null){
let spawnedId;let special=state.special??={};for(let k in special)if(k%1e10<now/2500-15)delete special[k];
const events=state.events??={};
function luckyType(n,j,mult){
   const id=n+j*1e10
   let winner=laneType(n+[0,1739,4631][j])
   const rank=t=>['comum','raro','lendário','god','supreme','og'].indexOf(grades[t])
   for(let roll=1;roll<mult&&rank(winner)<5;roll++){
    const candidate=laneType(Math.floor(rainPart(id*23+roll)*9e8))
    if(candidate!=null&&(winner==null||rank(candidate)>rank(winner)))winner=candidate
   }
   return winner
}
const luckKeys=['sorte2','sorte4','sorte10','sorte20']
drops()
const luck=luckKeys.find(k=>events[k])
if(luck){
 const e=events[luck],mult=Number(luck.slice(5))
 // Keep each winning type until it leaves the map, even after a multiplier change.
 for(let n=Math.max(Math.floor(e.start/2500)+1,Math.floor(now/2500)-13);n*2500<=now&&n*2500<e.end;n++){
  for(let j=0;j<3;j++){
   const id=n+j*1e10
   if(special[id]!=null||state.taken[id])continue
   const winner=luckyType(n,j,mult)
   if(winner!=null)special[id]=winner
  }
 }
 if(e.end<=now)delete events[luck]
}
if(events.tripla?.end<=now)delete events.tripla
const allEvents=['chinelo','taco','pix','apagao','tempestade','invertido','carnaval','natal','baile']
if(events.buraco?.end<=now)delete events.buraco
function blackHole(seconds,reward){
 const burst=now+3000,absorbed=[]
 for(const w of lane(now,special,null,events.tripla))if(!state.taken[w.id]){
  absorbed.push({pos:w.pos,type:w.type,z:w.z})
  state.taken[w.id]=true
 }
 for(let j=Math.ceil(now/2500);j*2500<burst;j++)for(let i=0;i<3;i++)state.taken[j+i*1e10]=true
 const supremeColumn=[Math.floor(Math.random()*3),Math.floor(Math.random()*3)]
 const drops=Array.from({length:reward?6:0},(_,i)=>{
  const column=Math.floor(i/2),grade=column===supremeColumn[i%2]?'supreme':'god'
  const pool=grades.flatMap((g,j)=>g===grade?[j]:[])
  return {
   x:(column-1)*13+(Math.random()-.5)*4,
   z:(i%2?1:-1)*(2.55+Math.random()*2.45),
   type:pool[Math.floor(Math.random()*pool.length)]
  }
 })
 events.buraco={start:now,burst,end:burst+seconds*1000,absorbed,drops,reward}
}
const giant=events.gigante
if(giant&&now>=giant.end)delete events.gigante
else if(giant&&!giant.started&&now>=giant.finale){
 giant.started=true
 for(const k of allEvents)events[k]={start:giant.finale,end:giant.end,reward:false}
}
function giantShow(stop){
 const g=events.gigante
 if(stop){
  if(!g)return
  for(let n=Math.ceil(now/2500);n*2500<g.finale;n++)for(let i=0;i<3;i++)delete state.taken[n+i*1e10]
  if(g.started)for(const k of allEvents)delete events[k]
  delete events.gigante
  return
 }
 if(g)return
 const finale=now+11000
 events.gigante={start:now,finale,end:finale+180000}
 for(const k of allEvents)if(events[k])events[k].reward=false
 for(let n=Math.ceil(now/2500);n*2500<finale;n++)for(let i=0;i<3;i++)state.taken[n+i*1e10]=true
}
const tags=collisions(state,now);
const portals=state.portals=(state.portals||[]).filter(v=>v.end>now);
const inv=events.invertido;
if(inv&&inv.reward!==false&&!inv.opened&&now>=(inv.start+inv.end)/2){
 inv.opened=true;
 const middle=(inv.start+inv.end)/2;
 let ticket=Math.ceil(middle/2500);
 while(special[ticket]!=null||laneType(ticket)===35)ticket++;
 if(now-ticket*2500<30000){
  special[ticket]=23;
  portals.push({kind:'invertido',ticket,start:middle,end:ticket*2500+3400})
 }
}
function finishEvent(kind){
if(events[kind]&&events[kind].reward!==false&&(kind==='pix'||kind==='natal'&&now>=events[kind].end)){
let ticket=Math.ceil((now+1200)/2500);
while(special[ticket]!=null||laneType(ticket)===35)ticket++;
special[ticket]=kind==="natal"?28:5;
portals.push({kind,ticket,start:now,end:ticket*2500+3200})}
delete events[kind]}
for(const kind of ['chinelo','taco','pix','apagao','tempestade','invertido','carnaval','natal','baile'])if(events[kind]?.end<=now)finishEvent(kind);
function drops(){
if(!events.chinelo||events.chinelo.reward===false)return;
let {start,end}=events.chinelo;
for(let i=Math.max(Math.floor(start/2500)+1,Math.floor(now/2500)-12);i<=Math.floor(now/2500)&&i*2500<end;i++)
if(laneType(i)!==35&&(i-Math.floor(start/2500))%2)special[i]??=2
}
let {players:P,taken}=state;
const announcements=state.announcements=(state.announcements||[]).filter(n=>n.end>now);
for(let i=0;i<6;i++){
let q=P[i];if(!q)continue;
if(q.carry&&now>=q.carry.until)release(q,P,now);
if(now-q.last>30000){release(q,P,now);P[i]=null;continue}
q.items.forEach((it,j)=>{if(it){it.uid??=crypto.randomUUID();settle(q,j,it,now)}});expand(q)}
let id=P.findIndex(q=>q?.key===key),fresh=id<0;
const busy=(d,i)=>d.a===i||d.b===i;
function validSide(i,ref){
 const q=P[i],it=q?.items.find(v=>v&&v.uid===ref?.uid)
 return visible(q,now)&&!q.carry&&!(q.down>now)&&it?.arrived&&it.held==null&&(it.mask||0)===ref.mask
}
const deals=state.deals=(state.deals||[]).filter(d=>now<d.end&&validSide(d.a,d.give)&&validSide(d.b,d.want)&&!(m.away&&busy(d,id)))
if(m.away===true){
if(!fresh){P[id].active=false;release(P[id],P,now)}
return {away:true}}

if(fresh){id=P.findIndex(q=>!q);
if(id<0&&m.active===true)id=P.findIndex(q=>!visible(q,now)&&!q.items.some(Boolean)&&!q.cash.some(Boolean)&&!q.carry);
if(id<0)return {full:true};P[id]={id,key,x:X(id),z:S(id)*8.1,a:id%2?0:Math.PI,last:now,money:10,items:Array(8).fill(null),cash:Array(8).fill(0),seen:prices.map(()=>false),pad:-1}}
let p=P[id];
if(fresh&&saved){
 Object.assign(p,saved)
 for(const it of p.items)if(it){it.at=now;it.arrived=true;p.seen[it.type]=true}
}
if(fresh)protect(p,now)
p.active=m.active===true||!!m.op;let msg='',rel=()=>[(p.x-X(id)),p.z*S(id)];
expand(p)
if(p.upper){const host=P[base(p.x,p.z)];if(!host||host.items.length<=8||host!==p&&!visible(host,now))p.upper=false}
if(owns)p.bat=true;
for(let q of P)if(q?.carry&&P[q.carry.from]?.items[q.carry.j]?.held!==q.id)delete q.carry;

// Use a bounded time reserve for jitter. Never discard a whole legal move.
let limited=false,elapsed=Math.max(0,now-p.last),speed=p.carry ? .004 : .0065;
let budget=Math.min(7000,elapsed+(p.reserve??350));
p.last=now;
function advance(X0,Z0){
let oldX=p.x,oldZ=p.z,d=dist(X0-oldX,Z0-oldZ);
let f=d?Math.min(1,budget*speed/d):1;
if(f<1)limited=true;
budget=Math.max(0,budget-d*f/speed);
move(p,oldX+(X0-oldX)*f,oldZ+(Z0-oldZ)*f,P,now);
let steps=Math.max(1,Math.ceil(dist(p.x-oldX,p.z-oldZ)*6));
for(let step=1;step<=steps;step++){
let u=oldX+(p.x-oldX)*step/steps-X(id),v=(oldZ+(p.z-oldZ)*step/steps)*S(id),pad=-1;
if(!p.upper&&onLock(u,v))pad=-2;
else for(let j=0;j<p.items.length;j++)if(floorOf(j)===Number(p.upper||0)&&Math.abs(u-px(j))<.84&&Math.abs(v-pz(j))<.59)pad=j;
if(pad!==-2)p.lockUsed=false;
if(pad===-2&&!p.lockUsed&&p.active&&!(p.down>now)&&now>=p.lock){
p.lockUsed=true;msg='Base protegida por '+protect(p,now)+'s'}
if(pad!==p.pad&&pad>=0&&pad<p.items.length&&p.cash[pad]){
msg='Você coletou R$ '+p.cash[pad];p.money+=p.cash[pad];p.cash[pad]=0}
p.pad=pad;}}
if(!(p.down>now)&&!fresh&&Number.isFinite(m.x)&&Number.isFinite(m.z)&&Math.abs(m.x)<=24&&Math.abs(m.z)<=17){
if(Array.isArray(m.route))for(let point of m.route.slice(0,16)){
if(limited)break;
if(Array.isArray(point)&&Number.isInteger(point[0])&&Number.isInteger(point[1])&&Math.abs(point[0])<=24000&&Math.abs(point[1])<=17000)advance(point[0]/1000,point[1]/1000)}
if(!limited)advance(m.x,m.z);
if(Number.isFinite(m.a))p.a=m.a
}else advance(p.x,p.z);
p.reserve=Math.min(450,budget);
for(let k in taken)if(k%1e10<now/2500-15)delete taken[k];
let slot=p.items.indexOf(null);
if(p.carry&&slot>=0&&Math.abs(p.x-X(id))<5.4&&p.z*S(id)>7.05){
let c=p.carry,q=P[c.from];q.items[c.j]=null;q.alert=now+3000;
p.items[slot]={uid:crypto.randomUUID(),at:now,type:c.type,mask:c.mask||0,arrived:true};p.seen[c.type]=true;delete p.carry;msg='Brainrot entregue!';slot=p.items.indexOf(null)}
if(m.op&&Number.isSafeInteger(m.seq)&&m.seq!==p.seq){
p.seq=m.seq;
if(m.op==='admin'&&admin&&m.cmd==='announce'){
const text=typeof m.text==='string'?m.text.replace(/[\u0000-\u001f\u007f-\u009f\u200b\u202a-\u202e\u2066-\u2069]/gu,' ').replace(/\s+/gu,' ').trim():'';
if(!text||text.length>140)msg='Use de 1 a 140 caracteres';
else if(announcements.length>=3)msg='Aguarde o próximo aviso terminar';
else{
const start=announcements.at(-1)?.end??now;
announcements.push({start,end:start+8000,text});
msg=start>now?'Mensagem na fila':'Mensagem enviada'
}}
else if(p.down>now)msg='Espere levantar';
else if(p.carry)msg='Volte para sua base';
else if(m.op==='admin'&&admin){
if(m.cmd==='spawn'&&events.buraco?.burst>now)msg='Esteira pausada'
else if(m.cmd==='spawn'&&events.gigante&&now<events.gigante.finale)msg='Esteira pausada'
else if(m.cmd==='spawn'&&m.mask!==undefined&&(!Number.isInteger(m.mask)||m.mask<0||m.mask>2015||(m.mask&127)>95))msg='Mutação inválida';
else if(m.cmd==='spawn'&&Number.isInteger(m.type)&&m.type>=0&&m.type<prices.length){
// Reserve normal departures only. Queued picks take priority over the rain.
const next=Math.floor(now/2500)+1;
let ticket=next;
while(ticket<next+12&&(special[ticket]!=null||laneType(ticket)===35))ticket++;
if(ticket<next+12){
spawnedId=ticket;special[ticket]=m.type;if(m.mask)tags[ticket]=m.mask;
msg='Na saída da esteira em '+Math.ceil((ticket*2500-now)/1000)+'s'}
else msg='Fila cheia • tente de novo em instantes'}
if(m.cmd==='gift'){
 const target=Number.isInteger(m.to)?P[m.to]:null;
 if(!visible(target,now)||!m.ticket||target.giftTarget!==m.ticket)msg='Jogador indisponível. Escolha de novo.';
 else if(!Number.isSafeInteger(m.amount)||m.amount<=0||!Number.isSafeInteger(target.money+m.amount))msg='Valor inválido ou saldo alto demais';
 else {
  target.money+=m.amount;
  msg='R$ '+m.amount.toLocaleString('pt-BR')+' enviados ao jogador '+(m.to+1);
  if(target!==p)target.giftNotice=(target.giftNotice||0)+m.amount
 }
}
if(m.cmd==='event'||m.cmd==='endEvent'){
const kind=m.kind===undefined?'chinelo':m.kind,duration=m.duration===undefined?30:m.duration;
if(kind==='gigante'&&events.buraco&&m.cmd==='event')msg='Encerre o Buraco Negro primeiro'
else if(kind==='gigante'){
 giantShow(m.cmd==='endEvent')
 msg=''
}
else if(events.gigante)msg='Encerre o Gigante primeiro'
else if(kind==='tripla'||luckKeys.includes(kind)){
 if(m.cmd==='endEvent'){delete events[kind];msg='Evento encerrado'}
 else if(!Number.isInteger(duration)||duration<1||duration>3600)msg='Duração inválida'
 else{
  if(kind!=='tripla')for(const k of luckKeys)delete events[k]
  events[kind]={start:now,end:now+duration*1000,reward:false}
  msg=kind==='tripla'?'Três esteiras ativadas!':'Sorte '+kind.slice(5)+'× ativada!'
 }
}
else if(kind==='buraco'){
 if(m.cmd==='endEvent'){delete events.buraco;msg='Evento encerrado'}
 else if(!Number.isInteger(duration)||duration<1||duration>3600)msg='Duração inválida'
 else blackHole(duration,m.reward!==false)
}
else if(!allEvents.includes(kind))msg='Evento desconhecido';
else if(m.cmd==='endEvent'){finishEvent(kind);msg='Evento encerrado'}
else if(!Number.isInteger(duration)||duration<1||duration>3600)msg='Duração inválida';
else{events[kind]={start:now,end:now+1000*duration,reward:m.reward!==false};msg=kind==='baile'?'🎶 Baile Brasileiro • Neon 4×!':kind==='natal'?'🎄 Natal • mutação 6×!':kind==='carnaval'?'🎭 Carnaval • renda 3× nos foliões!':kind==='invertido'?'Mundo Invertido • Raio Invertido 4×':kind==='tempestade'?'⚡ Tempestade na arena!':kind==='apagao'?'Apagão! Lanternas ligadas':kind==='pix'?'Chuva de Pix!':kind==='taco'?'Chuva de tacos!':'Chuva de chinelos!'}}}
else if(m.op==='offer'){
 const b=m.to
 if(!Number.isInteger(b)||b<0||b>=6||b===id||!validSide(id,m.give)||!validSide(b,m.want))msg='Oferta mudou • tente de novo'
 else if(deals.some(d=>busy(d,id)||busy(d,b)))msg='Já existe uma proposta pendente'
 else if(now<p.nextOffer)msg='Espere alguns segundos'
 else{
  const ref=v=>({uid:v.uid,mask:v.mask})
  deals.push({token:crypto.randomUUID(),a:id,b,give:ref(m.give),want:ref(m.want),end:now+30000})
  p.nextOffer=now+6000;msg='Proposta enviada'
 }
}
else if(m.op==='accept'||m.op==='cancel'){
 const n=deals.findIndex(d=>d.token===m.token&&busy(d,id))
 const d=deals[n]
 if(!d||m.op==='accept'&&id!==d.b)msg='Proposta indisponível'
 else{
  deals.splice(n,1)
  const a=P[d.a],b=P[d.b]
  msg='Troca cancelada'
  if(m.op==='accept'){
   const i=a.items.findIndex(v=>v?.uid===d.give.uid),j=b.items.findIndex(v=>v?.uid===d.want.uid)
   const left=a.items[i],right=b.items[j]
   left.at=right.at=now
   a.items[i]=right;b.items[j]=left
   a.seen[right.type]=b.seen[left.type]=true
   msg='Troca concluída!'
  }
  a.tradeNote=b.tradeNote={text:msg,at:now}
 }
}
else if(m.op==='grabGod'){
 const e=events.buraco,j=m.index
 const drop=e&&Number.isInteger(j)&&e.drops[j]
 if(!drop||e.start!==m.start||now<e.burst)msg='Brainrot indisponível'
 else if(slot<0)msg='Base cheia'
 else if(p.upper||Math.abs(p.z)>6||dist(p.x-drop.x,p.z-drop.z)>6.5)msg='Chegue mais perto do brainrot'
 else{
  p.items[slot]={uid:crypto.randomUUID(),type:drop.type,mask:0,arrived:true,at:now}
  p.seen[drop.type]=true
  e.drops[j]=null
  msg=(grades[drop.type]==='supreme'?'Supreme':'GOD')+' enviado para sua base!'
 }
}
else if(m.op==='fuse'){
 const refs=m.parts
 if(dist(p.x-22.65,p.z+4.1)>2.95||p.upper)msg='Aproxime-se da máquina'
 else if(deals.some(d=>busy(d,id)))msg='Termine a troca primeiro'
 else if(!Array.isArray(refs)||refs.length!==4||new Set(refs.map(v=>v?.uid)).size!==4||!refs.every(v=>validSide(id,v)))msg='Seleção alterada. Escolha novamente.'
 else{
  const slots=refs.map(v=>p.items.findIndex(it=>it?.uid===v.uid))
  const result=fusion(slots.map(j=>p.items[j]),i=>rates[i],payout)
  if(!result||result.type!==m.output||result.mask!==m.effect)msg='Resultado alterado. Confira novamente.'
  else{
   for(const j of slots){p.money+=p.cash[j];p.cash[j]=0;p.items[j]=null}
   p.items[slots[0]]={...result,arrived:true,uid:crypto.randomUUID(),at:now}
   p.seen[result.type]=true
   msg='Fusão concluída! Renda acumulada coletada.'
  }
 }
}
else if(m.op==='spin'){
 const day=Math.floor((now-10800000)/86400000)
 if(dist(p.x-22.65,p.z-4.1)>2.95||p.upper)msg='Aproxime-se da roleta'
 else if(p.xmas?.day===day)msg='Giro de hoje já usado'
 else if(slot<0)msg='Libere uma vaga antes de girar'
 else {
  const prize=xmasPrize(Math.floor(Math.random()*1000))
  p.xmas={day,prize,seq:m.seq}
  if(prize===0||prize===1)p.money+=prize===0?10000:50000
  if(prize===3)p.glove=true
  if(prize===2||prize===4){
   const type=prize===2?33:28
   p.items[slot]={uid:crypto.randomUUID(),type,at:now,arrived:true}
   p.seen[type]=true
  }
 }
}
else if(m.op==='glove'&&p.glove){
 p.equip=p.equip==='glove'?false:'glove'
 msg=p.equip?'Tapa Natalino equipado':'Tapa Natalino guardado'
}
else if(m.op==='bat'){
if(p.bat)msg='Bastão já adquirido';
else if(dist(p.x+22.6,p.z-4.1)>2.85)msg='Entre na loja';
else if(p.money<100)msg='Faltam R$ '+(100-p.money);
else {p.money-=100;p.bat=true;p.equip=true;msg='Bastão no inventário!'}}
else if(m.op==='equip'&&p.bat){p.equip=p.equip!==true;msg=p.equip?'Bastão equipado':'Bastão guardado'}
else if(m.op==='hit'&&p.equip&&(p.equip==='glove'?p.glove:p.bat)&&!(p.ready>now)){
p.ready=now+1800;p.swing=now;
let victim=null,d=2.85;
for(let q of P)if(visible(q,now)&&q!==p&&(q.upper||false)===(p.upper||false)&&!(q.safe>now)&&clearPath(p,q,P,now)){
const dx=q.x-p.x,dz=q.z-p.z,r=dist(dx,dz)
if(p.equip!=='glove'){
 const forward=dx*Math.sin(p.a)+dz*Math.cos(p.a)
 if(forward<r*.5||Math.abs(height(p.x,p.z,p.upper,P)-height(q.x,q.z,q.upper,P))>1.5)continue
}
if(r<d){victim=q;d=r}}
if(victim){
let q=victim;p.a=Math.atan2(q.x-p.x,q.z-p.z);q.down=now+2200;q.safe=now+4500;
msg=q.carry?'Roubo interrompido!':'Jogador derrubado!';release(q,P,now)}
else msg='Ninguém ao alcance'}
else if(m.op==='sell'){
const j=m.slot,it=Number.isInteger(j)&&j>=0&&j<p.items.length&&Number(p.upper||0)===floorOf(j)&&height(p.x,p.z,p.upper,P)===3.96*floorOf(j)?p.items[j]:null;
if(!it?.arrived||it.held!=null||it.uid!==m.uid||it.type!==m.type||(it.mask||0)!==m.mask)msg='Venda cancelada • confira o pet';
else if(Math.abs(p.x-X(id))>5.4||p.z*S(id)<7.05||dist(p.x-X(id)-px(j),p.z*S(id)-pz(j)-1.38)>2.25)msg='Aproxime-se do pet na sua base';
else{
const value=rules().saleValue(prices[it.type]),income=p.cash[j];
p.money+=value+income;p.cash[j]=0;p.items[j]=null;
msg='Vendido por R$ '+value+(income?' • +R$ '+income+' coletados':'')}}
else if(slot<0)msg='Base cheia';
else if(m.op==='buy'){
let w=lane(now,special,events.gigante,events.tripla).find(w=>w.id===m.w);
if(!w||taken[w.id]||dist(w.pos-p.x,p.z-w.z)>3.15)msg='Aproxime-se de outro brainrot';
else if(p.money<prices[w.type])msg='Faltam R$ '+(prices[w.type]-p.money);
else {taken[w.id]=true;p.money-=prices[w.type];
let gate=now+dist(w.pos-X(id),6.9*S(id)-w.z)*240;
p.items[slot]={uid:crypto.randomUUID(),type:w.type,mask:tags[w.id]||0,from:w.pos,fromZ:w.z,start:now,gate,at:gate+dist(px(slot),pz(slot)-5.5)*240};msg='A caminho da sua base!'}}
else if(m.op==='raid'){
let i=base(p.x,p.z),q=P[i],j=m.slot,it=q?.items[j];
if(Number(p.upper||0)===floorOf(j)&&height(p.x,p.z,p.upper,P)===3.96*floorOf(j)&&visible(q,now)&&i!==id&&Math.abs(p.x-X(i))<5.4&&p.z*S(i)>7.05&&q.lock<=now&&Number.isInteger(j)&&it?.arrived&&it.held==null&&dist(p.x-X(i)-px(j),p.z*S(i)-pz(j)-1.38)<2.45){
it.held=id;p.carry={from:i,j,type:it.type,mask:it.mask||0,until:now+45000};msg='Leve o brainrot à sua base!'
}else msg='O roubo falhou'}}
if(!p.items.some(Boolean)&&p.money<10&&!p.cash.some(Boolean))p.money=10;
for(const q of P)if(q)expand(q)
if(p.levelNotice){msg=p.levelNotice===22?"3º andar • 10 vagas liberadas!":p.levelNotice===17?"3º andar liberado • +5 vagas!":p.levelNotice===12?'2º andar • 4 vagas liberadas!':'2º andar liberado • +2 vagas!';delete p.levelNotice}
if(p.giftNotice&&!msg){msg='ADM deu R$ '+p.giftNotice.toLocaleString('pt-BR')+' para você!';delete p.giftNotice}
// Preview the next ticket without reserving it against ADM and portal spawns.
const activeLuck=luckKeys.find(k=>events[k]),nextTicket=Math.floor(now/2500)+1
const preview={...special}
if(activeLuck&&nextTicket*2500<events[activeLuck].end){
 for(let j=0;j<3;j++)preview[nextTicket+j*1e10]??=luckyType(nextTicket,j,Number(activeLuck.slice(5)))
}
return {id,now,deal:deals.find(d=>busy(d,id)),tradeNote:p.tradeNote,limited,locks:P.map(q=>q?.lock||0),taken,spawnedId,msg,special:preview,tags,events,portals,admin,announcements,players:P.map(q=>!q||q!==p&&!visible(q,now)?null:({id:q.id,upper:q.upper||false,...(admin?{giftTarget:q.giftTarget??=crypto.randomUUID()}:{}),x:q.x,z:q.z,a:q.a,lock:q.lock,items:q.items,down:q.down,swing:q.swing,equip:q.equip,carry:q.carry,...(q===p?{xmas:q.xmas,glove:!!q.glove,bat:!!q.bat,saved:q.saved,ready:q.ready,cash:q.cash,money:q.money,cool:q.cool,lockUsed:!!q.lockUsed,alert:q.alert,seen:q.seen}:{})}))}}
function snapshot(p){
 return {xmas:p.xmas,glove:!!p.glove,money:p.money,cash:p.cash,seen:p.seen,items:p.items.map(it=>it?{type:it.type,mask:it.mask||0,uid:it.uid}:null)}
}
export async function sync(req,db,allowed,authenticated=false){
if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json'))return new Response('',{status:405})
let raw=await req.text();if(raw.length>1152)return new Response('',{status:413})
let m=JSON.parse(raw),key=m.key;if(typeof key!=='string'||!/^[-a-f0-9]{36}$/.test(key))return new Response('',{status:400})
let {admin}=await identity(req,allowed,db);
if(m.op==='admin'&&(!admin||req.headers.get('origin')!==new URL(req.url).origin))return Response.json({denied:true},{status:403})
for(let i=0;i<8;i++){
let row=await db.prepare('SELECT rev,data FROM arena WHERE id=1').first()
let state=row?JSON.parse(row.data):{players:Array(6).fill(null),taken:{}};
let owner=typeof m.owner==='string'&&/^[-a-f0-9]{36}$/.test(m.owner)?m.owner:key;
let current=state.players.find(q=>q?.key===key);
let owns=(!current||!current.checked||Date.now()-current.last>30000||m.op==='bat')&&!!await db.prepare('SELECT owner FROM inventory WHERE owner=?').bind(owner).first();
let bought=!!current?.bat;
const now=Date.now(),before=state.players.filter(q=>q?.account)
let saved=null
if(authenticated&&!current)saved=JSON.parse((await db.prepare('SELECT progress FROM game_accounts WHERE player=?').bind(key).first())?.progress||'null')
else if(current?.account&&now-current.last>30000)saved=snapshot(current)
let result=play(state,key,m,now,owns,admin,saved);
if(authenticated&&!result.full&&!result.away)state.players[result.id].account=true
if(result.full)return Response.json(result)
if(!result.away)state.players[result.id].checked=true;let write=(row?db.prepare('UPDATE arena SET rev=rev+1,data=? WHERE id=1 AND rev=?').bind(JSON.stringify(state),row.rev):db.prepare('INSERT OR IGNORE INTO arena(id,rev,data) VALUES(1,1,?)').bind(JSON.stringify(state)))
let purchase=!result.away&&row&&!owns&&!bought&&state.players[result.id].bat;
const changes=before.filter(q=>!state.players.includes(q)).map(q=>db.prepare('UPDATE game_accounts SET progress=? WHERE player=? AND EXISTS(SELECT 1 FROM arena WHERE id=1 AND rev=?)').bind(JSON.stringify(snapshot(q)),q.key,row.rev))
if(purchase)changes.push(db.prepare('INSERT OR IGNORE INTO inventory(owner) SELECT ? FROM arena WHERE id=1 AND rev=?').bind(owner,row.rev))
let r=changes.length?(await db.batch([...changes,write])).at(-1):await write.run()
if(r.meta.changes)return Response.json(result,{headers:{'cache-control':'no-store'}})}
return new Response('',{status:503})}
