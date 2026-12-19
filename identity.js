/* روح الياسمين — طبقة الهوية والتفاعل (لا تمس منطق التطبيق ولا بياناته) */
(function(){
'use strict';
const COLORS={bergamot:'#e8e28a',lemon:'#f2d13c',lavender:'#9a7bde',rose:'#e2547a',jasmine:'#f2e3b8',cardamom:'#a8b45a',saffron:'#e06a1e',cedar:'#9a5a34',sandal:'#d9b98a',oud:'#4a2c18',amber:'#e8930c',vanilla:'#efe0bd',musk:'#f4efe4',leather:'#7a4326',patchouli:'#5a6e3a',vetiver:'#8a9455',blackpepper:'#5a5a5a',clove:'#8a3b2a',cinnamon:'#b06a34',cypriol:'#3a2a20',guaiac:'#8a5a34',frankincense:'#e8d9a8',neroli:'#cfe0a0'};
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const escId=s=>String(s??'').replace(/[&<>'"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[m]));
function levelPcts(notes){
  const out={'افتتاحية':0,'قلب':0,'قاعدة':0};
  (notes||[]).forEach(n=>{const m=MATERIALS.find(x=>x.id===n.id);if(m)out[m.level]+=Number(n.pct||0)});
  return out;
}
function bottleSVG(name){
  return `<svg viewBox="0 0 200 300" role="img" aria-label="زجاجة التركيبة">
   <defs>
    <linearGradient id="idGold" x1="0" x2="1"><stop offset="0" stop-color="#8a6420"/><stop offset=".3" stop-color="#f2d492"/><stop offset=".55" stop-color="#b98a34"/><stop offset=".8" stop-color="#ffe9b0"/><stop offset="1" stop-color="#7a5518"/></linearGradient>
    <linearGradient id="idTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a3"/><stop offset="1" stop-color="#e7a81c"/></linearGradient>
    <linearGradient id="idHeart" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6c3d8"/><stop offset="1" stop-color="#d8648f"/></linearGradient>
    <linearGradient id="idBase" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8930c"/><stop offset="1" stop-color="#7f3f16"/></linearGradient>
    <clipPath id="idClip"><rect x="34" y="96" width="132" height="188" rx="20"/></clipPath>
   </defs>
   <rect x="62" y="8" width="76" height="56" rx="12" fill="url(#idGold)"/>
   <rect x="84" y="62" width="32" height="24" rx="5" fill="url(#idGold)"/>
   <rect x="24" y="84" width="152" height="204" rx="26" fill="rgba(255,255,255,.07)" stroke="rgba(242,212,146,.85)" stroke-width="3"/>
   <g clip-path="url(#idClip)">
     <rect class="bottle-layer" data-layer="قاعدة" x="34" y="284" width="132" height="0" fill="url(#idBase)"/>
     <rect class="bottle-layer" data-layer="قلب" x="34" y="284" width="132" height="0" fill="url(#idHeart)"/>
     <rect class="bottle-layer" data-layer="افتتاحية" x="34" y="284" width="132" height="0" fill="url(#idTop)"/>
     <circle cx="66" cy="250" r="5" fill="rgba(255,255,255,.55)"/><circle cx="128" cy="222" r="4" fill="rgba(255,255,255,.5)"/>
     <circle cx="96" cy="196" r="3" fill="rgba(255,255,255,.45)"/><circle cx="146" cy="262" r="3.4" fill="rgba(255,255,255,.5)"/>
     <rect x="44" y="100" width="16" height="176" rx="8" fill="rgba(255,255,255,.20)"/>
   </g>
   <g><rect x="58" y="168" width="84" height="72" rx="9" fill="rgba(246,236,215,.95)"/>
   <text x="100" y="196" text-anchor="middle" font-size="15" fill="#8a6420">✿</text>
   <text class="bottle-label-name" x="100" y="220" text-anchor="middle" font-size="11.5" font-weight="700" fill="#3a2a12">${escId(name||'تركيبتي')}</text></g>
  </svg>`;
}
function paintBottle(stage,notes){
  if(!stage)return;
  const p=levelPcts(notes),total=p['افتتاحية']+p['قلب']+p['قاعدة'];
  const H=188,B=284;let y=B;
  ['قاعدة','قلب','افتتاحية'].forEach(lv=>{
    const h=total>0?Math.min(100,total)/100*H*(p[lv]/Math.max(total,1)):0;
    const r=stage.querySelector(`[data-layer="${lv}"]`);
    if(r){r.setAttribute('height',h.toFixed(1));r.setAttribute('y',(y-h).toFixed(1))}
    y-=h;
    const b=stage.querySelector(`[data-legend="${lv}"] b`);if(b)b.textContent=Math.round(p[lv])+'%';
  });
  const t=stage.querySelector('.bottle-total b');if(t)t.textContent=Math.round(total)+'%';
}
function bottleStageHTML(){
  return `<section class="bottle-stage" id="bottleStage">
    <h3>زجاجة تركيبتك</h3><p class="bottle-sub">حرّك نسب المواد وشاهد الهرم العطري يمتلئ داخل الزجاجة</p>
    <div class="bottle-wrap">${bottleSVG(db.draft.name)}<div class="bottle-glow"></div></div>
    <div class="bottle-legend">
      <span data-legend="افتتاحية"><i style="background:#f2c94c"></i>افتتاحية <b>0%</b></span>
      <span data-legend="قلب"><i style="background:#e88bb0"></i>قلب <b>0%</b></span>
      <span data-legend="قاعدة"><i style="background:#c96f19"></i>قاعدة <b>0%</b></span>
    </div>
    <div class="bottle-total">إجمالي التركيبة <b>0%</b></div>
  </section>`;
}
function dropFX(color){
  const stage=document.getElementById('bottleStage');if(!stage||reduced)return;
  const d=document.createElement('div');d.className='drop-fx';
  d.style.background=`radial-gradient(circle at 35% 30%,#fff8e6,${color} 65%)`;d.style.color=color;
  stage.appendChild(d);setTimeout(()=>d.remove(),950);
  const w=stage.querySelector('.bottle-wrap');if(w){w.classList.remove('pulse');void w.offsetWidth;w.classList.add('pulse')}
  if(navigator.vibrate)navigator.vibrate(12);
}
function sprayFX(){
  if(reduced)return;
  const box=document.createElement('div');box.className='spray-fx';
  for(let i=0;i<42;i++){
    const s=document.createElement('i');
    const a=Math.random()*Math.PI*2,dist=90+Math.random()*260;
    s.style.setProperty('--dx',Math.cos(a)*dist+'px');
    s.style.setProperty('--dy',(Math.sin(a)*dist-70)+'px');
    s.style.animationDelay=(Math.random()*.18)+'s';
    box.appendChild(s);
  }
  document.body.appendChild(box);setTimeout(()=>box.remove(),1600);
  if(navigator.vibrate)navigator.vibrate([18,40,18]);
}
const ICONS={
  create:'<svg viewBox="0 0 24 24"><path d="M9 3h6M10 3v5l-4.5 9A2.4 2.4 0 0 0 7.6 20.5h8.8a2.4 2.4 0 0 0 2.1-3.5L14 8V3"/><path d="M7.5 14h9"/></svg>',
  lab:'<svg viewBox="0 0 24 24"><path d="M4 20h16M6 20c0-5 2.5-6 6-6s6 1 6 6"/><path d="M12 14V8M9 5.5c1.8 1.6 4.2 1.6 6 0"/></svg>',
  materials:'<svg viewBox="0 0 24 24"><path d="M5 4.5c2.4-.6 4.7-.2 7 1.2v13c-2.3-1.4-4.6-1.8-7-1.2zM19 4.5c-2.4-.6-4.7-.2-7 1.2v13c2.3-1.4 4.6-1.8 7-1.2z"/></svg>',
  formulas:'<svg viewBox="0 0 24 24"><path d="M10 3h4v3h-4zM9 6h6l1 3v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V9z"/><path d="M8.5 14h7"/></svg>',
  favorites:'<svg viewBox="0 0 24 24"><path d="M12 20 4.8 13.2C2.2 10.7 3.4 6.3 6.9 5.9c2-.2 3.4.8 5.1 2.6 1.7-1.8 3.1-2.8 5.1-2.6 3.5.4 4.7 4.8 2.1 7.3z"/></svg>',
  supplies:'<svg viewBox="0 0 24 24"><path d="M10 3h4M11 3v6l-2 3v7a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2v-7l-2-3V3"/><path d="M9 16h6"/></svg>',
  clone:'<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="13" rx="2.5"/><circle cx="12" cy="13.5" r="3.6"/><path d="M8.5 7l1.4-2.5h4.2L15.5 7"/></svg>',
  assistant:'<svg viewBox="0 0 24 24"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/></svg>'
};
function enhanceHome(){
  const img=document.querySelector('.concept-hero img');
  if(img&&!img.dataset.idHero){
    const v=getComputedStyle(document.documentElement).getPropertyValue('--hero-img').trim();
    const m=v.match(/url\(["']?(.*?)["']?\)/s);
    if(m){img.src=m[1];img.dataset.idHero='1'}
  }
  document.querySelectorAll('.home-tile').forEach(tile=>{
    const oc=tile.getAttribute('onclick')||'';
    const r=(oc.match(/setRoute\('(\w+)'\)/)||[])[1];
    const art=tile.querySelector('.card-art');
    if(art&&r&&ICONS[r]&&!art.dataset.idIcon){art.innerHTML=ICONS[r];art.dataset.idIcon='1'}
  });
}
function vialHTML(m){
  const i=MATERIALS.findIndex(x=>x.id===m.id);
  const col=i%6,row=Math.floor(i/6);
  return `<button type="button" class="material-vial" aria-label="تفاصيل ${escId(m.name)}" onclick="materialInfo('${m.id}')"
    style="background-position:${col*20}% ${row*33.333}%;--glow:${COLORS[m.id]||'#d9ab4e'}55"></button>`;
}
function enhanceMaterials(root){
  (root||document).querySelectorAll('.material').forEach(card=>{
    if(card.classList.contains('has-vial'))return;
    const oc=card.innerHTML.match(/materialInfo\('([\w-]+)'\)/);
    if(!oc)return;
    const m=MATERIALS.find(x=>x.id===oc[1]);if(!m)return;
    card.insertAdjacentHTML('afterbegin',vialHTML(m));
    card.classList.add('has-vial');
    card.style.setProperty('--glow',(COLORS[m.id]||'#d9ab4e')+'55');
  });
}
function enhanceBottle(){
  if(route!=='lab'&&route!=='create')return;
  if(document.getElementById('bottleStage'))return;
  const anchor=document.querySelector('.formula-editor')||document.querySelector('.lab-summary')||document.querySelector('.section-title');
  if(!anchor)return;
  const holder=document.createElement('div');holder.innerHTML=bottleStageHTML();
  const stage=holder.firstElementChild;
  if(anchor.classList.contains('formula-editor')||anchor.classList.contains('section-title'))anchor.before(stage);
  else anchor.after(stage);
  paintBottle(stage,db.draft.notes);
  /* منزلقات النسب */
  document.querySelectorAll('.perfume-row').forEach((row,i)=>{
    if(row.querySelector('.note-slider'))return;
    const note=db.draft.notes[i];if(!note)return;
    const num=row.querySelector('input[type=number]');if(!num)return;
    const color=COLORS[note.id]||'#d9ab4e';
    const wrap=document.createElement('div');wrap.className='note-slider';
    wrap.innerHTML=`<input type="range" min="0" max="60" step="0.5" value="${Number(note.pct||0)}" aria-label="نسبة المادة" style="--slider-c:${color}"><output>${Number(note.pct||0)}%</output>`;
    row.appendChild(wrap);
    const range=wrap.querySelector('input'),out=wrap.querySelector('output');
    const fill=()=>range.style.setProperty('--fill',Math.min(100,range.value/60*100)+'%');fill();
    range.addEventListener('input',()=>{
      fill();out.textContent=range.value+'%';num.value=range.value;
      const notes=db.draft.notes.map((n,j)=>({...n,pct:j===i?Number(range.value):n.pct}));
      paintBottle(document.getElementById('bottleStage'),notes);
    });
    range.addEventListener('change',()=>{updatePct(i,range.value);dropFX(color)});
  });
}
function enhanceShelf(){
  document.querySelectorAll('.formula-cards').forEach(list=>{
    list.classList.add('shelf');
    list.querySelectorAll('.formula-card').forEach((card,i)=>{
      if(card.classList.contains('shelf-card'))return;
      const oc=card.innerHTML.match(/openFormula\('([^']+)'\)/);
      const f=oc?db.formulas.find(x=>x.id===oc[1]):null;
      const p=f?levelPcts(f.notes):{'افتتاحية':20,'قلب':35,'قاعدة':45};
      const total=Math.max(1,p['افتتاحية']+p['قلب']+p['قاعدة']);
      const hBase=p['قاعدة']/total*100,hHeart=p['قلب']/total*100,hTop=p['افتتاحية']/total*100;
      const bottle=document.createElement('div');
      bottle.className='shelf-bottle shape-'+(i%4);
      bottle.innerHTML=
        `<div class="shelf-liquid" style="bottom:0;height:${hBase}%;background:linear-gradient(180deg,#e8930c,#7f3f16)"></div>`+
        `<div class="shelf-liquid" style="bottom:${hBase}%;height:${hHeart}%;background:linear-gradient(180deg,#f6c3d8,#d8648f)"></div>`+
        `<div class="shelf-liquid" style="bottom:${hBase+hHeart}%;height:${hTop}%;background:linear-gradient(180deg,#ffe9a3,#e7a81c)"></div>`+
        `<div class="shelf-label">${escId(f?f.name:'تركيبة')}<br>${escId(f?f.version||'':'')}</div>`;
      const copy=card.querySelector('.formula-copy');
      if(copy)copy.before(bottle);else card.prepend(bottle);
      card.classList.add('shelf-card');
    });
  });
}
function enhance(){
  try{enhanceHome();enhanceMaterials(document);enhanceBottle();enhanceShelf()}catch(e){}
}
/* لفّ الدوال الأصلية دون تغيير منطقها */
const _render=render;
render=function(){_render();enhance()};
const _addMaterial=addMaterial;
addMaterial=function(id,pct){
  _addMaterial(id,pct);
  requestAnimationFrame(()=>{paintBottle(document.getElementById('bottleStage'),db.draft.notes);dropFX(COLORS[id]||'#d9ab4e')});
};
const _filterMaterials=filterMaterials;
filterMaterials=function(q){_filterMaterials(q);enhanceMaterials(document)};
const _saveFormula=saveFormula;
saveFormula=function(){
  const before=db.formulas.length;
  _saveFormula();
  if(db.formulas.length>before)requestAnimationFrame(sprayFX);
};
/* بطاقات المواد داخل النوافذ المنبثقة */
new MutationObserver(()=>enhanceMaterials(document.getElementById('modalContent')||document))
  .observe(document.getElementById('modalContent'),{childList:true});
enhance();
})();
