/* The New Commonwealth — local network multiplayer server (Node.js 20+, no dependencies).
   In-memory rooms: no account logins, no persistent database, no remote analytics.
   Every ballot is validated server-side and only the host can advance public state. */
'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),os=require('node:os');
const PORT=Number(process.env.PORT)||3000,ROOT=path.join(__dirname,'public');
const QRCode=require('./vendor/QRCode'), QRErrorCorrectLevel=require('./vendor/QRCode/QRErrorCorrectLevel');
const rooms=new Map();
const uid=(n=16)=>crypto.randomBytes(n).toString('hex');
const code=()=>crypto.randomBytes(3).toString('hex').toUpperCase();
function send(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Access-Control-Allow-Origin':'same-origin'});res.end(JSON.stringify(data));}
function body(req){return new Promise((resolve,reject)=>{let chunks='';req.on('data',ch=>{chunks+=ch;if(chunks.length>65536){reject(new Error('Request too large'));req.destroy()}});req.on('end',()=>{try{resolve(JSON.parse(chunks||'{}'))}catch(e){reject(new Error('Invalid JSON'))}});req.on('error',reject)})}
function room(id){return rooms.get(String(id||'').trim().toUpperCase())}
function player(r,token){return [...r.players.values()].find(p=>p.token===token)}
const active=r=>[...r.players.values()].filter(p=>p.active);
const mask=(p)=>({id:p.id,name:p.name,active:p.active,reason:p.reason||null});
// Server-side enforcement: a restricted or runoff-eliminated option is never countable,
// even when a phone submits a forged or stale choice ID.
const choiceValid=(r,val)=>r.public.phase==='vote'&&r.public.options?.some((o)=>o.id===val&&!o.disabled&&!o.locked&&!o.eliminated);
function finishIfReady(r){const voters=active(r),count=voters.filter(p=>r.votes.has(p.id)).length;if(r.public.phase==='vote'&&voters.length>0&&count===voters.length)r.complete=true;}
function getLan(){let ips=[];for(const list of Object.values(os.networkInterfaces()))for(const n of list||[]){if(n.family==='IPv4'&&!n.internal)ips.push(n.address)}return ips[0]||'localhost'}
const lan=getLan();
// Construct scannable QR codes locally with a bundled MIT-licensed generator.
// The QR always points to the exact room join screen; it never contains a vote token.
function qrLink(req,r){
 const hdr=String(req.headers.host||`localhost:${PORT}`).replace(/[^a-zA-Z0-9.\-:\[\]]/g,'');
 const hostname=hdr.replace(/:\d+$/,'').replace(/^\[/,'').replace(/\]$/,'');
 const host=/^(localhost|127\.0\.0\.1|::1)$/i.test(hostname)?`${lan}:${PORT}`:hdr;
 const protocol=host.startsWith(`${lan}:`)?'http':(String(req.headers['x-forwarded-proto']||'').split(',')[0].trim()==='https'||req.socket.encrypted||!/^((10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)|\[?fe80:)/.test(host)?'https':'http');
 return `${protocol}://${host}/vote?room=${encodeURIComponent(r.id)}`;
}
function qrSVG(value){
 const qr=new QRCode(-1,QRErrorCorrectLevel.M);qr.addData(value);qr.make();
 const n=qr.getModuleCount(),pad=4,edge=n+pad*2,black=[];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))black.push(`M${x+pad} ${y+pad}h1v1h-1z`);
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${edge} ${edge}" width="${edge}" height="${edge}" role="img" aria-label="Scan to join the council" shape-rendering="crispEdges"><rect width="${edge}" height="${edge}" fill="#fff"/><path d="${black.join('')}" fill="#111"/></svg>`;
}
async function api(req,res,url){
 const op=url.pathname;let data={};if(req.method==='POST')data=await body(req);
 if(op==='/api/info'&&req.method==='GET')return send(res,200,{joinBase:`http://${lan}:${PORT}`,hostOrigin:req.headers.host,version:'2.0'});
 if(op==='/api/room/qr'&&req.method==='GET'){
  const r=room(url.searchParams.get('room'));
  if(!r)return send(res,404,{error:'Council room not found.'});
  const svg=qrSVG(qrLink(req,r));
  res.writeHead(200,{'Content-Type':'image/svg+xml; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  res.end(svg);return;
 }

 if(op==='/api/room/new'&&req.method==='POST'){
  let id=code();while(rooms.has(id))id=code();const r={id,hostToken:uid(24),created:Date.now(),players:new Map(),public:{phase:'lobby',options:[],year:0,roundId:'lobby'},votes:new Map(),complete:false,revision:-1};rooms.set(id,r);
  return send(res,201,{room:id,hostToken:r.hostToken,maxPlayers:20});
 }
 if(op==='/api/room/join'&&req.method==='POST'){
  const r=room(data.room);if(!r)return send(res,404,{error:'That council room does not exist.'});
  if(active(r).length>=20)return send(res,409,{error:'The council already has 20 active members.'});
  if(r.public.phase==='vote')return send(res,409,{error:'Please join before or after the current voting round.'});
  const name=String(data.name||'').trim().slice(0,26);
  if(!name)return send(res,400,{error:'Enter a council member name.'});
  const id=uid(8),token=uid(24);r.players.set(id,{id,token,name,active:true,reason:null});
  return send(res,201,{room:r.id,playerId:id,token,name});
 }
 if(op==='/api/room/state'&&req.method==='GET'){
  const r=room(url.searchParams.get('room'));if(!r)return send(res,404,{error:'Room no longer exists. Ask the host to reopen it.'});
  const p=player(r,url.searchParams.get('token'));if(!p)return send(res,403,{error:'This phone is not registered in the council.'});
  const pub=r.public;const voted=r.votes.has(p.id);const terminated=!p.active;
  return send(res,200,{room:r.id,member:p.name,active:p.active,reason:p.reason,phase:terminated?'removed':pub.phase,year:pub.year,title:pub.title,story:pub.story,question:pub.question,options:pub.options||[],roundId:pub.roundId||'',sealed:voted,ballotsReceived:r.votes.size,total:active(r).length,results:pub.phase==='result'||pub.phase==='tie'?pub.results:null,narrative:pub.phase==='result'?pub.narrative:null});
 }
 if(op==='/api/room/vote'&&req.method==='POST'){
  const r=room(data.room);if(!r)return send(res,404,{error:'Council session not found.'});
  const p=player(r,data.token);if(!p||!p.active)return send(res,403,{error:'You are no longer an active member of this council.'});
  if(r.public.roundId!==data.roundId)return send(res,409,{error:'This ballot has expired. Refresh the new scenario.'});
  if(r.votes.has(p.id))return send(res,409,{error:'Your ballot is already sealed.'});
  if(!choiceValid(r,data.choice))return send(res,400,{error:'That choice is not available in this round.'});
  r.votes.set(p.id,data.choice);finishIfReady(r);return send(res,200,{ok:true,waiting:true});
 }
 if(op==='/api/room/leave'&&req.method==='POST'){
  const r=room(data.room);if(!r)return send(res,404,{error:'Council room not found.'});
  const p=player(r,data.token);if(!p)return send(res,403,{error:'Not a council member.'});
  p.active=false;p.reason='left';r.votes.delete(p.id);finishIfReady(r);return send(res,200,{ok:true});
 }
 const isHost=op.startsWith('/api/host/');
 if(isHost){const r=room(data.room||url.searchParams.get('room')),key=String(data.hostToken||url.searchParams.get('hostToken')||'');if(!r||r.hostToken!==key)return send(res,403,{error:'Host authorization required.'});
  if(op==='/api/host/roster'&&req.method==='GET')return send(res,200,{room:r.id,players:[...r.players.values()].map(mask),activeCount:active(r).length,ballotsReceived:r.votes.size,complete:r.complete,choices:r.complete?[...r.votes.values()]:null,roundId:r.public.roundId,phase:r.public.phase});
  if(op==='/api/host/kick'&&req.method==='POST'){
   const p=r.players.get(String(data.playerId));if(!p||!p.active)return send(res,404,{error:'Member not active.'});
   p.active=false;p.reason=data.reason==='expelled'?'expelled':'left';r.votes.delete(p.id);finishIfReady(r);return send(res,200,{ok:true});
  }
  if(op==='/api/host/push'&&req.method==='POST'){
   const revision=Number(data.revision);if(!Number.isFinite(revision)||revision<r.revision)return send(res,200,{ok:true,ignored:true});
   const pub=data.public;if(!pub||typeof pub!=='object'||String(JSON.stringify(pub)).length>30000)return send(res,400,{error:'Invalid state packet.'});
   const safe={phase:['lobby','discussion','vote','result','tie','amendSelect','amendDraft'].includes(pub.phase)?pub.phase:'lobby',year:Number(pub.year)||0,roundId:String(pub.roundId||'').slice(0,120),title:String(pub.title||'').slice(0,180),story:String(pub.story||'').slice(0,2600),question:String(pub.question||'').slice(0,500),options:Array.isArray(pub.options)?pub.options.slice(0,6).map(o=>({id:String(o.id).slice(0,16),label:String(o.label||'').slice(0,500),trade:String(o.trade||'').slice(0,500),disabled:!!o.disabled||!!o.locked||!!o.eliminated,locked:!!o.locked,eliminated:!!o.eliminated,lockReason:String(o.lockReason||'').slice(0,500)})):[],results:pub.results||null,narrative:pub.narrative||null};
   if(safe.phase==='vote'&&(r.public.roundId!==safe.roundId||r.public.phase!=='vote')){r.votes=new Map();r.complete=false}
   r.public=safe;r.revision=revision;finishIfReady(r);return send(res,200,{ok:true});
  }
 }
 return send(res,404,{error:'Unknown API route.'});
}
const server=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost');if(url.pathname.startsWith('/api/')){api(req,res,url).catch(e=>send(res,400,{error:e.message||'Request failed'}));return}
 const page=url.pathname==='/'||url.pathname==='/host'?'index.html':url.pathname==='/vote'?'vote.html':null;
 if(!page){res.writeHead(404);res.end('Not found');return}
 const file=path.join(ROOT,page);fs.readFile(file,(err,b)=>{if(err){res.writeHead(500);res.end('Game file missing');return}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(b)});
});
server.listen(PORT,'0.0.0.0',()=>{console.log('\nTHE NEW COMMONWEALTH — PHONE COUNCIL');console.log('HOST / FACILITATOR: http://localhost:'+PORT);console.log('PHONES ON SAME WIFI: http://'+lan+':'+PORT+'/vote');console.log('Press Ctrl+C to shut down the server.\n')});
