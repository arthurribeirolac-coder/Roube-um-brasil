import {xmasPrize,play,rules,sync} from './worker/arena.mjs'
import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const db=new DatabaseSync(':memory:')
db.exec(fs.readFileSync('drizzle/0000_legal_gargoyle.sql','utf8'))
db.exec(fs.readFileSync('drizzle/0001_greedy_lockheed.sql','utf8'))
db.exec(fs.readFileSync("drizzle/0002_clever_mikhail_rasputin.sql","utf8"))
const adapter={batch(list){return list.map(q=>q.run())},prepare(sql){let q=db.prepare(sql);return {first(){return q.get()},bind(...a){return {first(){return q.get(...a)},run(){return {meta:q.run(...a)}}}}}}}
async function join(key,extra={}){let r=await sync(new Request('https://example.org/sync',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key,active:true,...extra})}),adapter);return r.json()}
let keys=Array.from({length:7},()=>crypto.randomUUID())
let result=await Promise.all(keys.slice(0,6).map(join))
assert.equal(new Set(result.map(q=>q.id)).size,6);assert((await join(keys[6])).full)
let s=JSON.parse(db.prepare('select data from arena').get().data)
let t=Date.now();s.players[1].last=t-31000;let r=play(s,keys[6],{},t);assert.equal(r.id,1);assert(!JSON.stringify(r).includes(keys[0]))
let w=rules().lane(t).find(w=>Math.abs(w.pos)<3);s.special[w.id]=0
let p=s.players[0];p.x=w.pos;p.z=0
play(s,p.key,{op:'buy',w:w.id,seq:1},t);assert.equal(p.money,0)
let b=s.players[1];b.x=w.pos;b.z=0
play(s,b.key,{op:'buy',w:w.id,seq:1},t);assert.equal(b.money,10)
play(s,p.key,{},t+8000);assert(p.cash[0]>0);p.x=-4.2;p.z=7.22;play(s,p.key,{},t+8100);assert(p.money>0)
b.x=-4.2;b.z=8;p.active=true;p.last=t+8100;play(s,b.key,{op:'raid',slot:0,seq:2},t+8200);assert(!b.items[0]);p.last=t+16400;play(s,b.key,{op:'raid',slot:0,seq:3},t+16500);
assert(b.carry);assert.equal(p.items[0].held,1);assert(!b.items[0])
p.bat=p.equip=true
play(s,p.key,{a:0,x:p.x,z:p.z,op:'hit',seq:3},t+16600)
assert(!b.carry&&b.down>t+16600);assert.equal(p.items[0].held,undefined)
play(s,b.key,{op:'raid',seq:4,slot:0},t+17000);assert(!b.carry)
play(s,b.key,{op:'raid',seq:5,slot:0},t+20000);assert(b.carry)
b.x=0;b.z=-8;play(s,b.key,{},t+23000);assert(b.items[0]);assert(!p.items[0]);assert(!b.carry)
let snap=JSON.parse(db.prepare('select data from arena').get().data),q=snap.players[0],owner=crypto.randomUUID()
q.x=-21;q.z=4;q.money=150
function save(){db.prepare('UPDATE arena SET data=?').run(JSON.stringify(snap))}
save()
let res=await join(q.key,{op:'bat',owner,seq:1})
assert(res.players[0].bat&&res.players[0].equip);assert.equal(res.players[0].money,50)
res=await join(q.key,{op:'bat',owner,seq:2});assert.equal(res.players[0].money,50)
snap.players[0]=null;save()
res=await join(crypto.randomUUID(),{owner});assert(res.players[0].bat);assert.equal(res.players[0].money,10)
assert(!JSON.stringify(res).includes(owner))
snap.players[0]=null;save();res=await join(crypto.randomUUID(),{owner:crypto.randomUUID()});assert(!res.players[0].bat)
console.log('OK: multiplayer, theft, interrupt, fall, delivery, inventory restoration')
import {identity,profile} from './worker/access.mjs'
const sample={players:Array(6).fill(null),taken:{}},now=500000+2500+9000;
play(sample,'toy',{},now)
const buyer=sample.players[0],rare=rules().lane(now).find(w=>Math.abs(w.pos)<3);sample.special[rare.id]=2
buyer.x=rare.pos;buyer.z=0;buyer.money=499
play(sample,'toy',{op:'buy',seq:1,w:rare.id},now)
assert(!buyer.items[0]);buyer.money=500
play(sample,'toy',{op:'buy',seq:2,w:rare.id},now)
assert.equal(buyer.money,0);assert.equal(buyer.items[0].type,2)
play(sample,'toy',{},buyer.items[0].at+2001);assert.equal(buyer.cash[0],500)
assert.equal(buyer.seen[2],true)
let giftTicket;
function request(uid,origin='https://example.org',op='admin',cmd='gift'){
return new Request('https://example.org/sync',{method:'POST',headers:{origin,'content-type':'application/json',...(uid?{'oai-authenticated-user-id':uid,'oai-authenticated-user-email':'test@example.invalid'}:{})},body:JSON.stringify({key:keys[1],active:true,op,cmd,admin:true,seq:++sequence,type:2,to:1,amount:2750,ticket:giftTicket})})}
let sequence=700;
const tag=(await identity(request('owner'))).tag
for(let uid of [null,'other','owner']){
let response=await sync(request(uid,undefined,'poll'),adapter,tag)
assert.equal((await response.json()).admin,uid==='owner')
assert.equal((await sync(request(uid),adapter,undefined)).status,403)
if(uid!=='owner')assert.equal((await sync(request(uid),adapter,tag)).status,403)
}
assert.equal((await sync(request('owner','https://other.invalid'),adapter,tag)).status,403)
let pre=await (await sync(request('owner',undefined,'poll'),adapter,tag)).json()
giftTicket=pre.players[1].giftTarget;
let post=await (await sync(request('owner'),adapter,tag)).json()
assert.equal(post.players[1].money,pre.players[1].money+2750)
let event=await (await sync(request('owner',undefined,'admin','event'),adapter,tag)).json()
assert.equal(event.events.chinelo.end-event.events.chinelo.start,30000)
assert(!(await profile({admin:false,tag:null}).text()).includes(tag))
console.log('OK: rare price, delivery and income; ADM disabled, anonymous, wrong identity, origin, authorized user and event')

