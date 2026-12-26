const arena='https://arena-corintines-br.hollowmast1024.chatgpt.site',gate='https://arena-brasil-dono.hollowmast1024.chatgpt.site'
const encode=s=>new TextEncoder().encode(s)
function makeKey(secret){return crypto.subtle.importKey('raw',encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])}
function payload(kind,tag,expiry,mail){return encode(JSON.stringify(['arena-br-v1',arena,gate,kind,tag,expiry,mail]))}
async function issue(secret,kind,tag,mail){
const expiry=Date.now()+300000
const mac=await crypto.subtle.sign('HMAC',await makeKey(secret),payload(kind,tag,expiry,mail))
return tag+'.'+expiry+'.'+Array.from(new Uint8Array(mac),v=>v.toString(16).padStart(2,'0')).join('')
}
async function valid(secret,kind,proof,mail){
if(!secret||!mail||typeof proof!=='string'||!/^([0-9A-F]{20})\.\d{13}\.[a-f0-9]{64}$/.test(proof))return null
const [tag,expiry,mac]=proof.split('.')
if(+expiry<Date.now()||+expiry>Date.now()+301000)return null
const ok=await crypto.subtle.verify('HMAC',await makeKey(secret),Uint8Array.from(mac.match(/../g),x=>parseInt(x,16)),payload(kind,tag,+expiry,mail))
return ok?tag:null
}
function page(title,content,status=200){return new Response(`<!doctype html><html lang="pt-BR"><meta name="viewport" content="width=device-width, initial-scale=1"><meta charset="utf-8"><title>Arena Brasil • Acesso do dono</title>
<style>*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;background:radial-gradient(ellipse at top,#226c60,#062c36 65%);color:white;font:16px/1.55 system-ui}main{max-width:390px;margin:16px;padding:26px;background:#102a42;border:2px solid #ffffff36;border-radius:26px;box-shadow:0 12px 40px #0004}b{color:#ffde43;letter-spacing:2px;font-size:13px}h1{font-size:28px;line-height:1.13;margin:14px 0}p{color:#d9eaea}button,a{font:800 16px system-ui;cursor:pointer;width:100%;display:block;text-decoration:none;border:0;padding:15px;border-radius:14px;background:#ffdc40;text-align:center;color:#153445;box-shadow:0 4px #be8e10;margin-top:20px}</style><main><b>⚽ ARENA BRASIL</b><h1>${title}</h1>${content}</main></html>`,{status,headers:{'content-type':'text/html;charset=utf-8','cache-control':'private, no-store','referrer-policy':'origin','content-security-policy':"frame-ancestors 'none'; base-uri 'none'; default-src 'none'; style-src 'unsafe-inline'; form-action "+arena}})}
const retry=()=>page('Confirme sua conta','<p>Use a mesma conta do dono nos dois sites. A confirmação vale por cinco minutos.</p><a href="'+arena+'/ativar" target="_top">Tentar de novo</a>',403)
const success=()=>page('ADM ativado','<p>A coroa aparece quando você joga com esta conta.</p><a href="'+arena+'/">Abrir o jogo</a>')
export async function ownerPage(req,secret){
let mail=req.headers.get('oai-authenticated-user-email')
if(!req.headers.get('oai-authenticated-user-id')||!mail||!secret)return retry()
let tag=await valid(secret,'start',new URL(req.url).searchParams.get('ticket'),mail)
if(!tag)return retry()
let proof=await issue(secret,'confirm',tag,mail)
return page('Ativar meu ADM','<p>Você está na página privada do dono. Confirme para vincular o painel à sua conta da Arena Brasil.</p><form method="post" action="'+arena+'/ativar"><input type="hidden" name="proof" value="'+proof+'"><button>Ativar meu ADM</button></form>')
}
export async function activate(req,env,account){
let {tag,admin}=account,mail=req.headers.get('oai-authenticated-user-email')
if(admin)return success()
if(!tag||!mail)return page('Entrar na Arena','<p>Entre com a conta que criou o jogo.</p><a href="/signin-with-chatgpt?return_to=%2Fativar" target="_top">Entrar com ChatGPT</a>')
if(!env.ARENA_LINK||env.ARENA_ADMIN)return retry()
if(req.method==='GET'){
let ticket=await issue(env.ARENA_LINK,'start',tag,mail)
return page('Acesso do dono','<p>A confirmação será feita na página privada do dono do jogo.</p><a href="'+gate+'/?ticket='+ticket+'" target="_top">Confirmar minha conta</a>')}
if(req.method!=='POST'||req.headers.get('origin')!==gate||!req.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded'))return retry()
let proof=new URLSearchParams(await req.text()).get('proof')
if(await valid(env.ARENA_LINK,'confirm',proof,mail)!==tag)return retry()
const result=await env.DB.prepare('INSERT OR IGNORE INTO manager(id,tag) VALUES (1,?)').bind(tag).run()
return result.meta.changes?success():retry()
}
