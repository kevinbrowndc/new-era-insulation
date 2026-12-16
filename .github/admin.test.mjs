import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createHandler} from '../netlify/functions/admin.mjs';

const origin='https://www.example.test';
const env={NEW_ERA_ADMIN_ORIGIN:origin,NEW_ERA_GOOGLE_CLIENT_ID:'test-id',NEW_ERA_GOOGLE_CLIENT_SECRET:'fake',NEW_ERA_ADMIN_SESSION_SECRET:'x'.repeat(64),NEW_ERA_ADMIN_EMAILS:'a@example.test,b@example.test'};
const req=(path, options)=>new Request(origin+path,options);
const jar=(res,n)=>res.headers.getSetCookie().find(x=>x.startsWith(n+'='))?.split(';')[0];
const cookies = cookie => ({headers:{cookie}});

test('unauthenticated, wrong-host, and unconfigured requests fail closed', async ()=>{
  const handler=createHandler(env);
  const login=await handler(req('/admin/'));
  assert.equal(login.status,401);
  assert.equal(login.headers.get('cache-control'),'private, no-store');
  assert.match(login.headers.get('x-robots-tag'),/noindex/);
  assert.doesNotMatch(await login.text(),/No tools have been added/);
  assert.equal((await createHandler({})(req('/admin/'))).status,503);
  assert.equal((await handler(new Request('https://wrong.example.test/admin/'))).status,503);
  assert.equal((await handler(req('/admin/signout'))).status,405);
  assert.equal((await handler(req('/admin/signout',{method:'POST'}))).status,403);
});

async function flow({email='a@example.test',verified=true,badState=false,badNonce=false,rejectToken=false}={}){
  let nonce;
  const handler=createHandler(env,()=>({
    generateAuthUrl(options){
      assert.equal(options.code_challenge_method,'S256');
      return 'https://accounts.google.com/o/oauth2/v2/auth?'+new URLSearchParams({state:options.state});
    },
    async getToken(options){assert.ok(options.codeVerifier);return {tokens:{id_token:'fixture'}};},
    async verifyIdToken({audience}) {
      assert.equal(audience,'test-id');
      if(rejectToken)throw new Error('invalid identity token');
      return {getPayload:()=>({email,email_verified:verified,nonce:badNonce?'wrong':nonce,sub:'fixture-sub'})};
    }
  }));
  const start=await handler(req('/admin/signin'));
  const loc=new URL(start.headers.get('location'));
  nonce=loc.searchParams.get('nonce');
  assert.ok(nonce);
  assert.match(start.headers.getSetCookie()[0],/HttpOnly; Secure; SameSite=Lax/);
  const state=badState?'wrong':loc.searchParams.get('state');
  const callback=await handler(req('/admin/callback?code=fixture&state='+state,cookies(jar(start,'__Host-newera-google'))));
  return {callback,handler};
}
test('either authorized identity gets a session and can sign out',async()=>{
  for (const email of ['a@example.test','b@example.test']){
    const {callback,handler}=await flow({email});
    assert.equal(callback.headers.get('location'),'/admin/');
    const s=jar(callback,'__Host-newera-admin');
    const panel=await handler(req('/admin/',cookies(s)));
    assert.equal(panel.status,200);
    assert.match(await panel.text(),/No tools have been added/);
    assert.equal((await handler(req('/admin/',cookies(s+'!')))).status,401);
    assert.equal((await createHandler({...env,NEW_ERA_ADMIN_EMAILS:'c@example.test,d@example.test'})(req('/admin/',cookies(s)))).status,401);
    const logout=await handler(req('/admin/signout',{method:'POST',headers:{origin,cookie:s}}));
    assert.match(logout.headers.getSetCookie()[0],/Max-Age=0/);
  }
});
test('outside accounts, unverified emails, invalid identity tokens, state and nonce are rejected',async()=>{
  for (const options of [{email:'outsider@example.test'},{verified:false},{badState:true},{badNonce:true},{rejectToken:true}]){
    const {callback}=await flow(options);
    assert.match(callback.headers.get('location'),/status=(retry|denied)/);
    assert.ok(!jar(callback,'__Host-newera-admin')||jar(callback,'__Host-newera-admin').endsWith('='));
  }
});