const room={players:Array(6).fill(null),taken:{}}
const clients=(key,ms,active=true)=>play(room,key,{active},ms).players.filter(Boolean).length
assert.equal(clients('first',10),1)
clients('passive',50,false)
assert.equal(clients('first',100),1)
assert.equal(clients('passive',200),2)
assert.equal(clients('first',300),2)
play(room,'passive',{away:true},350)
assert.equal(clients('first',400),1)
clients('passive',500)
assert.equal(clients('first',5100),1)
assert.equal(clients('passive',5200),2)
assert.equal((await join(keys[1],{away:true})).away,true)
console.log('OK: hidden tabs, idle preview, reconnect and presence')
import {ownerPage,activate} from './worker/link.mjs'
const base='https://arena-corintines-br.hollowmast1024.chatgpt.site',gate='https://arena-brasil-dono.hollowmast1024.chatgpt.site'
const env={DB:adapter,ARENA_LINK:crypto.randomUUID()}
async function register(name){
const headers={'oai-authenticated-user-id':name,'oai-authenticated-user-email':name+'@example.invalid'}
let a=new Request(base+'/ativar',{headers})
const info=await identity(a,undefined,adapter)
let start=await activate(a,env,info)
let url=(await start.text()).match(/href="(https:[^"]+ticket=[^"]+)"/)[1]
assert.equal((await ownerPage(new Request(url),env.ARENA_LINK)).status,403)
assert.equal((await ownerPage(new Request(url,{headers:{...headers,'oai-authenticated-user-email':'other@example.invalid'}}),env.ARENA_LINK)).status,403)
let proof=(await (await ownerPage(new Request(url,{headers}),env.ARENA_LINK)).text()).match(/name="proof" value="([^"]+)"/)[1]
let post=(origin,pass)=>new Request(base+'/ativar',{method:'POST',headers:{...headers,origin},body:new URLSearchParams({proof:pass})})
assert.equal((await activate(post(base,proof),env,info)).status,403)
assert.equal((await activate(post(gate,proof+'a'),env,info)).status,403)
assert.equal((await activate(post(gate,proof),env,{...info,tag:'123'})).status,403)
return (await activate(post(gate,proof),env,info)).status
}
assert.equal(await register('owner'),200)
assert.equal(await register('different'),403)
assert((await identity(request('owner'),undefined,adapter)).admin)
assert(!(await identity(request('different'),undefined,adapter)).admin)
assert.equal((await sync(request('different'),adapter)).status,403)
assert.equal((await sync(request('owner'),adapter)).status,200)
console.log('Private confirmation, matching accounts, single binding and server checks OK')
const map={players:Array(6).fill(null),taken:{}}
const command=(cmd,kind,duration)=>({active:true,op:'admin',cmd,kind,duration,seq:++sequence})
const epoch=500000
let run=(ms,m={},ok=true,key='host')=>play(map,key,m,epoch+ms,false,ok)
assert.deepEqual(run(0,command('event','taco',70),false).events,{})
for(let n of [-1,0,3601,1.25,'20'])assert.deepEqual(run(0,command('event','taco',n)).events,{})
let start=run(0,command('event','chinelo',30))
assert.equal(start.events.chinelo.end,epoch+30000)
run(1000,command('event','taco',65))
let guest=run(11000,{active:true},false,'guest')
assert.equal(guest.events.taco.end,epoch+66000)
assert.equal(guest.events.chinelo.end,epoch+30000)
assert.equal(Object.keys(guest.special).length,2)
assert.equal(Object.keys(run(29999).special).length,6)
assert.deepEqual(Object.keys(run(30000).events),['taco'])
assert(run(31000,command('endEvent','taco',0),false,'guest').events.taco)
assert(!run(32000,command('endEvent','taco',0)).events.taco)
assert.equal(run(34000,command('event','taco',3600)).events.taco.end,epoch+3634000)
assert.equal(run(35000,command('event','taco',1)).events.taco.end,epoch+36000)
assert.deepEqual(run(36000).events,{})
console.log('OK: event timing, late arrival, simultaneous events, restarts, stop, permissions and bonus')
import {payout} from './worker/arena.mjs'
assert.deepEqual([0,1,2].map(type=>[0,1,2,3].map(mask=>payout({type,mask}))),[[5,7,7,9],[10,14,14,18],[250,500,500,750]])
const storm={players:Array(6).fill(null),taken:{}},E=1700000000000
const step=(ms,m={})=>play(storm,'one',{active:true,...m},E+ms,false,true)
step(0,command('event','taco',25))
const player=storm.players[0]
for(let j=0;j<8;j++)player.items[j]={type:j%3,arrived:true,at:E}
let hitCount=0,street=null
for(let i=1;i<=25;i++){
let cash=player.cash.slice()
let snap=step(i*1000)
player.items.forEach((it,j)=>{assert.equal(player.cash[j]-cash[j],payout(it));assert(!(it.mask&1));if(it.mask)hitCount++})
street=rules().lane(E+i*1000,snap.special).find(w=>snap.tags[w.id]&&Math.abs(w.pos)<20)||street
}
assert(hitCount>0&&hitCount<200)
assert(player.items.some(it=>!it.mask))
assert(street)
let weatherSnap=step(25000)
street=rules().lane(E+25000,weatherSnap.special).find(w=>weatherSnap.tags[w.id]&&Math.abs(w.pos)<20)
assert(street)
player.items[0]=null;player.x=street.pos;player.z=0;player.money=500
step(25000,{op:'buy',seq:++sequence,w:street.id})
assert.equal(player.items[0].mask,2)
step(40000)
assert(player.items[0].arrived)
step(40000,command('event','chinelo',60))
for(let i=41;i<=100;i++)step(i*1000)
let j=player.items.findIndex(it=>it.mask===3)
assert(j>=0)
let beforeCash=player.cash[j]
step(101000);assert.equal(player.cash[j]-beforeCash,payout(player.items[j]))
player.x=rules().px(j);player.z=rules().pz(j);player.pad=-1
const cashStart=player.money,amount=player.cash[j]
step(101000);assert.equal(player.money,cashStart+amount)
play(storm,'two',{active:true},E+101000)
const thief=storm.players[1];thief.x=player.x;thief.z=player.z+1.38
play(storm,'two',{active:true,op:'raid',seq:1,slot:j},E+101001)
assert.equal(thief.carry.mask,3)
thief.x=0;thief.z=-8
play(storm,'two',{active:true},E+101002)
assert.equal(thief.items[0].mask,3)
console.log('OK: impacts, income, timed accrual, purchase, pickup and theft')
const audience={players:Array(6).fill(null),taken:{}}
const readers=Array.from({length:6},()=>crypto.randomUUID())
const receive=(i,ms,body={})=>play(audience,readers[i],{active:true,...body},E+ms,false,i===0)
readers.forEach((_,i)=>receive(i,0))
const broadcast=text=>({op:'admin',cmd:'announce',seq:++sequence,text})
assert.equal(receive(1,1,broadcast('Fake')).announcements.length,0)
assert.equal(receive(0,2,broadcast('  ')).announcements.length,0)
assert.equal(receive(0,3,broadcast('a'.repeat(141))).announcements.length,0)
const note=broadcast('Olá, arena! 🩴')
receive(0,10,note)
assert.equal(receive(0,11,note).announcements.length,1)
readers.forEach((_,i)=>assert.deepEqual(receive(i,100).announcements,[{start:E+10,end:E+8010,text:note.text}]))
assert.equal(receive(0,200,broadcast('Segundo')).announcements[1].start,E+8010)
assert.equal(receive(5,8010).announcements[0].text,'Segundo')
assert.equal(receive(5,16010).announcements.length,0)
assert.equal((await sync(request('different',undefined,'admin','announce'),adapter)).status,403)
console.log('OK: six clients, announcement queue, expiry, duplicate and permission checks')
const arena={players:Array(6).fill(null),taken:{}}
const spawn=(type,admin=true)=>play(arena,'a',{active:true,op:'admin',cmd:'spawn',seq:++sequence,type},E,false,admin).spawnedId
assert.equal(spawn(3,false),undefined)
assert.equal(spawn(38),undefined)
const ids=[3,0,1,2].map(t=>spawn(t))
assert.equal(new Set(ids).size,4)
const view=play(arena,'b',{active:true},E)
const departure=ids[3]*2500
assert.deepEqual(ids,[1,2,3,4].map(i=>Math.floor(E/2500)+i))
for(const id of ids){
 const at=id*2500
 assert(!rules().lane(at-1,view.special).some(w=>w.id===id))
 const row=rules().lane(at,view.special)
 assert.equal(row[0].pos,-23)
 assert.deepEqual(row.map(w=>w.pos),rules().lane(at).map(w=>w.pos))
}
const live=rules().lane(departure,view.special)
assert.deepEqual(ids.map(id=>live.find(w=>w.id===id).type),[3,0,1,2])
const rider=arena.players[1]
rider.x=live.find(w=>w.id===ids[0]).pos;rider.z=0;rider.money=5000
play(arena,'b',{active:true,op:'buy',seq:1,w:ids[0]},departure)
assert.equal(rider.money,0)
assert.equal(rider.items[0].type,3)
play(arena,'b',{active:true},departure+15000)
assert(rider.seen[3])
assert.deepEqual([0,1,3].map(mask=>payout({type:3,mask})),[2500,6250,10000])
const belt=rules()
const natural=Array.from({length:90000},(_,i)=>belt.laneType(i))
for(const [pool,odds] of [[[2,14,15,16,25,26,30],4.5],[[3,9,10,17,18,19,27],50],[[4,20,21,31,37],120.33],[[7,22,29,32,36],900],[[0,1,6,8,11,12,13,24],1.41],[[35],10000]]){
 assert.equal(natural.filter(t=>pool.includes(t)).length,Math.floor(90000/odds))
}
assert(!natural.includes(5)&&!natural.includes(23))
assert.equal(belt.laneType(1,{1:0}),0)
console.log('OK: 90000 departures and all rarity blocks')
console.log('OK: admin spawn, shared visibility, purchase, delivery, legendary income')
for(let i=0;i<6;i++){
 const room={players:Array(6).fill(null),taken:{}},R=rules()
 for(let k=0;k<=i;k++)play(room,'user'+k,{active:true},E)
 const owner=room.players[i],sign=R.S(i),X=R.X(i)
 const at=(ms,v)=>play(room,owner.key,{active:true,x:X,z:v*sign},E+ms)
 at(15000,9.9);assert.equal(owner.lock,E+30000)
 at(23000,9.9);assert.equal(owner.lock,E+30000)
 at(23900,5);assert(Math.abs(owner.z)<6)
 at(24500,8);assert(Math.abs(owner.z)>7)
 const rival={id:(i+1)%6,x:X,z:5*sign}
 R.move(rival,X,9*sign,room.players,E+25000);assert(Math.abs(rival.z)<6)
 R.move(rival,X,9*sign,room.players,E+30000);assert(Math.abs(rival.z)>8)
 at(30001,9.9);assert.equal(owner.lock,E+45001)
 R.move(rival,X,5*sign,room.players,E+45000);assert(Math.abs(rival.z)>=7)
 R.move(rival,X,5*sign,room.players,E+45001);assert(Math.abs(rival.z)<6)
 at(46000,9.9);assert.equal(owner.lock,E+45001)
 at(69500,9.9);assert.equal(owner.lock,E+45001)
 at(70000,8);at(71000,11.5);assert.equal(owner.lock,E+86000)
 at(88000,9.9);at(89000,8);at(94000,8);assert.equal(owner.lock,E+103000)
}
console.log('OK: six bases, lock, instant relock, trapped visitor, owner access, rival entry, fast crossing and cancellation')
{
 const world={players:Array(6).fill(null),taken:{}}
 play(world,'home',{active:true},E)
 play(world,'visitor',{active:true},E)
 play(world,'home',{away:true},E+100)
 let away=play(world,'visitor',{active:true},E+200)
 assert.equal(away.players[0],null)
 assert.equal(away.locks[0],E+15000)
 world.players[1].z=5
 play(world,'visitor',{active:true,x:0,z:8},E+1200)
 assert(world.players[1].z<6)
 const spawn=play(world,'visitor',{active:true,op:'admin',cmd:'spawn',type:3,seq:1},E+2000,false,true)
 play(world,'visitor',{active:true,op:'admin',cmd:'event',kind:'chinelo',duration:30,seq:2},E+2200,false,true)
 const next=play(world,'visitor',{active:true},E+2500)
 assert.equal(rules().lane(next.now,next.special)[0].type,3)
 assert.equal(spawn.spawnedId,next.now/2500)
}
console.log('OK: hidden owner gate and spawn during event')
{
 const room={players:Array(6).fill(null),taken:{}}
 const walk=(ms,x,z,route=[])=>play(room,'runner',{x,z,route,active:true},E+ms)
 walk(0,0,0)
 const runner=room.players[0]
 // Turn just outside the door, instead of cutting diagonally through the wall.
 walk(1500,5,5,[[0,5500],[1500,5000]])
 assert(Math.hypot(runner.x-5,runner.z-5)<.01)
 walk(4100,-10.6,5)
 assert(Math.abs(runner.x+10.6)<.01)
 const clipped=walk(4101,21,5)
 assert(clipped.limited&&runner.x> -10.6&&runner.x< -7)
 walk(9500,20,5)
 assert(Math.abs(runner.x-20)<.01)
 walk(10300,20,0)
 walk(11200,23,0)
 assert(runner.x<=22.2&&runner.x>22)
 walk(17200,-12,0)
 assert(Math.abs(runner.x+12)<.01)
 walk(19400,-23,0)
 assert(runner.x>=-22.2&&runner.x< -22)
 const host=play(room,'host',{active:true},E+19500).id
 const owner=room.players[host]
 owner.items[0]={type:0,at:E+19500,arrived:true,held:0}
 runner.carry={from:host,j:0,type:0,until:E+49000}
 runner.x=0;runner.z=0
 walk(20200,0,-9,[[0,-2500],[0,-5600]])
 walk(22200,0,-9)
 assert(runner.z>=-6&&runner.z< -5)
 runner.z=0
 let travelled=0
 for(const [ms,amount] of [[22600,1.52],[23150,2.1],[23400,1.5],[23950,1.8],[24200,1.3]]){
  travelled+=amount
  walk(ms,travelled,0)
  assert(Math.abs(runner.x-travelled)<.01)
 }
}
console.log('OK: turns, jitter, delayed movement, locked doors, carrying and both tunnels')
{
 const game={players:Array(6).fill(null),taken:{}}
 const tick=(ms,msg={})=>play(game,'dog',{active:true,...msg},E+ms,false,true)
 const spawn=tick(0,{op:'admin',cmd:'spawn',type:4,seq:1})
 const w=rules().lane(E+17500,spawn.special).find(w=>w.id===spawn.spawnedId)
 assert.equal(w.type,4)
 const p=game.players[0]
 p.x=w.pos;p.z=0;p.money=20999
 tick(17500,{op:'buy',seq:2,w:w.id})
 assert.equal(p.items[0],null)
 p.money=21000
 tick(17501,{op:'buy',seq:3,w:w.id})
 assert.equal(p.money,0)
 assert.equal(p.items[0].type,4)
 const arrival=Math.ceil(p.items[0].at-E)
 tick(arrival+1000)
 assert.equal(p.cash[0],7000)
 assert(p.seen[4])
 p.x=rules().px(0);p.z=rules().pz(0)
 tick(arrival+1010)
 assert.equal(p.money,7000)
 assert.deepEqual([0,1,2,3].map(mask=>payout({type:4,mask})),[7000,21000,21000,35000])
 assert.equal(natural.filter(t=>t===4).length,150)
}
console.log('OK: La Caramelito, God spawn, price, delivery, index, income, collection and bonuses')
{
 const game={players:Array(6).fill(null),taken:{}}
 const tick=(ms,m={},user='adm')=>play(game,user,{active:true,...m},E+ms,false,user==='adm')
 assert(!tick(0,command('event','pix',30),'guest').events.pix)
 assert(tick(0,command('event','pix',30)).events.pix)
 const player=game.players[1]
 for(let i=0;i<8;i++)player.items[i]={arrived:true,at:E,type:i%5}
 for(let i=1;i<30;i++)assert.equal(tick(i*1000).portals.length,0)
 const reserved=tick(29900,{op:'admin',cmd:'spawn',type:3,seq:++sequence})
 const end=tick(30000)
 const hits=player.items.filter(it=>it.mask&4)
 assert(hits.length>0&&hits.length<8)
 assert(!end.events.pix)
 assert.equal(end.portals.length,1)
 const {ticket}=end.portals[0]
 assert.equal(end.special[reserved.spawnedId],3)
 assert.equal(end.special[ticket],5)
 assert.deepEqual(tick(30100,{},'guest').portals,end.portals)
 assert.equal(rules().lane(ticket*2500,end.special)[0].type,5)
 assert.equal(rules().lane(ticket*2500,end.special)[0].pos,-23)
 assert.equal(Object.values(tick(38000).special).filter(v=>v===5).length,1)
 assert.equal(tick(38001).portals.length,0)
 const buyer=game.players[0]
 buyer.x=0;buyer.z=0;buyer.money=22500
 const t0=ticket*2500-E+14800
 tick(t0,{op:'buy',seq:++sequence,w:ticket},'guest')
 assert.equal(buyer.items[0].type,5)
 assert.equal(buyer.money,0)
 tick(t0+10000,{},'guest')
 assert(buyer.seen[5]&&buyer.cash[0]>0)
 assert.deepEqual([0,4,5,7].map(mask=>payout({type:5,mask})),[7500,22500,37500,52500])
 tick(61000,command('event','pix',300))
 const stopped=tick(61500,command('endEvent','pix'))
 assert.equal(stopped.portals.length,1)
 assert.equal(tick(61600,command('endEvent','pix')).portals.length,1)
 console.log('OK: Pix rain, partial mutations, shared finale, purchase, rates, early stop')
}
{
 const game={players:Array(6).fill(null),taken:{}}
 const tick=(ms,m={})=>play(game,'ita',{active:true,...m},E+ms,false,true)
 const id=tick(0,{op:'admin',cmd:'spawn',type:6,seq:1}).spawnedId
 const p=game.players[0],w=rules().lane(E+17500,game.special).find(w=>w.id===id)
 assert.equal(w.type,6)
 assert(natural.includes(6))
 p.x=w.pos;p.z=0;p.money=27
 tick(17500,{op:'buy',w:id,seq:2})
 assert.equal(p.items[0],null)
 p.money=28;tick(17501,{op:'buy',w:id,seq:3})
 assert.equal(p.money,0);assert.equal(p.items[0].type,6)
 const arrival=Math.ceil(p.items[0].at-E)
 tick(arrival+1000)
 assert(p.seen[6]);assert.equal(p.cash[0],14)
 p.x=rules().px(0);p.z=rules().pz(0)
 tick(arrival+1010);assert.equal(p.money,14)
 assert.deepEqual([0,1,2,4,7].map(mask=>payout({type:6,mask})),[14,20,20,20,31])
 console.log('OK: ITAICHORO, normal and ADM spawn, purchase, collection and marks')
}

