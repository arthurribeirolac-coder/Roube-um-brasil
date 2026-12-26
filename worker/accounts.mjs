import {createHash,scryptSync,timingSafeEqual} from 'node:crypto'
import {Buffer} from 'node:buffer'
import {sync} from './arena.mjs'
const hash=x=>createHash('sha256').update(x).digest('hex')
const answer=(status,error)=>Response.json({error},{status,headers:{'cache-control':'no-store'}})
async function read(req){
 if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json'))return
 const origin=req.headers.get('origin')
 if(origin&&origin!==new URL(req.url).origin)return
 if(Number(req.headers.get('content-length'))>2048)return
 const raw=await req.text()
 if(raw.length<=1500)try{return JSON.parse(raw)}catch{}
}
export async function account(req,db){
 const m=await read(req)
 if(!m)return answer(400,'Pedido inválido')
 if(m.mode!=='restore'||typeof m.name!=='string'||typeof m.password!=='string')return answer(400,'Pedido inválido')
 const name=m.name.trim().normalize('NFKC').toLowerCase()
 if(!/^[\p{L}\p{N}_-]{3,20}$/u.test(name))return answer(400,'Use de 3 a 20 letras, números, _ ou - no nome.')
 if(m.password.length<8||m.password.length>128)return answer(400,'Use de 8 a 128 caracteres na senha.')
 const now=Date.now(),bucket=hash(req.headers.get('cf-connecting-ip')||name)
 const limit=await db.prepare('INSERT INTO game_attempts(bucket,hits,until) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN until<=? THEN 1 ELSE hits+1 END,until=CASE WHEN until<=? THEN excluded.until ELSE until END RETURNING hits').bind(bucket,now+60000,now,now).first()
 if(limit.hits>15)return answer(429,'Muitas tentativas. Espere um minuto.')
 if(Math.random()<.03)await db.prepare('DELETE FROM game_attempts WHERE until<?').bind(now).run()
 const row=await db.prepare('SELECT salt,verifier FROM game_accounts WHERE name=?').bind(name).first()
 const salt=row?.salt||crypto.randomUUID(),ticket=crypto.randomUUID(),expires=253402300799000
 const derived=scryptSync(m.password,salt,32,{N:16384,r:8,p:5})
  if(!row||!timingSafeEqual(derived,Buffer.from(row.verifier,'hex')))return answer(401,'Nome ou senha incorretos.')
  await db.prepare('UPDATE game_accounts SET ticket=?,expires=? WHERE name=?').bind(hash(ticket),expires,name).run()
 return Response.json({ticket},{headers:{'cache-control':'no-store'}})
}
export async function gameSync(req,db,allowed){
 const m=await read(req)
 if(typeof m?.key!=='string')return answer(401,'Perfil inválido')
 const ticket=hash(m.key)
 const lookup=()=>db.prepare('SELECT player FROM game_accounts WHERE ticket=? AND expires>?').bind(ticket,Date.now()).first()
 let row=await lookup()
 if(!row&&/^br\.[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(m.key)&&!m.away){
  // The browser keeps a random secret. Neither it nor its digest is a public player ID.
  const player=crypto.randomUUID()
  const created=await db.prepare("INSERT OR IGNORE INTO game_accounts(name,player,salt,verifier,ticket,expires) VALUES(?,?,'','',?,253402300799000)").bind('browser:'+ticket,player,ticket).run()
  row=created.meta.changes?{player}:await lookup()
  if(created.meta.changes&&typeof m.legacy==='string'&&/^[a-f0-9-]{36}$/.test(m.legacy)){
   await db.prepare('UPDATE inventory SET owner=? WHERE owner=? AND NOT EXISTS(SELECT 1 FROM game_accounts WHERE player=?)').bind(player,m.legacy,m.legacy).run()
  }
 }
 if(!row)return answer(401,'Perfil indisponível')
 m.key=m.owner=row.player
 const headers=new Headers(req.headers)
 headers.delete('content-length')
 return sync(new Request(req.url,{method:'POST',headers,body:JSON.stringify(m)}),db,allowed,true)
}
