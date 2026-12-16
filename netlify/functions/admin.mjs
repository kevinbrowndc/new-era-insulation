import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';

const base = '/admin/';
const transaction = '__Host-newera-google';
const session = '__Host-newera-admin';
const random = () => randomBytes(32).toString('base64url');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const header = {
  'Cache-Control':'private, no-store', 'X-Robots-Tag':'noindex, nofollow, noarchive',
  'Content-Type':'text/html; charset=utf-8', 'Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff', 'X-Frame-Options':'DENY',
  'Content-Security-Policy':"default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
};
const cookie = (name, value, maxAge) => name+'='+value+'; Path=/; Max-Age='+maxAge+'; HttpOnly; Secure; SameSite=Lax';
function response(body, status=200, options={}) {
  const headers = new Headers({...header,...options.headers});
  for (const c of options.cookies ?? []) headers.append('Set-Cookie', c);
  return new Response(body, {status, headers});
}
const redirect = (location, ...cookies) => response(null,303,{headers:{Location:location},cookies});
function seal(data, cfg) {
  const value = Buffer.from(JSON.stringify(data)).toString('base64url');
  return value+'.'+createHmac('sha256',cfg.secret).update(value).digest('base64url');
}
function read(req,name,purpose,cfg) {
  const raw = (req.headers.get('cookie') ?? '').split(';').map(v=>v.trim()).find(v=>v.startsWith(name+'='))?.slice(name.length+1);
  if (!raw || raw.length > 3500 || !/^[\w-]+\.[\w-]{43}$/.test(raw)) return null;
  try {
    const [value,sig] = raw.split('.');
    const expected = createHmac('sha256', cfg.secret).update(value).digest();
    if (!timingSafeEqual(Buffer.from(sig,'base64url'),expected)) return null;
    const data = JSON.parse(Buffer.from(value,'base64url').toString('utf8'));
    return data.purpose === purpose && Number.isSafeInteger(data.exp) && data.exp>Date.now() ? data : null;
  } catch { return null; }
}