{
 const game={players:Array(6).fill(null),taken:{}}
 const tick=(ms,m={})=>play(game,'raios',{active:true,...m},E+ms,false,true)
 const id=tick(0,{op:'admin',cmd:'spawn',type:7,seq:1}).spawnedId
 const p=game.players[0],w=rules().lane(E+17500,game.special).find(w=>w.id===id)
 assert.equal(w.type,7)
 assert(natural.includes(7))
 p.x=w.pos;p.z=0;p.money=44999
 tick(17500,{op:'buy',w:id,seq:2})
 assert.equal(p.items[0],null)
 p.money=45000;tick(17501,{op:'buy',w:id,seq:3})
 assert.equal(p.money,0);assert.equal(p.items[0].type,7)
 const arrival=Math.ceil(p.items[0].at-E)
 tick(arrival+1000)
 assert(p.seen[7]);assert.equal(p.cash[0],15000)
 p.x=rules().px(0);p.z=rules().pz(0)
 tick(arrival+1010);assert.equal(p.money,15000)
 assert.deepEqual([0,1,2,4,7].map(mask=>payout({type:7,mask})),[15000,52500,52500,52500,127500])
 console.log('OK: Los Raios, normal and ADM spawn, purchase, collection and marks')
}
{
 const game={players:Array(6).fill(null),taken:{}}
 const tick=(ms,m={},user='a')=>play(game,user,{active:true,...m},E+ms,false,user==='a')
 assert(!tick(0,command('event','apagao',30),'b').events.apagao)
 assert(!tick(0,command('event','apagao',0)).events.apagao)
 const blackout=tick(0,command('event','apagao',10)).events.apagao
 assert.equal(blackout.end,E+10000)
 assert.deepEqual(tick(800,{},'b').events.apagao,blackout)
 assert.equal(Object.keys(tick(5000).tags).length,0)
 tick(6000,command('event','taco',30))
 assert(tick(9999).events.apagao)
 assert(!tick(10000).events.apagao)
 assert(tick(10000).events.taco)
 tick(11000,command('event','apagao',15))
 assert(!tick(12000,command('endEvent','apagao')).events.apagao)
 assert(tick(12000).events.taco)
 console.log('OK: shared blackout, expiry, permissions, simultaneous rain and manual stop')
}
{
 const game={players:Array(6).fill(null),taken:{}}
 const tick=(ms,m={})=>play(game,'urna',{active:true,...m},E+ms,false,true)
 const id=tick(0,{op:'admin',cmd:'spawn',type:8,seq:1}).spawnedId
 const p=game.players[0],w=rules().lane(E+17500,game.special).find(w=>w.id===id)
 assert.equal(w.type,8)
 assert(natural.includes(8))
 p.x=w.pos;p.z=0;p.money=59
 tick(17500,{op:'buy',w:id,seq:2})
 assert.equal(p.items[0],null)
 p.money=60;tick(17501,{op:'buy',w:id,seq:3})
 assert.equal(p.money,0);assert.equal(p.items[0].type,8)
 const arrival=Math.ceil(p.items[0].at-E)
 tick(arrival+1000)
 assert(p.seen[8]);assert.equal(p.cash[0],30)
 p.x=rules().px(0);p.z=rules().pz(0)
 tick(arrival+1010);assert.equal(p.money,30)
 assert.deepEqual([0,1,2,4,7].map(mask=>payout({type:8,mask})),[30,42,42,42,66])
 console.log('OK: Urna Eletrônica, normal and ADM spawn, purchase, collection and marks')
}
{
 const g={players:Array(6).fill(null),taken:{}}
 const tick=(ms,m={},key='host')=>play(g,key,{active:true,...m},E+ms,false,key==='host')
 assert(!tick(0,command('event','tempestade',30),'guest').events.tempestade)
 tick(0,command('event','tempestade',30))
 const p=g.players[1]
 for(let j=0;j<8;j++)p.items[j]={at:E,arrived:true,type:j%2+9}
 let hits=0,miss=0
 for(let ms=800;ms<30000;ms+=2000){
  const b=tick(ms).events.tempestade.bolt
  assert.equal(b.t,E+ms)
  assert.deepEqual(tick(ms,{},'guest').events.tempestade.bolt,b)
  if(b.hit)hits++;else miss++
 }
 assert(hits&&miss)
 assert(p.items.some(it=>it.mask===8)&&p.items.some(it=>!it.mask))
 assert(!tick(30000).events.tempestade)
 tick(30001,command('event','tempestade',30))
 assert(!tick(30200,command('endEvent','tempestade')).events.tempestade)
 console.log('OK: lightning strikes, misses, shared state, permission, timeout and early stop')
}
for(const [type,price,rate,number] of [[9,9000,4500,33],[10,10000,5000,63]]){
 const game={players:Array(6).fill(null),taken:{}}
 const tick=(ms,m={})=>play(game,'buyer',{active:true,...m},E+ms,false,true)
 const id=tick(0,{op:'admin',cmd:'spawn',type,seq:1}).spawnedId
 const p=game.players[0],w=rules().lane(E+17500,game.special).find(w=>w.id===id)
 assert.equal(w.type,type)
 assert(natural.includes(type))
 p.x=w.pos;p.z=0;p.money=price
 tick(17500,{op:'buy',w:id,seq:2})
 assert.equal(p.money,0)
 const arrival=Math.ceil(p.items[0].at-E)
 tick(arrival+1000)
 assert(p.seen[type]);assert.equal(p.cash[0],rate)
 assert.equal(payout({type,mask:8}),rate*2.5)
 assert.equal(payout({type,mask:15}),rate*7)
}
console.log('OK: legendary spawns, purchases, income and stacked effects')
for(const [type,price,rate,number] of [[11,32,16,106],[12,44,22,110],[13,70,35,107]]){
 const game={players:Array(6).fill(null),taken:{}}
 const tick=(ms,m={})=>play(game,'collector',{active:true,...m},E+ms,false,true)
 const id=tick(0,{op:'admin',cmd:'spawn',type,seq:1}).spawnedId
 const p=game.players[0],w=rules().lane(E+17500,game.special).find(w=>w.id===id)
 assert.equal(w.type,type)
 assert(natural.includes(type))
 p.x=w.pos;p.z=0;p.money=price-1
 tick(17500,{op:'buy',w:id,seq:2})
 assert.equal(p.items[0],null)
 p.money=price;tick(17501,{op:'buy',w:id,seq:3})
 assert.equal(p.money,0);assert.equal(p.items[0].type,type)
 const arrival=Math.ceil(p.items[0].at-E)
 tick(arrival+1000)
 assert(p.seen[type]);assert.equal(p.cash[0],rate)
 p.x=rules().px(0);p.z=rules().pz(0)
 tick(arrival+1010);assert.equal(p.money,rate)
 assert.equal(payout({type,mask:8}),Math.round(rate*1.4))
}
console.log('OK: three new commons, natural and admin spawning, payment, delivery, collection and mutation')
for(const [type,price,rate,number] of [[14,600,300, 15], [15,1000,500, 25], [16,1500,750, 39], [17,6000,3000, 13], [18,8000,4000, 53], [19,10000,5000, 93]]){
 const game={players:Array(6).fill(null),taken:{}}
 const tick=(ms,m={})=>play(game,'collector',{active:true,...m},E+ms,false,true)
 const id=tick(0,{op:'admin',cmd:'spawn',type,seq:1}).spawnedId
 const p=game.players[0],w=rules().lane(E+17500,game.special).find(w=>w.id===id)
 assert.equal(w.type,type)
 assert(natural.includes(type))
 p.x=w.pos;p.z=0;p.money=price-1
 tick(17500,{op:'buy',w:id,seq:2})
 assert.equal(p.items[0],null)
 p.money=price;tick(17501,{op:'buy',w:id,seq:3})
 assert.equal(p.money,0);assert.equal(p.items[0].type,type)
 const arrival=Math.ceil(p.items[0].at-E)
 tick(arrival+1000)
 assert(p.seen[type]);assert.equal(p.cash[0],rate)
 p.x=rules().px(0);p.z=rules().pz(0)
 tick(arrival+1010);assert.equal(p.money,rate)
 assert.equal(payout({type,mask:8}),rate*(type<17?2:2.5))
}
console.log('OK: six new rare and legendary characters, natural and admin spawning, payment, delivery, collection and mutation')
for(const [type,price,rate,number] of [[20,36000,12000,57],[21,42000,14000,183],[22,300000,100000,399]]){
 const game={players:Array(6).fill(null),taken:{}}
 const tick=(ms,m={})=>play(game,'collector',{active:true,...m},E+ms,false,true)
 const id=tick(0,{op:'admin',cmd:'spawn',type,seq:1}).spawnedId
 const p=game.players[0],w=rules().lane(E+17500,game.special).find(w=>w.id===id)
 assert.equal(w.type,type)
 assert(natural.includes(type))
 p.x=w.pos;p.z=0;p.money=price-1
 tick(17500,{op:'buy',w:id,seq:2})
 assert.equal(p.items[0],null)
 p.money=price;tick(17501,{op:'buy',w:id,seq:3})
 assert.equal(p.money,0);assert.equal(p.items[0].type,type)
 const arrival=Math.ceil(p.items[0].at-E)
 tick(arrival+1000)
 assert(p.seen[type]);assert.equal(p.cash[0],rate)
 p.x=rules().px(0);p.z=rules().pz(0)
 tick(arrival+1010);assert.equal(p.money,rate)
 assert.equal(payout({type,mask:8}),rate*(type===22?3.5:3))
}
console.log('OK: Boleto, Galinha and Hexa, natural and admin spawning, payment, delivery, collection and mutation')
{
 const world={players:Array(6).fill(null),taken:{}}
 const step=(ms,m={},key='admin')=>play(world,key,{active:true,...m},E+ms,false,key==='admin')
 let serial=0
 const spawn=mask=>({op:'admin',cmd:'spawn',type:6,seq:++serial,mask})
 assert.equal(step(0,spawn(95),'guest').spawnedId,undefined)
 for(const n of [96,-1,1.5,'8'])assert.equal(step(0,spawn(n)).spawnedId,undefined)
 const ticket=step(0,spawn(95)).spawnedId
 assert.equal(step(1,{},'guest').tags[ticket],95)
 assert.equal(step(2,spawn(16)).tags[ticket+1],16)
 const p=world.players[1];p.x=0;p.z=0;p.money=100
 step(17400,{op:'buy',seq:++serial,w:ticket})
 const pet=p.items[0];assert.equal(pet.mask,95)
 assert.equal(payout(pet),232)
 const request=()=>({op:'sell',seq:++serial,slot:0,uid:pet.uid,mask:95,type:6})
 step(17500,request());assert(p.items[0])
 step(24000,request());assert(p.items[0])
 p.x=rules().px(0);p.z=rules().S(p.id)*(rules().pz(0)+1.38)
 step(24000,{...request(),uid:'expired'});assert(p.items[0])
 step(24000,{...request(),mask:0});assert(p.items[0])
 pet.held=0;step(24000,request());assert(p.items[0]);delete pet.held
 for(let j=1;j<8;j++)p.items[j]={type:2,arrived:true,at:E+24000}
 const balance=p.money+p.cash[0]+14,deal=request()
 step(24000,deal);assert.equal(p.money,balance);assert(!p.items[0]);assert.equal(p.cash[0],0)
 assert(p.seen[6]);step(24001,deal);assert.equal(p.money,balance)
 step(25001,request());assert.equal(p.money,balance);assert.equal(p.cash[0],0)
 for(const [i,v] of [10,15,20,50,100,150].entries())assert.equal(payout({type:1,mask:i*16}),v)
 console.log('OK: custom spawns, combined mutations, sale eligibility, full base, stale confirmation and single payment')
}

