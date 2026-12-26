export async function identity(request,allowed,db){
const uid=request.headers.get('oai-authenticated-user-id')
if(!uid||!request.headers.get('oai-authenticated-user-email'))return {admin:false,tag:null}
const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('arena-brasil/perfil/'+uid)))
const tag=Array.from(digest.slice(0,10),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase()
if(!allowed&&db)allowed=(await db.prepare("SELECT tag FROM manager WHERE id=1").first())?.tag
return {tag,admin:!!allowed&&tag===allowed}
}
export function profile({admin,tag}){
return new Response(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Meu perfil • Arena Brasil</title>
<style>body{background:#0b283a;color:white;font:17px/1.5 system-ui;display:grid;min-height:95vh;place-items:center}main{background:#123852;padding:24px;border:2px solid #447691;border-radius:24px;max-width:370px}b{color:#ffdf47}a,code{display:block;border-radius:12px;padding:12px;text-align:center;margin:14px 0;font-weight:bold}a{background:#95fcc9;color:#102438;text-decoration:none}code{background:#071e30;color:#ffd54f}</style>
<main><b>ARENA BRASIL</b><h1>Meu perfil</h1>${tag?`<p>Seu ID de jogador nesta arena</p><code>${tag}</code><p>${admin?'Seu painel ADM está ativo.':'Este ID identifica seu perfil. Ele não concede acesso à sua conta.'}</p>`:'<p>Entre para ver seu ID de jogador. Para jogar, basta voltar à arena.</p><a href="/signin-with-chatgpt?return_to=%2Fperfil" target="_top">Entrar com ChatGPT</a>'}<a href="/">Voltar ao jogo</a></main></html>`,{headers:{'content-type':'text/html;charset=utf-8','Cache-Control':'no-store'}})}
