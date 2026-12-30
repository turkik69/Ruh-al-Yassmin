import {guardOrigin,reserveQuota} from './_guard.js';
const GEMINI_MODEL=process.env.GEMINI_MODEL||'gemini-3.5-flash-lite';
function geminiUrl(){
  return 'https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(GEMINI_MODEL)+':generateContent';
}
function extractGeminiText(raw){
  return (raw?.candidates?.[0]?.content?.parts||[]).map(p=>p?.text||'').join('').trim();
}
function parseJsonText(text){
  const clean=String(text||'').replace(/^```json\s*/i,'').replace(/```$/,'').trim();
  const first=clean.indexOf('{'),last=clean.lastIndexOf('}');
  return JSON.parse(first>=0&&last>first?clean.slice(first,last+1):clean);
}
const ALLOWED_IMAGE_TYPES=new Set(['image/jpeg','image/png','image/webp']);
const MAX_IMAGE_BASE64=5600000; // ~4.2MB binary
function imagePartFromDataUrl(image){
  if(!image||typeof image!=='string'||image.length>MAX_IMAGE_BASE64+64)return null;
  const m=image.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
  if(!m||!ALLOWED_IMAGE_TYPES.has(m[1])||m[2].length>MAX_IMAGE_BASE64)return null;
  return {inline_data:{mime_type:m[1],data:m[2]}};
}
function isBlockedFetchHost(host){
  const h=String(host||'').toLowerCase().replace(/\.$/,'');
  if(!h||h==='localhost'||h.endsWith('.local')||h.endsWith('.internal'))return true;
  if(/^\d{1,3}(\.\d{1,3}){3}$/.test(h)||h.includes(':')||!h.includes('.'))return true;
  return false;
}
function safeFetchUrl(raw){
  let u;try{u=new URL(raw)}catch{return null}
  if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return null;
  if(u.port&&!['80','443'].includes(u.port))return null;
  if(isBlockedFetchHost(u.hostname))return null;
  return u;
}
function geminiSources(raw){
  const chunks=raw?.candidates?.[0]?.groundingMetadata?.groundingChunks||[];
  const seen=new Set(),out=[];
  for(const c of chunks){
    const w=c?.web;if(!w?.uri||seen.has(w.uri))continue;
    seen.add(w.uri);out.push({title:w.title||w.uri,url:w.uri});
  }
  return out.slice(0,10);
}
function decodeHtml(s=''){
  return String(s).replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
}
function metaValue(html,key){
  const escaped=key.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const a=new RegExp("<meta[^>]+(?:property|name)=[\"\']"+escaped+"[\"\'][^>]+content=[\"\']([^\"\']+)[\"\'][^>]*>","i");
  const b=new RegExp("<meta[^>]+content=[\"\']([^\"\']+)[\"\'][^>]+(?:property|name)=[\"\']"+escaped+"[\"\'][^>]*>","i");
  return decodeHtml((html.match(a)||html.match(b)||[])[1]||'');
}
async function fetchPageMeta(url){
  try{
    let current=safeFetchUrl(url); if(!current)return null;
    let r=null;
    for(let hop=0;hop<4;hop++){
      r=await fetch(current.href,{headers:{'User-Agent':'Mozilla/5.0 RuhAlYassmin/2.0'},redirect:'manual',signal:AbortSignal.timeout(7000)});
      if([301,302,303,307,308].includes(r.status)){
        const next=safeFetchUrl(new URL(r.headers.get('location')||'',current).href);
        if(!next)return null;
        current=next; continue;
      }
      break;
    }
    if(!r||!r.ok)return null;
    const type=String(r.headers.get('content-type')||'');
    if(!type.includes('text/html'))return null;
    const html=(await r.text()).slice(0,700000);
    let image=metaValue(html,'og:image')||metaValue(html,'twitter:image')||metaValue(html,'twitter:image:src');
    const title=metaValue(html,'og:title')||decodeHtml((html.match(/<title[^>]*>([^<]{1,250})<\/title>/i)||[])[1]||'');
    if(!image){
      const j=html.match(/"image"\s*:\s*(?:\[\s*)?["'](https?:\\?\/\\?\/[^"']+)["']/i);
      if(j?.[1])image=j[1].replace(/\\\//g,'/');
    }
    if(image){try{image=new URL(image,current.href).href}catch{}}
    return {url:current.href,title,image};
  }catch{return null}
}
function words(s){
  return String(s||'').toLowerCase().normalize('NFKD').replace(/[^a-z0-9\u0600-\u06ff]+/g,' ').trim().split(/\s+/).filter(x=>x.length>1);
}
function candidateScore(candidate,meta){
  const wanted=new Set(words([candidate.brand,candidate.product_name,candidate.concentration,candidate.year].filter(Boolean).join(' ')));
  const hay=new Set(words((meta?.title||'')+' '+(meta?.url||'')));
  let score=0;for(const w of wanted)if(hay.has(w))score++;
  return score;
}
async function findReferenceImage(sources){
  const metas=await Promise.all((sources||[]).slice(0,6).map(x=>fetchPageMeta(x?.url)));
  return metas.find(x=>x?.image)?.image||'';
}
async function callGeminiRobust(parts,{search=true,maxOutputTokens=1200,temperature=.2}={}){
  const makeBody=(withSearch)=>({
    contents:[{role:'user',parts}],
    ...(withSearch?{tools:[{google_search:{}}]}:{}),
    generationConfig:{temperature,maxOutputTokens}
  });
  let r=await fetch(geminiUrl(),{
    method:'POST',
    headers:{'x-goog-api-key':process.env.GEMINI_API_KEY,'Content-Type':'application/json'},
    body:JSON.stringify(makeBody(search))
  });
  let raw=await r.json().catch(()=>({}));
  if(!r.ok&&search){
    r=await fetch(geminiUrl(),{
      method:'POST',
      headers:{'x-goog-api-key':process.env.GEMINI_API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify(makeBody(false))
    });
    raw=await r.json().catch(()=>({}));
  }
  return {r,raw};
}

// --- صور زجاجات حقيقية من صفحات منتجات عامة ---
// المصدر: بحث صور Brave يربط كل صورة بصفحة منتجها، ونقيّم تطابق رابط الصفحة
// مع العلامة والاسم والتركيز والسنة قبل اعتماد الصورة. لا صور مولّدة.
const imageCache=globalThis.__ruhPerfumeImages||(globalThis.__ruhPerfumeImages=new Map());
const IMAGE_CACHE_MS=7*24*60*60*1000;
const BLOCKED_IMAGE_HOSTS=/(^|\.)(ebay\.|amazon\.|pinterest\.|facebook\.|instagram\.|tiktok\.|youtube\.|reddit\.|aliexpress\.|dhgate\.|wish\.)/i;
function normText(s){
  return String(s||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'')
    .replace(/parfums?\s+de\s+/g,' ').replace(/[^a-z0-9]+/g,' ').trim();
}
function concentrationTokens(c){
  const t=normText(c);
  if(/toilette|\bedt\b/.test(t))return ['eau de toilette','edt'];
  if(/parfum|\bedp\b/.test(t)&&!/extrait/.test(t))return ['eau de parfum','edp'];
  if(/extrait/.test(t))return ['extrait de parfum','extrait'];
  if(/cologne|\bedc\b/.test(t))return ['eau de cologne','cologne','edc'];
  if(/elixir/.test(t))return ['elixir'];
  if(/intense/.test(t))return ['intense'];
  return t?[t]:[];
}
function candidateKey(c){
  return [normText(c.brand),normText(c.product_name),normText(c.concentration),String(c.year||'')].join('|');
}
function scoreImageResult(candidate,pageUrl,title=''){
  let host='',path='';
  try{const u=new URL(pageUrl);host=u.hostname;path=normText(decodeURIComponent(u.pathname));}catch{return -999}
  if(BLOCKED_IMAGE_HOSTS.test(host))return -999;
  const brand=normText(candidate.brand),name=normText(candidate.product_name);
  const hay=' '+path+' '+normText(title)+' ';
  let score=0;
  // اسم المنتج كاملًا في رابط الصفحة هو أقوى إشارة
  if(name&&hay.includes(' '+name+' '))score+=30;
  else{
    const words=name.split(' ').filter(w=>w.length>2);
    const hit=words.filter(w=>hay.includes(' '+w+' ')).length;
    if(words.length&&hit===words.length)score+=22;else score+=hit*4;
    if(words.length&&hit<Math.ceil(words.length/2))return -999;
  }
  const brandWords=brand.split(' ').filter(w=>w.length>2&&!['parfum','parfums','createur','perfume','fragrances'].includes(w));
  if(brandWords.some(w=>hay.includes(' '+w+' ')||host.includes(w)))score+=10;
  for(const t of concentrationTokens(candidate.concentration)){
    if(hay.includes(' '+t+' ')){score+=12;break}
  }
  // تركيز مخالف صريح في الرابط يضعف النتيجة حتى لا تختلط الإصدارات
  const wanted=concentrationTokens(candidate.concentration).join(' ');
  if(/eau de toilette| edt /.test(hay)&&!/toilette|edt/.test(wanted))score-=14;
  if(/eau de parfum| edp /.test(hay)&&!/parfum|edp/.test(wanted))score-=14;
  if(candidate.year&&hay.includes(' '+candidate.year+' '))score+=6;
  // منتجات ليست زجاجة العطر نفسه
  const wantedConc=normText(candidate.concentration);
  if(/hair mist|body (mist|lotion|cream|spray)|shower|soap|candle|diffuser|deodorant|after ?shave|sample|decant|travel spray|miniature/.test(hay)
     &&!/hair mist|body|shower|soap|candle|diffuser|deodorant|after ?shave/.test(wantedConc))score-=40;
  if(wantedConc==='parfum'&&/eau de parfum| edp /.test(hay))score-=30;
  // التركيز المحدد يجب أن يظهر صراحة حتى لا تختلط الإصدارات المتشابهة
  const conc=concentrationTokens(candidate.concentration);
  if(conc.length&&!conc.some(t=>hay.includes(' '+t+' ')))score-=26;
  if(/\/(products?|perfume|fragrance|shop)\//.test(pageUrl))score+=6;
  if(/fragrantica\.com|parfumo\.|basenotes\.net/.test(host))score+=5;
  return score;
}
async function fetchWithTimeout(url,opts={},ms=7000){
  const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),ms);
  try{return await fetch(url,{...opts,signal:ctl.signal})}finally{clearTimeout(t)}
}
async function braveImageResults(query){
  const url='https://search.brave.com/images?q='+encodeURIComponent(query);
  const r=await fetchWithTimeout(url,{headers:{'User-Agent':'Mozilla/5.0','Accept-Language':'en-US'}},9000);
  if(!r.ok)return [];
  const html=await r.text();
  const pairs=[];const seen=new Set();
  const re=/url:"(https?:\/\/[^"]+)",is_source_local[\s\S]{0,900}?original:"(https?:\/\/[^"]+)"/g;
  let m;
  while((m=re.exec(html))&&pairs.length<40){
    const page=m[1].replace(/\\u002F/g,'/'),image=m[2].replace(/\\u002F/g,'/').replace(/&amp;/g,'&');
    if(seen.has(image))continue;seen.add(image);
    pairs.push({page,image});
  }
  return pairs;
}
async function shopifySuggestImages(candidate){
  const stores=['www.beautyhabit.com','fragrancelord.com','www.fridaycharm.com','saharaperfumes.com','www.scentsamples.com','bluesalon.com','perfumology.com','zgoperfumery.com','twistedlily.com','pnicolai.com'];
  const q=[candidate.brand,candidate.product_name,candidate.concentration].filter(Boolean).join(' ');
  const out=[];
  await Promise.all(stores.map(async host=>{
    try{
      const u='https://'+host+'/search/suggest.json?q='+encodeURIComponent(q)+'&resources[type]=product&resources[limit]=4';
      const r=await fetchWithTimeout(u,{headers:{'User-Agent':'Mozilla/5.0'}},6000);
      if(!r.ok)return;
      const d=await r.json().catch(()=>null);
      for(const p of d?.resources?.results?.products||[]){
        if(p?.image)out.push({page:'https://'+host+(p.url||'/products/'+p.handle),image:String(p.image),title:String(p.title||'')});
      }
    }catch{}
  }));
  return out;
}
async function findCandidateImages(candidate){
  const key=candidateKey(candidate);
  const hit=imageCache.get(key);
  if(hit&&Date.now()-hit.ts<IMAGE_CACHE_MS)return hit.list;
  const q=[candidate.brand,candidate.product_name,candidate.concentration,candidate.year,'perfume bottle'].filter(Boolean).join(' ');
  let results=[];
  try{results=await braveImageResults(q)}catch{}
  if(results.length<3){try{results=results.concat(await shopifySuggestImages(candidate))}catch{}}
  const scored=results
    .map(x=>({...x,score:scoreImageResult(candidate,x.page,x.title||'')}))
    .filter(x=>x.score>=24)
    .sort((a,b)=>b.score-a.score);
  const list=[];const seen=new Set();
  for(const x of scored){
    const base=x.image.split('?')[0];
    if(seen.has(base))continue;seen.add(base);
    list.push({image:x.image,source:x.page,score:x.score});
    if(list.length>=6)break;
  }
  imageCache.set(key,{ts:Date.now(),list});
  if(imageCache.size>300){const first=imageCache.keys().next().value;imageCache.delete(first)}
  return list;
}
async function enrichCandidateImages(candidates,initialSources){
  const out=candidates.map(x=>({...x,image_url:'',image_source_url:''}));
  const lists=await Promise.all(out.map(c=>findCandidateImages(c).catch(()=>[])));
  // أولًا: أفضل صورة لكل نتيجة، مع تجنب تكرار نفس الصورة بين إصدارات متشابهة
  const used=new Set();
  const order=out.map((_,i)=>i).sort((a,b)=>(lists[b][0]?.score||0)-(lists[a][0]?.score||0));
  for(const i of order){
    const pick=(lists[i]||[]).find(x=>!used.has(x.image.split('?')[0]))||(lists[i]||[])[0];
    if(pick){out[i].image_url=pick.image;out[i].image_source_url=pick.source;used.add(pick.image.split('?')[0])}
  }
  // بديل: صور مصادر Gemini إن وجدت ولم نجد صورة منتج
  const sourceMetas=(await Promise.all((initialSources||[]).slice(0,6).map(x=>fetchPageMeta(x?.url)))).filter(Boolean);
  for(const c of out){
    if(c.image_url)continue;
    let best=null,bestScore=0;
    for(const m of sourceMetas){
      const score=candidateScore(c,m);
      if(m?.image&&score>bestScore){best=m;bestScore=score}
    }
    if(bestScore>=2){c.image_url=best.image;c.image_source_url=best.url||''}
  }
  // إصدار بلا صورة مطابقة: اعرض صورة أقرب إصدار للعطر نفسه مع توضيح صريح، بدل الفراغ
  const norm=v=>String(v||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  for(const c of out){
    if(c.image_url)continue;
    const sibling=out.find(x=>x!==c&&x.image_url&&norm(x.brand)===norm(c.brand)&&norm(x.product_name)===norm(c.product_name));
    if(sibling){c.image_url=sibling.image_url;c.image_source_url=sibling.image_source_url;c.image_note='صورة أقرب إصدار للعطر نفسه'}
  }
  return out;
}

export default async function handler(req,res){
  if(!guardOrigin(req,res)) return;
  if(req.method!=='POST') return res.status(405).json({error:'METHOD_NOT_ALLOWED'});
  if(!process.env.GEMINI_API_KEY) return res.status(503).json({error:'AI_NOT_CONFIGURED',provider:'gemini'});

  const image=req.body?.image||null;
  const name=String(req.body?.name||'').slice(0,300);
  if(!image&&!name){return res.status(400).json({error:'IMAGE_OR_NAME_REQUIRED'});}
  if(image&&!imagePartFromDataUrl(image)){return res.status(400).json({error:'IMAGE_NOT_SUPPORTED',message:'الصورة يجب أن تكون JPG أو PNG أو WebP وبحجم معقول.'});}
  const mode=String(req.body?.mode||'identify');
  if(!['identify','search','clone'].includes(mode)){return res.status(400).json({error:'MODE_NOT_SUPPORTED'});}
  let selected=req.body?.selected||null;
  try{ if(selected&&JSON.stringify(selected).length>2000) selected=null; }catch{ selected=null; }

  const quota=reserveQuota(req,res); if(!quota) return;

  const materials=['bergamot','lemon','lavender','rose','jasmine','cardamom','saffron','cedar','sandal','oud','amber','vanilla','musk','leather','neroli','patchouli','vetiver','blackpepper','clove','cinnamon','cypriol','guaiac','frankincense'];

  if(mode==='search'&&name&&!image){
    const prompt='أنت باحث متخصص في العطور. ابحث على الويب عن المنتجات والإصدارات المحتملة التي تطابق الاسم: "'+name+'". ميّز الإصدارات التي تتشابه أسماؤها حسب العلامة والتركيز والسنة. أعد JSON فقط بالشكل {"mode":"candidates","query":"'+name+'","candidates":[{"brand":"","product_name":"","concentration":"","year":"","disambiguation":""}]}. أعط حتى 8 نتائج حقيقية مختلفة ولا تكرر نفس المنتج.';
    const {r,raw}=await callGeminiRobust([{text:prompt}],{search:true,maxOutputTokens:1400,temperature:.15});
    if(!r.ok){quota.refund();return res.status(502).json({error:'GEMINI_ERROR',provider:'gemini'});}
    try{
      const out=parseJsonText(extractGeminiText(raw));
      const candidates=(Array.isArray(out.candidates)?out.candidates:[]).slice(0,8).map(x=>({
        brand:String(x.brand||'').slice(0,120),
        product_name:String(x.product_name||'').slice(0,180),
        concentration:String(x.concentration||'').slice(0,80),
        year:String(x.year||'').slice(0,20),
        disambiguation:String(x.disambiguation||'').slice(0,240)
      })).filter(x=>x.product_name);
      const sources=geminiSources(raw);
      const enriched=await enrichCandidateImages(candidates,sources);
      return res.status(200).json({mode:'candidates',query:name,candidates:enriched,sources});
    }catch{quota.refund();return res.status(502).json({error:'MODEL_FORMAT',provider:'gemini'});}
  }

  const prompt=`أنت خبير عطور وباحث منتجات.
1) إذا أُرفقت صورة، تعرّف على اسم العطر والعلامة التجارية من شكل الزجاجة والنص الظاهر واذكر درجة الثقة.
2) استخدم Google Search للتحقق من المنتج والنوتات المنشورة عنه.
3) لا تدّع معرفة الصيغة التجارية السرية.
4) ابنِ صيغة مستوحاة من 5 إلى 8 مواد فقط من: ${materials.join(', ')} ومجموعها 100.
5) أعد JSON فقط:
{"brand":"","product_name":"","confidence":"high|medium|low","top_notes":[],"heart_notes":[],"base_notes":[],"accords":[],"rationale":"","clone_notes":[{"id":"bergamot","pct":15}]}
اسم يدوي اختياري: ${name||'غير مذكور'}
${selected?'هذا هو المنتج الذي اختاره المستخدم تحديدًا: '+JSON.stringify(selected):''}`;

  const parts=[{text:prompt}];
  const ip=imagePartFromDataUrl(image);if(ip)parts.push(ip);
  const {r,raw}=await callGeminiRobust(parts,{search:true,maxOutputTokens:1600,temperature:.2});
  if(!r.ok){quota.refund();return res.status(502).json({error:'GEMINI_ERROR',provider:'gemini'});}
  try{
    const out=parseJsonText(extractGeminiText(raw));
    out.clone_notes=(out.clone_notes||[]).filter(n=>materials.includes(n.id)).map(n=>({id:n.id,pct:Number(n.pct)||0}));
    out.sources=geminiSources(raw);
    out.image_url=String(selected?.image_url||out.image_url||await findReferenceImage(out.sources)||'');
    return res.status(200).json(out);
  }catch{quota.refund();return res.status(502).json({error:'MODEL_FORMAT',provider:'gemini',sources:geminiSources(raw)});}
}