import {gameSync,account} from './worker/accounts.mjs'
{
 db.exec(fs.readFileSync('drizzle/0003_mixed_hemingway.sql','utf8'))
 db.exec('DELETE FROM arena')
 const request=(path,data)=>new Request('https://example.org/'+path,{method:'POST',headers:{'content-type':'application/json',origin:'https://example.org'},body:JSON.stringify(data)})
 const password=crypto.randomUUID()
 const move=(key,extra={})=>gameSync(request('sync',{key,active:true,...extra}),adapter)
 const browser='br.'+crypto.randomUUID(),other='br.'+crypto.randomUUID()
 assert.equal((await move(crypto.randomUUID())).status,401)
 assert.equal((await account(request('conta',{mode:'create',name:'Teste',password}),adapter)).status,400)
 const pair=await Promise.all([move(browser),move(browser)])
 const first=await pair[0].json()
 assert.equal((await pair[1].json()).id,first.id)
 assert.equal(first.admin,false)
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM game_accounts").get().n,1)
 const state=JSON.parse(db.prepare('SELECT data FROM arena').get().data)
 const p=state.players[first.id]
 p.money=453;p.cash[0]=900;p.seen[23]=true;p.items[0]={type:23,uid:crypto.randomUUID(),mask:128,at:Date.now(),arrived:true}
 db.prepare('INSERT INTO inventory(owner) VALUES(?)').run(p.key)
 db.prepare('UPDATE arena SET data=?').run(JSON.stringify(state))
 await move(browser,{away:true})
 const immediate=await (await move(browser)).json()
 assert.equal(immediate.players[immediate.id].money,453)
 const expanded=JSON.parse(db.prepare('SELECT data FROM arena').get().data)
 const upgraded=expanded.players[first.id]
 assert.equal(upgraded.items.length,12)
 upgraded.items[0].type=0
 upgraded.items[11]={type:1,mask:0,uid:crypto.randomUUID(),arrived:true,at:Date.now()}
 upgraded.last-=40000
 db.prepare('UPDATE arena SET data=?').run(JSON.stringify(expanded))
 const fresh=await (await move(other,{owner:p.key,money:9999})).json()
 assert.equal(fresh.players[fresh.id].money,10)
 assert(!fresh.players[fresh.id].bat)
 const restored=await (await move(browser)).json()
 const back=restored.players[restored.id]
 assert.equal(back.money,453);assert.equal(back.items[0].mask,128);assert(back.bat)
 assert.equal(back.items.length,12);assert.equal(back.items[11].type,1);assert.equal(back.cash[0],900);assert(back.seen[23])
 assert(!JSON.stringify(restored).includes(browser))
 const {scryptSync}=await import('node:crypto')
 const salt=crypto.randomUUID()
 const verifier=scryptSync(password,salt,32,{N:16384,r:8,p:5}).toString('hex')
 db.prepare('INSERT INTO game_accounts(name,player,salt,verifier,ticket,expires,progress) VALUES(?,?,?,?,?,?,?)').run('craque',crypto.randomUUID(),salt,verifier,crypto.randomUUID(),0,JSON.stringify({money:714,cash:p.cash,items:p.items,seen:p.seen}))
 const restore=pw=>account(request('conta',{mode:'restore',name:'Craque',password:pw}),adapter)
 assert.equal((await restore(crypto.randomUUID())).status,401)
 const old=await (await restore(password)).json()
 const recovered=await (await move(old.ticket)).json()
 assert.equal(recovered.players[recovered.id].money,714)
 assert.equal((await (await move(browser)).json()).players[restored.id].money,453)
 console.log('OK: automatic browser save, concurrent entry, rejoin, isolated profiles, OG, mutations, inventory, optional recovery')

}
{
 const g={players:Array(6).fill(null),taken:{}}
 const step=(ms,m={},key='host')=>play(g,key,{active:true,...m},E+ms,false,key==='host')
 const start=()=>command('event','invertido',30)
 assert(!step(0,start(),'guest').events.invertido)
 step(0,start())
 let hits=0,misses=0
 for(let t=800;t<15000;t+=2000){
  const b=step(t).events.invertido.bolt
  assert.deepEqual(step(t,{},'guest').events.invertido.bolt,b)
  if(b.hit){hits++;assert(g.tags[b.id]&128)}else misses++
 }
 assert(hits&&misses)
 assert.equal(step(14999).portals.length,0)
 const mid=step(15000)
 assert.equal(mid.portals.length,1)
 const ticket=mid.portals[0].ticket
 assert.equal(ticket*2500,E+15000)
 assert.equal(step(15001,{},'guest').special[ticket],23)
 assert.equal(rules().lane(E+15000,mid.special)[0].pos,-23)
 const p=g.players[1];p.money=540000;p.x=-22;p.z=0
 step(15050,{op:'buy',w:ticket,seq:++sequence})
 assert.equal(p.money,0);assert.equal(p.items[0].type,23)
 assert.equal(payout(p.items[0]),90000)
 assert.equal(payout({type:23,mask:128}),360000)
 assert.equal(payout({type:1,mask:145}),4*payout({type:1,mask:17}))
 assert.equal(step(20100).portals.length,0)
 assert(!step(30000).events.invertido)
 assert.equal(Object.values(g.special).filter(i=>i===23).length,1)
 step(30001,start());step(31000,command('endEvent','invertido'))
 assert.equal(step(46000).portals.length,0)
 console.log('OK: Mundo Invertido, shared portal, hits and misses, OG purchase, 4x, expiry and cancellation')
}