export function page({user, error, preview=false}={}) {
  const controls = user ? '<form method="post" action="/admin/signout"><button type="submit">Sign out</button></form>' :
    preview ? '<button type="button" disabled>Continue with Google</button>' :
    '<a class="btn" href="/admin/signin">Continue with Google</a>';
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex, nofollow, noarchive"><title>Admin | New Era Insulation LLC</title><style>'
  + `
  *{box-sizing:border-box}body{margin:0;background:#0c0e21;color:#faf9fe;font:16px/1.55 Arial,sans-serif;min-height:100vh;min-height:100svh;display:grid;place-items:center;padding:24px;background:radial-gradient(ellipse at 10% 0%,#1d579055,transparent 58%),radial-gradient(ellipse at 95% 95%,#653b9066,transparent 70%),#0c0e21}
  main{width:min(100%,520px);background:#151832;border:1px solid #3b4160;border-radius:24px;overflow:hidden;box-shadow:0 24px 80px #070811aa}
  .photo{min-height:166px;background:linear-gradient(100deg,#0c0e21e8,#0c0e2144),url('/images/hero/rooftop-piping.webp') center 49%/cover;display:flex;align-items:center;padding:28px 32px}
  .brand{display:flex;align-items:center;gap:14px;font-weight:750}.brand img{width:54px;height:54px;flex:none}
  .card{padding:30px 32px 36px}.eyebrow{margin:0 0 9px;font-size:.72rem;font-weight:800;letter-spacing:.16em;text-transform:uppercase;color:#a8d7ff}h1{margin:0;font-size:clamp(1.75rem,6vw,2.5rem);line-height:1.12;letter-spacing:-.035em}
  p{margin:.85em 0;color:#d8daec}.notice{color:#ffe0b5}.actions{display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin-top:24px}.btn,button{font:inherit;font-weight:750;color:#0c1533;background:#c4e5ff;border:0;border-radius:10px;padding:12px 17px;text-decoration:none;cursor:pointer}button:disabled{cursor:default}.home{color:#cddcff;text-underline-offset:4px}a:focus-visible,button:focus-visible{outline:3px solid #db9ef3;outline-offset:4px}.empty{margin:20px 0 0;border:1px solid #424867;border-radius:12px;padding:14px 16px;color:#d8daec}
  @media(max-width:380px){body{padding:14px}.photo,.card{padding-left:19px;padding-right:19px}}
  `+'</style></head><body><main><header class="photo"><div class="brand"><img src="/images/new-era-logo.svg" alt=""><span>New Era Insulation LLC</span></div></header><section class="card"><p class="eyebrow">'+(preview?'Design preview · no sign-in':'Private workspace')+'</p><h1>'+(user?'New Era admin':'Admin sign-in')+'</h1>'
  +(user?'<p>Signed in as '+esc(user)+'.</p><div class="empty">No tools have been added yet.</div>':'<p>Use an approved Google account to access the New Era admin panel.</p>')
  +(error?'<p class="notice" role="status">'+esc(error)+'</p>':'')+'<div class="actions">'+controls+'<a class="home" href="/">Back to website</a></div></section></main></body></html>';
}
function settings(env) {
  const { NEW_ERA_GOOGLE_CLIENT_ID:id, NEW_ERA_GOOGLE_CLIENT_SECRET:clientSecret, NEW_ERA_ADMIN_SESSION_SECRET:secret, NEW_ERA_ADMIN_ORIGIN:origin, NEW_ERA_ADMIN_EMAILS:emails } = env;
  const allowed = new Set((emails??'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean));
  if (!id || !clientSecret || !secret || secret.length<43 || !origin || allowed.size!==2 || ![...allowed].every(x=>/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x))) return null;
  try {if (new URL(origin).origin!==origin || !origin.startsWith('https://')) return null;} catch {return null;}
  return {id,clientSecret,secret,origin,allowed};
}

export const createHandler = (env=process.env, makeClient=(id, secret, callback)=>new OAuth2Client(id, secret, callback)) => async req => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/,'');
  const signout = path==='/admin/signout';
  if (!['/admin','/admin/signin','/admin/callback','/admin/signout'].includes(path)) return response(null,404);
  if (req.method!==(signout?'POST':'GET')) return response(null,405,{headers:{Allow:signout?'POST':'GET'}});
  const cfg = settings(env);
  if (!cfg || url.origin!==cfg.origin) return response(page({error:'Sign-in isn’t available on this address.'}).replace('<a class="btn" href="/admin/signin">Continue with Google</a>',''),503);
  if (signout) {
    if (req.headers.get('origin')!==cfg.origin) return response(null,403);
    return redirect(base,cookie(session,'',0),cookie(transaction,'',0));
  }
  const client = makeClient(cfg.id,cfg.clientSecret,cfg.origin+'/admin/callback');
  if (path==='/admin/signin') {
    const state=random(), nonce=random(), verifier=random();
    const challenge=createHash('sha256').update(verifier).digest('base64url');
    const dest = new URL(client.generateAuthUrl({scope:['openid','email'],state,prompt:'select_account',code_challenge:challenge,code_challenge_method:'S256'}));
    dest.searchParams.set('nonce',nonce);
    return redirect(dest.href,cookie(transaction,seal({purpose:'oauth',state,nonce,verifier,exp:Date.now()+600000},cfg),600));
  }
  if (path==='/admin/callback') {
    const tx=read(req,transaction,'oauth',cfg), clear=cookie(transaction,'',0);
    const bad=()=>redirect(base+'?status=retry',clear);
    if (!tx || tx.state!==url.searchParams.get('state') || !url.searchParams.get('code') || url.searchParams.has('error')) return bad();
    try {
      const {tokens} = await client.getToken({code:url.searchParams.get('code'),codeVerifier:tx.verifier});
      if (!tokens.id_token) return bad();
      const ticket=await client.verifyIdToken({idToken:tokens.id_token,audience:cfg.id});
      const p=ticket.getPayload();
      if (p?.nonce!==tx.nonce || !p.sub || p.email_verified!==true) return bad();
      const email = String(p.email??'').toLowerCase();
      if (!cfg.allowed.has(email)) return redirect(base+'?status=denied',clear,cookie(session,'',0));
      return redirect(base,clear,cookie(session,seal({purpose:'session',email,exp:Date.now()+8*3600000},cfg),8*3600));
    } catch { return bad(); }
  }
  const login=read(req,session,'session',cfg);
  const user=login && cfg.allowed.has(login.email)?login.email:null;
  const status=url.searchParams.get('status');
  const error=status==='denied'?'That Google account isn’t approved for this panel.':status==='retry'?'Sign-in didn’t finish. Please try again.':null;
  return response(page({user,error:user?null:error}),user?200:401);
};
export default createHandler();
export const config={path:['/admin','/admin/','/admin/*']};
