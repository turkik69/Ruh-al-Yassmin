// وكيل صور زجاجات العطور: يجلب الصورة من مصدرها العام ويقدّمها من نطاق
// التطبيق، حتى لا تعتمد الواجهة على hotlink خارجي قد يُحجب في سفاري.
// ملاحظة حاسمة: طلب <img> في سفاري لا يرسل Origin غالبًا، بل Referer فقط،
// لذا نقبل أيًا منهما ما دام من نطاقات تركي نفسه.
import {ALLOWED_ORIGINS} from './_guard.js';

const MAX_BYTES=6*1024*1024;
const ALLOWED_TYPES=new Set(['image/jpeg','image/png','image/webp','image/gif']);

function originOf(value){
  try{
    const u=new URL(String(value||''));
    if(u.protocol==='capacitor:')return 'capacitor://'+u.hostname;
    return u.origin;
  }catch{return ''}
}
function requestAllowed(req){
  const origin=String(req.headers.origin||'');
  if(ALLOWED_ORIGINS.has(origin))return origin;
  const refererOrigin=originOf(req.headers.referer||req.headers.referrer||'');
  if(ALLOWED_ORIGINS.has(refererOrigin))return refererOrigin;
  return '';
}
function isBlockedHost(host){
  const h=String(host||'').toLowerCase().replace(/\.$/,'');
  if(!h||h==='localhost'||h.endsWith('.local')||h.endsWith('.internal'))return true;
  if(h==='metadata.google.internal')return true;
  // صور المنتجات العامة تأتي من أسماء نطاقات CDN؛ حظر عناوين IP الحرفية
  // كلها يغلق باب الوصول لعناوين داخلية/ميتاداتا عبر الوكيل.
  if(/^\d{1,3}(\.\d{1,3}){3}$/.test(h))return true;
  if(h.includes(':'))return true; // IPv6 literal
  if(!h.includes('.'))return true;
  return false;
}
function validateUrl(raw){
  let u;try{u=new URL(raw)}catch{return null}
  if(!['http:','https:'].includes(u.protocol))return null;
  if(u.username||u.password)return null;
  if(u.port&&!['80','443'].includes(u.port))return null;
  if(isBlockedHost(u.hostname))return null;
  return u;
}
function sniffType(buf){
  if(buf.length>=3&&buf[0]===0xff&&buf[1]===0xd8&&buf[2]===0xff)return 'image/jpeg';
  if(buf.length>=8&&buf[0]===0x89&&buf[1]===0x50&&buf[2]===0x4e&&buf[3]===0x47)return 'image/png';
  if(buf.length>=12&&buf.toString('ascii',0,4)==='RIFF'&&buf.toString('ascii',8,12)==='WEBP')return 'image/webp';
  if(buf.length>=6&&['GIF87a','GIF89a'].includes(buf.toString('ascii',0,6)))return 'image/gif';
  return '';
}
async function fetchImage(startUrl){
  let url=startUrl;
  for(let hop=0;hop<=4;hop++){
    const ctl=new AbortController();
    const timer=setTimeout(()=>ctl.abort(),12000);
    let r;
    try{
      r=await fetch(url.href,{
        headers:{
          'User-Agent':'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 RuhAlYassmin/2.0',
          // بلا AVIF: نطلب صيغًا يعرضها سفاري دائمًا
          'Accept':'image/jpeg,image/png,image/webp,image/gif;q=0.9'
        },
        redirect:'manual',
        signal:ctl.signal
      });
    }finally{clearTimeout(timer)}
    if([301,302,303,307,308].includes(r.status)){
      const loc=r.headers.get('location');
      if(!loc)throw Object.assign(new Error('BAD_REDIRECT'),{status:502});
      const next=validateUrl(new URL(loc,url).href);
      if(!next)throw Object.assign(new Error('REDIRECT_NOT_ALLOWED'),{status:400});
      url=next;continue;
    }
    return r;
  }
  throw Object.assign(new Error('TOO_MANY_REDIRECTS'),{status:502});
}
async function readLimited(r){
  const len=Number(r.headers.get('content-length')||0);
  if(len>MAX_BYTES)throw Object.assign(new Error('IMAGE_TOO_LARGE'),{status:413});
  if(!r.body)return Buffer.from(await r.arrayBuffer());
  const reader=r.body.getReader();const chunks=[];let total=0;
  for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    total+=value.length;
    if(total>MAX_BYTES){try{await reader.cancel()}catch{}throw Object.assign(new Error('IMAGE_TOO_LARGE'),{status:413})}
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}

export default async function handler(req,res){
  const allowed=requestAllowed(req);
  res.setHeader('Vary','Origin, Referer');
  if(allowed&&String(req.headers.origin||'')===allowed)res.setHeader('Access-Control-Allow-Origin',allowed);
  res.setHeader('Access-Control-Allow-Methods','GET,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Content-Type');
  if(req.method==='OPTIONS'){
    if(!allowed){res.setHeader('Cache-Control','no-store');return res.status(403).json({error:'ORIGIN_NOT_ALLOWED'})}
    return res.status(204).end();
  }
  if(!allowed){
    res.setHeader('Cache-Control','no-store');
    return res.status(403).json({error:'ORIGIN_NOT_ALLOWED',message:'هذا الطلب من خارج تطبيق روح الياسمين.'});
  }
  if(req.method!=='GET'){res.setHeader('Cache-Control','no-store');return res.status(405).json({error:'METHOD_NOT_ALLOWED'})}
  const raw=String(req.query?.url||'');
  if(!raw||raw.length>3000){res.setHeader('Cache-Control','no-store');return res.status(400).json({error:'BAD_URL'})}
  const url=validateUrl(raw);
  if(!url){res.setHeader('Cache-Control','no-store');return res.status(400).json({error:'URL_NOT_ALLOWED'})}
  try{
    const r=await fetchImage(url);
    if(!r.ok){res.setHeader('Cache-Control','no-store');return res.status(502).json({error:'IMAGE_FETCH_FAILED',upstream:r.status})}
    const declared=String(r.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
    const buf=await readLimited(r);
    const sniffed=sniffType(buf);
    const type=sniffed||declared;
    if(!ALLOWED_TYPES.has(type)||!sniffed){res.setHeader('Cache-Control','no-store');return res.status(415).json({error:'NOT_IMAGE'})}
    res.setHeader('Content-Type',type);
    res.setHeader('Content-Length',String(buf.length));
    res.setHeader('Cache-Control','public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400');
    return res.status(200).send(buf);
  }catch(e){
    res.setHeader('Cache-Control','no-store');
    return res.status(e.status||502).json({error:e.message||'IMAGE_PROXY_FAILED'});
  }
}