for(const [type,price,rate,number] of [[24,50,25,114],[25,900,450,127],[26,1400,700,143],[27,7000,3500,189]]){
 const game={players:Array(6).fill(null),taken:{}}
 const tick=(ms,m={})=>play(game,'collector',{active:true,...m},E+ms,false,true)
 const id=tick(0,{op:'admin',cmd:'spawn',type,seq:1}).spawnedId
 const p=game.players[0],w=rules().lane(E+17500,game.special).find(w=>w.id===id)
 assert.equal(w.type,type)
 assert(natural.includes(type))
 p.x=w.pos;p.z=0;p.money=price-1
 tick(17500,{op:'buy',w:id,seq:2})
 assert.equal(p.items[0],null)
 p.money=price;tick(17501,{op:'buy',w:id,seq:3})
 assert.equal(p.money,0);assert.equal(p.items[0].type,type)
 const arrival=Math.ceil(p.items[0].at-E)
 tick(arrival+1000)
 assert(p.seen[type]);assert.equal(p.cash[0],rate)
 p.x=rules().px(0);p.z=rules().pz(0)
 tick(arrival+1010);assert.equal(p.money,rate)
 assert.equal(payout({type,mask:8}),rate*(type===24?1.4:type===27?2.5:2))
}
console.log('OK: Cadeira, Carrinho, Carro do Ovo, Moto do Gás, natural and admin spawning, purchase, delivery, collection, bonus')
{
 const g={players:Array(6).fill(null),taken:{}}
 let ms=0,serial=0
 const step=(id,m={})=>play(g,String(id),{active:true,seq:++serial,...m},E+ms++,false,id===0)
 step(0);step(1)
 const [a,b]=g.players
 for(const q of [a,b])q.items[0]={type:q.id,uid:crypto.randomUUID(),mask:q.id?256:0,arrived:true,at:E}
 const give={uid:a.items[0].uid,mask:0},want={uid:b.items[0].uid,mask:256}
 const offer=()=>step(0,{op:'offer',give,want,to:1}).deal.token
 let token=offer()
 assert.equal(step(1).deal.token,token)
 step(0,{op:'accept',token});assert.equal(a.items[0].type,0)
 step(1,{op:'cancel',token});assert(!step(0).deal)
 function wait(){for(let i=0;i<3;i++){ms+=2200;step(0);step(1)}}
 wait();token=offer();step(1,{away:true});assert(!step(0).deal)
 wait();token=offer();a.items[0].mask=8;step(1,{op:'accept',token});assert.equal(a.items[0].type,0);a.items[0].mask=0
 wait();token=offer();const bank=a.cash[0];step(1,{op:'accept',token});step(1,{op:'accept',token})
 assert.equal(a.items[0].uid,want.uid);assert.equal(a.items[0].mask,256);assert.equal(a.cash[0],bank);assert.equal(b.items[0].uid,give.uid)
 assert(!step(1,command('event','carnaval',30)).events.carnaval)
 const start=ms;step(0,command('event','carnaval',30))
 let hits=0
 for(let i=0;i<15;i++){ms=start+801+i*2000;const ev=step(0).events.carnaval;assert.deepEqual(step(1).events.carnaval.bolt,ev.bolt);if(ev.bolt.hit)hits++}
 assert(hits>0);assert.equal(payout({type:1,mask:256}),30);assert.equal(payout({type:1,mask:384}),120)
 ms=start+30000;assert(!step(0).events.carnaval)
 console.log('OK: offers, cancellation, disconnect, changed pet, acceptance, replay, Carnaval and stacking')
}
for(const kind of ['natal','pix','chinelo','invertido'])for(const reward of [false,true]){
 const g={players:Array(6).fill(null),taken:{}}
 const tick=(ms,m={},key='host')=>play(g,key,{active:true,...m},E+ms,false,key==='host')
 const start={...command('event',kind,20),reward}
 assert(!tick(0,start,'guest').events[kind])
 assert.equal(tick(0,start).events[kind].reward,reward)
 let hits=0
 for(let i=800;i<20000;i+=2000){
  const r=tick(i)
  if(r.events.natal?.bolt?.hit)hits++
  if(kind==='natal')assert(!r.portals.length)
 }
 const end=tick(20000)
 assert.equal(Object.values(end.special).includes({natal:28,pix:5,chinelo:2,invertido:23}[kind]),reward)
 if(!reward)assert.equal(end.portals.length,0)
 if(kind!=='natal')continue
 assert(hits>0&&Object.values(end.tags).some(m=>m&512))
 if(!reward)continue
 const portal=end.portals[0]
 assert.equal(portal.kind,'natal')
 assert.equal(tick(20001,{},'guest').portals[0].ticket,portal.ticket)
 const at=portal.ticket*2500-E,p=g.players[1]
 assert.equal(rules().lane(E+at,end.special)[0].type,28)
 p.money=900000;p.x=-22;p.z=0
 tick(at,{op:'buy',w:portal.ticket,seq:++sequence})
 assert.equal(p.money,0);assert.equal(p.items[0].type,28)
 assert.equal(payout(p.items[0]),150000)
 assert.equal(payout({type:28,mask:512}),900000)
 assert.equal(payout({type:28,mask:768}),2700000)
}
console.log('OK: optional rewards on all four events, snow mutation, Santa purchase and stacking')
{
 const g={players:Array(6).fill(null),taken:{}}
 const call=(k,ms,op={},admin=k==='boss')=>play(g,k,{active:true,...op},E+ms,false,admin)
 call('boss',0);call('a',1);call('b',2)
 const ticket=call('boss',3).players[1].giftTarget
 assert(ticket);assert(!call('a',4).players[1].giftTarget)
 const gift={op:'admin',cmd:'gift',amount:4321,seq:1,to:1,ticket}
 call('boss',5,gift);call('boss',6,gift)
 assert.match(call('a',7).msg,/4.321/)
 for(const [i,amount] of [0,-5,1.3,'10',Number.MAX_SAFE_INTEGER].entries())call('boss',8+i,{...gift,seq:2+i,amount})
 call('b',14,gift)
 assert.deepEqual(g.players.slice(0,3).map(p=>p.money),[10,4331,10])
 call('boss',23000);call('new',31000)
 call('boss',31001,{...gift,seq:10})
 assert.equal(g.players[1].money,10)
 console.log('OK: gifts, target, amount, permissions, retries and replacement')
}

{
 const game={players:Array(6).fill(null),taken:{}}
 const tick=(ms,m={})=>play(game,'casas',{active:true,...m},E+ms,false,true)
 const id=tick(0,{op:'admin',cmd:'spawn',type:29,seq:1}).spawnedId
 const p=game.players[0],w=rules().lane(E+17500,game.special).find(w=>w.id===id)
 assert.equal(w.type,29)
 assert(natural.includes(29))
 p.x=w.pos;p.z=0;p.money=104999
 tick(17500,{op:'buy',w:id,seq:2})
 assert.equal(p.items[0],null)
 p.money=105000;tick(17501,{op:'buy',w:id,seq:3})
 assert.equal(p.money,0);assert.equal(p.items[0].type,29)
 const arrival=Math.ceil(p.items[0].at-E)
 tick(arrival+1000)
 assert(p.seen[29]);assert.equal(p.cash[0],35000)
 p.x=rules().px(0);p.z=rules().pz(0)
 tick(arrival+1010);assert.equal(p.money,35000)
 assert.equal(payout({type:29,mask:512}),210000)
 assert.equal(natural.filter(i=>i===29).length,20)
 console.log('OK: LOS CASAS')
}
{
 const game={players:Array(6).fill(null),taken:{}}
 const tick=(ms,m={},key='a')=>play(game,key,{active:true,...m},E+ms,false,key==='a')
 const id=tick(0,{op:'admin',cmd:'spawn',type:30,seq:1}).spawnedId
 const p=game.players[0],w=rules().lane(E+17500,game.special).find(w=>w.id===id)
 assert.equal(w.type,30);assert(natural.includes(30))
 p.x=w.pos;p.z=0;p.money=1200
 tick(17500,{op:'buy',w:id,seq:2})
 assert.equal(p.money,0);assert.equal(p.items[0].type,30)
 const arrival=Math.ceil(p.items[0].at-E)
 tick(arrival+1000);assert(p.seen[30]);assert.equal(p.cash[0],600)
 p.x=rules().px(0);p.z=rules().pz(0)
 tick(arrival+1010);assert.equal(p.money,600)
 assert.equal(payout({type:30,mask:1024}),2400)
 assert.equal(payout({type:30,mask:1536}),14400)
 const start=arrival+2000
 assert(!tick(start,command('event','baile',30),'b').events.baile)
 tick(start,command('event','baile',30))
 let hits=0
 for(let i=801;i<30000;i+=2000){
 const ev=tick(start+i).events.baile
 assert.deepEqual(tick(start+i,{},'b').events.baile.bolt,ev.bolt)
 if(ev.bolt.hit)hits++
 }
 assert(hits>0&&hits<15)
 assert(Object.values(game.tags).some(m=>m&1024))
 assert(!tick(start+30000).events.baile)
 console.log('OK: Caixa, Neon, event sync, permissions, expiry')
}
{
 const game={players:Array(6).fill(null),taken:{}}
 let serial=0
 const step=(ms,m={},who='local')=>play(game,who,{active:true,seq:++serial,...m},E+ms)
 step(0);const p=game.players[0],r=rules()
 const pet=type=>({type,uid:crypto.randomUUID(),arrived:true,at:E})
 p.money=999999;p.items[0]=pet(23)
 step(1);assert.equal(p.items.length,8)
 p.items[1]={...pet(10),mask:16*2};step(2);assert.equal(p.items.length,10)
 p.items[0]=pet(28);step(3);assert.equal(p.items.length,12)
 p.items.fill(null);step(4);assert.equal(p.items.length,12)
 p.items[8]=pet(0);p.cash[8]=123
 p.x=r.px(8);p.z=r.pz(8);step(10)
 assert.equal(p.cash[8],123)
 r.move(p,8,p.z,game.players,E+11);assert(p.x<5.4&&!p.upper)
 p.x=7;p.z=5;r.move(p,7,12,game.players,E+12);r.move(p,4,12,game.players,E+12);step(12);assert(p.upper)
 p.x=r.px(8);p.z=r.pz(8);step(13);assert.equal(p.cash[8],0)
 p.z=9.9;p.x=0;const locked=p.lock;p.cool=0;step(14);assert.equal(p.lock,locked)
 p.z=12;r.move(p,7,12,game.players,E+15);assert(!p.upper);r.move(p,7,5,game.players,E+15);p.x=0
 p.lock=E+16;p.z=9.9;step(16);assert(p.lock>locked)
 p.items[0]=pet(23);p.items[1]=pet(9)
 for(let j=2;j<8;j++)p.items[j]=pet(0)
 const w=r.lane(E+200).find(w=>Math.abs(w.pos)<3)
 p.x=w.pos;p.z=0;step(200,{op:'buy',w:w.id});assert(p.items[9])
 p.items.fill(null);step(23000);assert.equal(game.players[0].items.length,12)
 console.log('OK: 8/10/12, unlocks retained, stairs, upper collection, gate isolation and purchase')
}
{
const E=Date.now(),r=rules(),P=Array.from({length:6},(_,id)=>({id,items:Array(10),lock:E+5000}))
for(let i=0;i<6;i++){const B=r.X(i),s=r.S(i),gap=B+7*r.stairSide(i)
 assert(r.stairs(gap,s*8,P)&&!r.stairs(2*B-gap,s*8,[...P].map((q,j)=>j===i?q:null)))
for(const visitor of [false,true]){
 const q={id:visitor?(i+1)%6:i,x:gap,z:s*5}
 r.move(q,gap,s*8.5,P,E);assert(Math.abs(r.height(q.x,q.z,q.upper,P)-1.98)<.05)
 r.move(q,gap,s*12,P,E);r.move(q,B,s*12,P,E)
 if(visitor){assert(!q.upper);r.move(q,B,s*12,P,E+6000)}
 assert(q.upper)
 r.move(q,B,s*8,P,E);r.move(q,gap,s*8,P,E);assert(Math.abs(q.x-B)<5.4)
 r.move(q,q.x,s*12,P,E);r.move(q,gap,s*12,P,E);if(visitor){assert(q.upper);r.move(q,gap,s*12,P,E+5000)}assert(!q.upper);r.move(q,gap,s*4,P,E);assert(Math.abs(q.z)<5)
}}
console.log('OK: six stair approaches, walls, locks and exit')
}
{
 const game={players:Array(6).fill(null),taken:{}}
 const tick=(ms,m={},key='a')=>play(game,key,{active:true,...m},E+ms,false,key==='a')
 const id=tick(0,{op:'admin',cmd:'spawn',type:31,seq:1}).spawnedId
 const p=game.players[0],w=rules().lane(E+17500,game.special).find(w=>w.id===id)
 assert.equal(w.type,31);assert(natural.includes(31))
 p.x=w.pos;p.z=0;p.money=48000
 tick(17500,{op:'buy',w:id,seq:2})
 assert.equal(p.money,0);assert.equal(p.items[0].type,31)
 const arrival=Math.ceil(p.items[0].at-E)
 tick(arrival+1000);assert(p.seen[31]);assert.equal(p.cash[0],16000)
 p.x=rules().px(0);p.z=rules().pz(0)
 tick(arrival+1010);assert.equal(p.money,16000)
 assert.equal(payout({type:31,mask:1}),48000);console.log('OK: Passa, Passa, Passa')}
for(const [types,seconds] of [[[23],15],[[23,10,10],50],[[28],50],[[28,22],100],[[35],100]]){
 const state={players:Array(6).fill(null),taken:{}}
 const items=Array.from({length:8},(_,i)=>i<types.length?{type:types[i],uid:crypto.randomUUID()}:null)
 play(state,'player',{active:true},E,false,false,{items})
 const p=state.players[0]
 assert.equal(p.lock-E,seconds*1000)
 p.z=9.9;p.x=0
 const now=E+1000;p.cool=now;p.lock=now
 play(state,'player',{active:true},now)
 assert.equal(p.lock-now,seconds*1000)
 assert.equal(p.cool-p.lock,0)
}
console.log('OK: income-based lock on join and button')
{
 const game={players:Array(6).fill(null),taken:{}}
 const tick=(ms,m={},key='a')=>play(game,key,{active:true,...m},E+ms,false,key==='a')
 const id=tick(0,{op:'admin',cmd:'spawn',type:32,seq:1}).spawnedId
 const p=game.players[0],w=rules().lane(E+17500,game.special).find(w=>w.id===id)
 assert.equal(w.type,32);assert(natural.includes(32))
 p.x=w.pos;p.z=0;p.money=135000
 tick(17500,{op:'buy',w:id,seq:2})
 assert.equal(p.money,0);assert.equal(p.items[0].type,32)
 const arrival=Math.ceil(p.items[0].at-E)
 tick(arrival+1000);assert(p.seen[32]);assert.equal(p.cash[0],45000)
 p.x=rules().px(0);p.z=rules().pz(0)
 tick(arrival+1010);assert.equal(p.money,45000)
 assert.equal(payout({type:32,mask:1}),157500)
}
{
 const r=rules(),P=Array.from({length:6},(_,id)=>({id,items:Array(22),lock:E+5000}))
 for(const {id} of P){
  const b=r.X(id),s=r.S(id),k=r.stairSide(id),p={x:b+7*k,z:5*s,id}
  const walk=(u,v)=>r.move(p,b+u*k,v*s,P,E)
  walk(7,12);walk(0,12);assert.equal(r.height(p.x,p.z,p.upper,P).toFixed(2),'5.94')
  walk(0,9);assert(Math.abs(p.z)>11.6)
  walk(-4.6,12);walk(-4.6,8);walk(4,8);assert.equal(p.upper,2)
  walk(4,12);assert(Math.abs(p.z)<11.65)
  walk(-4.6,10);walk(-4.6,12);walk(7,12);walk(7,5);assert(!p.upper)
 }
 const game={players:Array(6).fill(null),taken:{}}
 const tick=n=>play(game,'a',{active:true},E+n)
 tick(0);const p=game.players[0],pet=()=>({type:35,arrived:true,uid:crypto.randomUUID(),at:E})
 p.items[0]=pet();tick(1);assert.equal(p.items.length,12)
 p.items[1]=pet();tick(2);assert.equal(p.items.length,17)
 p.items[2]=pet();p.items[3]=pet();tick(3);assert.equal(p.items.length,22)
 p.items.fill(null);tick(4);assert.equal(p.cash.length,22)
 for(let j=12;j<22;j++){
  p.x=r.px(j);p.z=r.pz(j);p.upper=true;p.cash[j]=99;tick(j*2);assert.equal(p.cash[j],99)
  p.upper=2;tick(j*2+1);assert.equal(p.cash[j],0)
 }
 console.log('OK: Los Motos, 6 stairs, 17/22, isolated pads')
}
{
 const counts=Array(6).fill(0)
 for(let i=0;i<1000;i++)counts[xmasPrize(i)]++
 assert.deepEqual(counts,[300,250,150,40,2,258])
 const rand=Math.random
 try{
 for(const [j,n] of [0,300,550,700,740,742].entries()){
 const game={players:Array(6).fill(null),taken:{}}
 let seq=0
 const spin=()=>play(game,'a',{active:true,op:'spin',seq:++seq},E)
 spin();const p=game.players[0];assert(!p.xmas)
 p.x=22;p.z=4
 Math.random=()=>n/1000
 spin();assert.equal(p.xmas.prize,j)
 const after=p.money
 spin();assert.equal(p.xmas.seq,2);assert.equal(p.money,after)
 assert.equal(after,[10010,50010,10,10,10,10][j])
 if(j===2||j===4)assert.equal(payout(p.items[0]),j===2?900:150000)
 if(j===3){
 play(game,'a',{op:'glove',seq:4},E)
 assert.equal(p.equip,'glove')
 play(game,'b',{active:true},E)
 const b=game.players[1];b.x=21;b.z=4
 play(game,'a',{op:'hit',seq:5},E)
 assert(b.down>E)
 }
 }
 }finally{Math.random=rand}
 console.log('OK: Christmas daily gift, all outcomes, glove')
}
{
 const state={players:Array(6).fill(null),taken:{}}
 const tick=m=>play(state,'mix',{active:true,...m},E)
 tick({});const p=state.players[0]
 const parts=Array.from({length:4},(_,j)=>{
  p.cash[j]=100
  p.items[j]={type:4,uid:crypto.randomUUID(),mask:j===0?512:0,arrived:true,at:E}
  return {uid:p.items[j].uid,mask:p.items[j].mask}
 })
 const run=(seq,refs=parts,effect=512)=>tick({op:'fuse',seq,parts:refs,output:34,effect})
 run(1);assert.equal(p.money,10)
 p.x=22;p.z=-4
 run(2,Array(4).fill(parts[0]));run(3,parts,0);assert.equal(p.money,10)
 assert.equal(p.items.filter(Boolean).length,4)
 run(4);run(5)
 assert.equal(p.money,410);assert.equal(p.items.filter(Boolean).length,1)
 assert.equal(p.items[0].type,34);assert.equal(payout(p.items[0]),330000)
 assert(p.seen[34]);assert.equal(payout({type:34}),55000)
 console.log('OK: fusion, distance, duplicate, preview, cash, mutation and retry')
}
{
 const r=rules()
 const run=Array.from({length:30000},(_,i)=>r.laneType(i))
 assert.deepEqual(run.flatMap((type,i)=>type===35?[i]:[]),[5200, 15200, 25200])
 for(const [type,price,rate] of [[35,1500000,250000],[36,210000,70000],[37,60000,20000]]){
  assert(run.includes(type))
  const game={players:Array(6).fill(null),taken:{}}
  const tick=(ms,m={})=>play(game,'a',{active:true,...m},E+ms,false,true)
  const id=tick(0,{op:'admin',cmd:'spawn',type,seq:1}).spawnedId
  const p=game.players[0],w=r.lane(E+17500,game.special).find(w=>w.id===id)
  assert.equal(w.type,type)
  p.x=w.pos;p.z=0;p.money=price
  tick(17500,{op:'buy',w:id,seq:2})
  assert.equal(p.money,0);assert.equal(p.items[0].type,type)
  const arrival=Math.ceil(p.items[0].at-E)
  tick(arrival+1000);assert(p.seen[type]);assert.equal(p.cash[0],rate)
  p.x=r.px(0);p.z=r.pz(0);tick(arrival+1010);assert.equal(p.money,rate)
 }
 console.log('OK: 30000 departures, OG, Supreme, God, admin, purchase, delivery and cash')
}
{
 const scene={players:Array(6).fill(null),taken:{}}
 for(const name of ['a','b','c','d'])play(scene,name,{active:true},E)
 const [a,b,c,d]=scene.players
 for(const p of scene.players.filter(Boolean)){p.x=0;p.z=0}
 a.bat=a.equip=true;b.z=-.6;c.z=2;d.x=1
 const hit=(ms,seq)=>play(scene,'a',{op:'hit',a:0,x:0,z:0,seq},E+ms)
 const res=hit(1,1)
 assert.equal(res.players[2].down,E+2201)
 assert(!b.down&&!d.down)
 c.z=3.5;hit(1900,2);assert(!b.down&&!d.down)
 b.z=1.2;hit(3800,3);assert.equal(b.down,E+6000)
 console.log('OK: immediate forward bat, back and side excluded, reach')
}
{
 const html=fs.readFileSync('worker/game.html','utf8')
 const grades=html.match(/const grades=\[(.*?)\]/)[1].replaceAll("'","").split(',')
 const catalog=[...html.matchAll(/cost:(\d+),rate:(\d+),draw:/g)]
 const caps={comum:900,raro:900,'lendário':5000,god:40000,supreme:100000,og:Infinity}
 assert.equal(catalog.length,grades.length)
 for(const [type,[,cost,income]] of catalog.entries()){
  const grade=grades[type],rate=Number(income),price=Number(cost)
  assert(rate<=caps[grade]&&rate>0)
  assert.equal(price,rate*(grade==='og'?6:['god','supreme'].includes(grade)?3:2))
  assert.equal(payout({type}),rate)
  const game={players:Array(6).fill(null),taken:{}}
  const tick=(ms,m={})=>play(game,'a',{active:true,...m},E+ms,false,true)
  const id=tick(0,{op:'admin',cmd:'spawn',type,seq:1}).spawnedId
  const p=game.players[0],w=rules().lane(E+17500,game.special).find(w=>w.id===id)
  p.x=w.pos;p.z=0;p.money=price-1
  tick(17500,{op:'buy',w:id,seq:2});assert(!p.items[0])
  p.money=price;tick(17501,{op:'buy',w:id,seq:3});assert.equal(p.money,0)
  const pet=p.items[0],arrival=Math.ceil(pet.at-E)
  p.x=rules().px(0);p.z=rules().pz(0)+1.38
  tick(arrival+1000,{op:'sell',type,uid:pet.uid,slot:0,mask:0,seq:4})
  assert.equal(p.money,rate+Math.floor(price/2))
 }
 assert.equal(payout({type:10,mask:512}),30000)
 console.log('OK: catalog, base caps, purchase, income, resale and mutation',catalog.length)
}
{
 const state={players:Array(6).fill(null),taken:{}},start=E+321
 const go=(ms,m={},key='adm')=>play(state,key,{active:true,...m},start+ms,false,key==='adm')
 const event=()=>command('event','gigante',191)
 assert(!go(0,event(),'visitor').events.gigante)
 assert.equal(go(0,event()).msg,"")
 for(let ms=0;ms<11000;ms+=250){
  const data=go(ms,{},'visitor')
  const walkers=rules().lane(start+ms,data.special,data.events.gigante).filter(w=>!data.taken[w.id])
  assert(walkers.every(w=>w.id*2500<start))
  if(ms>=5000)assert(walkers.every(w=>w.pos-(-23+23*(ms-5000)/6000)>7))
 }
 assert(!go(10999).events.baile)
 const scene=go(11000)
 const nine=Object.values(scene.events).filter(e=>e.reward===false)
 assert.equal(nine.length,9)
 assert(nine.every(e=>e.end-e.start===180000))
 for(let ms=12000;ms<=191000;ms+=1000){
  const data=go(ms)
  assert.equal(data.portals.length,0);assert.equal(Object.keys(data.special).length,0)
  assert(rules().lane(start+ms,data.special,data.events.gigante).some(w=>!data.taken[w.id]))
 }
 assert.deepEqual(state.events,{})
 go(201000,event());go(202000,command('endEvent','gigante',0))
 assert(!state.taken[Math.ceil((start+202000)/2500)])
 console.log('OK: giant admin, spawn gap, nine events, no rewards, expiration and stop')
}
{
 const g={players:Array(6).fill(null),taken:{}}
 const step=(t,m={},key='boss')=>play(g,key,{active:true,...m},E+t,false,key==='boss')
 const begin=()=>command('event','buraco',30)
 assert(!step(0,begin(),'visitor').events.buraco)
 const e=step(0,begin()).events.buraco
 assert.equal(e.drops.length,6)
 const god=d=>[4,5,20,21,31,37].includes(d.type)
 assert.equal(e.drops.filter(god).length,4)
 assert.equal(e.drops.filter(d=>[7,22,29,32,34,36].includes(d.type)).length,2)
 assert.equal(e.absorbed.length,rules().lane(E).length)
 assert(rules().lane(E+2999).every(w=>g.taken[w.id]))
 const [a,b]=g.players,d=e.drops[0]
 const grab=()=>({op:'grabGod',index:0,start:E,seq:++sequence})
 for(const p of [a,b]){p.x=d.x;p.z=d.z}
 step(2999,grab());assert(!b.items[0])
 step(3000,grab(),'visitor');assert.equal(a.items[0].type,d.type);assert.equal(a.money,10)
 step(3001,grab());assert(!b.items[0])
 const index=e.drops.findIndex(v=>v&&god(v)!==god(d)),other=e.drops[index]
 b.x=other.x;b.z=other.z
 step(3002,{...grab(),index});assert.equal(b.items[0].type,other.type);assert.equal(b.money,10)
 const left=e.drops.findIndex(Boolean)
 b.items.fill({type:0,arrived:true,at:E});step(3003,{...grab(),index:left});assert(e.drops[left])
 assert(!step(33000).events.buraco)
 assert.equal(step(33001,{...begin(),reward:false}).events.buraco.drops.length,0)
 assert(!step(33002,command('endEvent','buraco',0)).events.buraco)
 console.log('OK: black hole, 3s suction, 4 GODs and 2 Supreme, permission, claims and expiry')
}
{
 const R=rules()
 for(const size of [8,12,22]){
  const players=Array.from({length:6},(_,id)=>({id,items:Array(size),lock:E+50000}))
  const p={x:-7.35,z:4,id:4}
  R.move(p,p.x,19,players,E)
  assert(p.z>16&&p.z<17&&!p.upper)
  R.move(p,-8.9,p.z,players,E)
  assert.equal(R.height(p.x,p.z,p.upper,players),0)
  R.move(p,-7.35,p.z,players,E)
  R.move(p,p.x,4,players,E)
  assert(p.z<5&&!p.upper)
 }
 console.log('OK: museum entrance, case boundary and return with all base levels')
}
{
 const t=Math.floor(E/2500)*2500+1,r=rules()
 const s={players:Array(6).fill(null),taken:{}}
 const run=(ms,m={},user='admin')=>play(s,user,{active:true,...m},t+ms,false,user==='admin')
 assert(!run(0,command('event','tripla',60),'other').events.tripla)
 run(0,command('event','tripla',60))
 for(const n of [2,4,10,20]){
  const snap=run(n,command('event','sorte'+n,40))
  assert.deepEqual(Object.keys(snap.events).filter(k=>k.startsWith('sorte')),['sorte'+n])
 }
 const preview=run(50).special
 const snap=run(15000),rows=r.lane(t+15000,snap.special,null,snap.events.tripla)
 assert.equal(new Set(rows.map(w=>w.id)).size,rows.length)
 assert.equal(new Set(rows.map(w=>w.z)).size,3)
 const p=s.players[1];p.money=1e9
 for(const j of [1,2]){
  const w=rows.find(w=>w.id>=j*1e10&&w.id<(j+1)*1e10&&Math.abs(w.pos)<2)
  assert.equal(preview[Math.floor(t/2500)+1+j*1e10],snap.special[Math.floor(t/2500)+1+j*1e10])
  p.x=w.pos;p.z=w.z
  run(15000,{op:'buy',w:w.id,seq:++sequence})
  assert.equal(p.items[j-1].fromZ,w.z);assert.equal(p.items[j-1].type,w.type)
  assert(s.taken[w.id]);assert(!s.taken[w.id%1e10])
 }
 const hole=run(15000,command('event','buraco',10)).events.buraco
 assert.equal(hole.absorbed.length,rows.length-2)
 assert.equal(new Set(hole.absorbed.map(v=>v.z)).size,3)
 assert(!run(41000).events.sorte20)
 assert(!run(61000).events.tripla)
 assert(!Object.keys(s.taken).length)
 console.log('OK: triple lanes, permissions, luck replacement, side purchases, absorption, cleanup')
}
