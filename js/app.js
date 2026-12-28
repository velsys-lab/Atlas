"use strict";
const $=id=>document.getElementById(id), esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])), norm=v=>String(v??"").normalize("NFKC").toLowerCase().replace(/[\s·・&(),/.-]/g,"");
const NS="http://www.w3.org/2000/svg"; const el=(name,attrs={})=>{let n=document.createElementNS(NS,name);for(let [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n};
const maps=q=>"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(q);
const directions=(from,to)=>"https://www.google.com/maps/dir/?api=1&origin="+encodeURIComponent(from)+"&destination="+encodeURIComponent(to)+"&travelmode=transit";
const link=(url,label="구글지도",klass="maplink")=>`<a class="${klass}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
const state={tab:"map",region:"shinjuku",ward:null,query:"",category:"전체",foodCategory:"전체",mode:"center",view:null};
let data,foods,geo,photos={},cities=[],lastFocus=null;
const areas=()=>data.districts, region=id=>areas().find(x=>x.id===id), ward=id=>geo.wards.find(x=>x.id===id);
async function read(url){const r=await fetch(url);if(!r.ok)throw new Error(url+" "+r.status);return r.json()}
function filteredText(q,...items){const words=String(q).trim().split(/\s+/).filter(Boolean);const txt=norm(items.flat(Infinity).join(" "));return words.every(w=>txt.includes(norm(w)))}
function regionMatch(a,q){return filteredText(q,a.nameKo,a.nameJa,a.tagline,a.summary,a.station,a.tags,ward(a.ward)?.name)}
function placeMatch(a,p,q){return filteredText(q,a.nameKo,a.nameJa,a.tags,p.name,p.desc,p.category,p.mapQuery)}
function getPlaces(){return areas().flatMap(a=>a.places.filter(p=>(state.category==="전체"||state.category===p.category)&&(!state.query||regionMatch(a,state.query)||placeMatch(a,p,state.query))).map(p=>({a,p})))}
function activeButton(btn,active){btn.classList.toggle("selected",active);btn.setAttribute("aria-pressed",String(active))}
function svgButton(node,label,handler){node.setAttribute("role","button");node.setAttribute("tabindex","0");node.setAttribute("aria-label",label);node.addEventListener("click",handler);node.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();handler()}})}
function setMapMode(mode){state.mode=mode;state.view=mode==="full"?[...geo.full]:[geo.center[0],geo.center[1]-25,geo.center[2],geo.center[3]+80];activeButton($("centerMap"),mode==="center");activeButton($("fullMap"),mode==="full");applyView();renderMap()}
function applyView(){$("tokyoMap").setAttribute("viewBox",state.view.join(" "))}
function zoom(factor){let [x,y,w,h]=state.view;const min=200,max=geo.full[2]*1.15;let newW=Math.min(max,Math.max(min,w*factor));let f=newW/w;state.view=[x+(w-newW)/2,y+(h-h*f)/2,newW,h*f];applyView();renderMap()}
function selectWard(id){state.ward=id;state.query="";$("searchInput").value="";$("clearSearch").hidden=true;let members=areas().filter(a=>a.ward===id);if(members.length===1){selectRegion(members[0].id,true)}else {state.region=null;state.category="전체";renderMap();renderWard();renderRegions();renderDetail()}}
function renderWard(){let panel=$("wardPanel");if(!state.ward){panel.hidden=true;return}let w=ward(state.ward);let a=areas().filter(x=>x.ward===w.id);panel.hidden=a.length===1&&state.region===a[0].id;if(panel.hidden)return;panel.innerHTML=`<h3>${esc(w.name)} · 행정구역</h3>${a.length?`<div class="filters">${a.map(x=>`<button data-area="${esc(x.id)}">${esc(x.nameKo)}</button>`).join("")}</div>`:"<p>아직 이 구의 개별 여행 정보는 등록되지 않았습니다.</p>"} ${link(maps(w.id+" City Tokyo Japan"),"구글지도에서 구역 보기")}`;}
const offsets={shinjuku:[-12,-14,"end"],shibuya:[-13,6,"end"],harajuku:[-13,3,"end"],ebisu:[13,2,"start"],nakameguro:[-12,12,"end"],ginza:[-14,8,"end"],tokyo_shimbashi:[14,-5,"start"],tsukiji:[14,15,"start"],akihabara:[-12,-4,"end"],ueno:[-12,-8,"end"],asakusa:[0,-15,"middle"],skytree:[0,24,"middle"],shimokitazawa:[0,-15,"middle"],toyosu:[0,23,"middle"],odaiba:[12,-9,"start"],roppongi:[12,2,"start"],ikebukuro:[12,-6,"start"]};
const short={harajuku:"하라주쿠",tokyo_shimbashi:"도쿄역",skytree:"스카이트리",odaiba:"오다이바",shimokitazawa:"시모키타자와"};
function renderMap(){
 const wgroup=$("mapWards"),pgroup=$("mapRegions");wgroup.replaceChildren();pgroup.replaceChildren();
 let eligible=state.query||state.category!=="전체"?new Set(getPlaces().map(x=>x.a.id)):null;
 for(const w of geo.wards){
  const path=el("path",{d:w.path,fill:w.color,"fill-rule":"evenodd",class:"ward"+(w.id===state.ward?" active":""),"aria-pressed":String(w.id===state.ward)});svgButton(path,w.name,()=>selectWard(w.id));const title=el("title");title.textContent=w.name;path.append(title);wgroup.append(path);
  if(state.mode==="full"&&state.view[2]>750){const [x,y,x2,y2]=w.bounds,t=el("text",{x:(x+x2)/2,y:(y+y2)/2,"text-anchor":"middle",class:"ward-label"});t.textContent=w.name;wgroup.append(t)}
 }
 for(const a of areas()){
  const active=a.id===state.region;const [x,y]=a.mapXY;const g=el("g",{class:"pin"+(active?" active":""),"aria-pressed":String(active),opacity:eligible&&!eligible.has(a.id)?.25:1});
  svgButton(g,a.nameKo,()=>selectRegion(a.id,true));const size=state.view[2]>800?10:8;
  g.append(el("circle",{cx:x,cy:y,r:size+11,fill:"transparent",stroke:"none",class:"pin-hit"}),el("circle",{cx:x,cy:y,r:size,fill:a.color||"#50d7a3"}));
  if(state.view[2]<900||active){const [dx,dy,anchor]=offsets[a.id]||[12,0,"start"];const t=el("text",{x:x+dx,y:y+dy,"text-anchor":anchor});t.textContent=short[a.id]||a.nameKo;g.append(t)}
  pgroup.append(g);
 }
}
function renderRegions(){let list=areas();if(state.query)list=list.filter(a=>regionMatch(a,state.query)||a.places.some(p=>placeMatch(a,p,state.query)));$("regionCount").textContent=list.length+"곳";$("districtChips").innerHTML=list.length?list.map(a=>`<button class="region-button ${a.id===state.region?"selected":""}" aria-pressed="${a.id===state.region}" data-area="${esc(a.id)}"><span class="dot" style="--dot:${esc(a.color)}"></span>${esc(a.nameKo)}</button>`).join(""):'<p class="empty">검색된 지역 없음</p>'}
function selectRegion(id,scroll){if(!region(id))return;state.region=id;state.ward=region(id).ward;state.category="전체";state.query="";$("searchInput").value="";$("clearSearch").hidden=true;renderMap();renderWard();renderRegions();renderDetail();if(scroll&&matchMedia("(max-width:760px)").matches)$("detailPanel").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth",block:"start"})}
function filters(items,selected,attr){return `<div class="filters" aria-label="분류 필터">${items.map(c=>`<button ${attr}="${esc(c)}" class="${c===selected?"selected":""}" aria-pressed="${c===selected}">${esc(c)}</button>`).join("")}</div>`}
function placeCard(a,p,showArea){return `<article class="place"><div class="place-top"><span class="category" data-cat="${esc(p.category)}">${esc(p.category)}</span><h3>${esc(p.name)}</h3></div><p>${esc(p.desc)}</p><div class="place-actions">${showArea?`<button data-area="${esc(a.id)}">${esc(a.nameKo)}</button>`:"<span></span>"}${link(maps(p.mapQuery),"구글지도에서 보기")}</div></article>`}
function renderDetail(){
 let panel=$("detailPanel");
 if(state.query.trim()){
  const q=state.query, matches=getPlaces();panel.innerHTML=`<div class="section-title"><h2>검색 결과</h2><small>${matches.length}곳</small></div><p class="muted">“${esc(q)}”</p>${filters(data.categories,state.category,"data-category")}<div class="place-list">${matches.length?matches.map(({a,p})=>placeCard(a,p,true)).join(""):'<p class="empty">해당하는 장소가 없습니다. 다른 검색어나 분류를 선택하세요.</p>'}</div>`;return;
 }
 if(!state.region){
  const w=ward(state.ward), members=areas().filter(a=>a.ward===w.id);
  panel.innerHTML=`<div class="region-head"><h2>${esc(w.name)} <span>행정구역</span></h2>${link(maps(w.id+" City Tokyo Japan"),"지도 보기")}</div><p class="muted">${members.length?"이 구에서 탐색할 관광지역을 선택하세요.":"이 구에는 아직 등록된 관광지역이 없습니다."}</p><div class="place-list" style="margin-top:14px">${members.map(a=>`<article class="place">${photos[a.id]?`<img class="hero-photo" src="${esc(photos[a.id].src)}" alt="${esc(a.nameKo)}" loading="lazy" decoding="async">`:""}<h3>${esc(a.nameKo)}</h3><p>${esc(a.tagline)}</p><button data-area="${esc(a.id)}">지역 상세 보기</button></article>`).join("")}</div>`;return;
 }
 const a=region(state.region), ph=photos[a.id];const ps=a.places.filter(p=>state.category==="전체"||p.category===state.category);
 panel.innerHTML=`${ph?`<img class="hero-photo" src="${esc(ph.src)}" alt="${esc(a.nameKo)} 대표 사진" width="850" height="500" decoding="async"><a class="photo-credit" href="${esc(ph.source)}" target="_blank" rel="noopener">${esc(ph.artist||"Wikimedia Commons")} · ${esc(ph.license)} · 사진 출처</a>`:""}
  <div class="region-head"><h2>${esc(a.nameKo)} <span>${esc(a.nameJa)} · ${esc(ward(a.ward)?.name||"")}</span></h2>${link(maps(a.stationQuery),"역 지도")}</div><p class="tagline">${esc(a.tagline)}</p><p class="summary">${esc(a.summary)}</p><div class="tags">${a.tags.map(t=>`<span class="tag">${esc(t)}</span>`).join("")}</div>
  <dl class="facts"><div><dt>추천 시간</dt><dd>${esc(a.bestTime)}</dd></div><div><dt>대표 역</dt><dd>${esc(a.station)}</dd></div><div><dt>철도</dt><dd>${esc(a.lines)}</dd></div><div><dt>신주쿠 출발</dt><dd>${esc(a.transitFromShinjuku)} · ${link(directions("Shinjuku Station Tokyo",a.stationQuery),"경로 확인")}</dd></div></dl><p class="area-tip">${esc(a.tip)}</p>
  <div class="section-title"><h2>즐길 거리</h2><small>${ps.length}/${a.places.length}곳</small></div>${filters(data.categories,state.category,"data-category")}<div class="place-list">${ps.length?ps.map(p=>placeCard(a,p,false)).join(""):'<p class="empty">이 분류에 등록된 장소가 없습니다.</p>'}</div>
  <div class="section-title"><h2>다음 지역</h2><small>현재 지역 기준</small></div>${a.neighbors.map(id=>{let b=region(id);return b?`<div class="neighbor"><button data-area="${esc(b.id)}"><strong>${esc(b.nameKo)}</strong><small class="neighbor-line">${esc(a.neighborTransport?.[id]||"경로 확인")}</small></button>${link(directions(a.stationQuery,b.stationQuery),"대중교통 경로")}</div>`:""}).join("")}<p class="muted" style="margin-top:8px">표시 이동시간은 대략적인 역 간 이동 기준입니다. 운행·도보·환승은 경로에서 확인하세요.</p>`;
}
function renderFood(){
 $("foodFilterBar").innerHTML=filters(["전체","식사","술안주"],state.foodCategory,"data-food-category");
 const list=foods.filter(f=>(state.foodCategory==="전체"||f.category===state.foodCategory)&&(!state.query||filteredText(state.query,f.nameKo,f.nameJa,f.desc,f.category,f.mapQuery)));
 $("foodGrid").innerHTML=list.length?list.map(f=>`<article class="panel food-card"><img src="${esc(f.img)}" alt="${esc(f.nameKo)}" loading="lazy" decoding="async" width="1200" height="750"><div class="food-body"><span class="category" data-cat="${f.category==="식사"?"맛집":"술집"}">${esc(f.category)}</span><h2>${esc(f.nameKo)}</h2><span class="ja">${esc(f.nameJa)}</span><p>${esc(f.desc)}</p><div class="food-actions">${link(maps(f.mapQuery),"구글지도에서 찾기")}<button class="primary" data-food="${esc(f.id)}">일본인에게 보여주기</button></div></div></article>`).join(""):'<p class="empty">검색된 음식이 없습니다.</p>';
}
function switchTab(tab){if(state.tab===tab)return;state.tab=tab;state.query="";$("searchInput").value="";$("clearSearch").hidden=true;$("mapView").hidden=tab!=="map";$("foodView").hidden=tab!=="food";document.querySelectorAll("[data-tab]").forEach(b=>{b.classList.toggle("active",b.dataset.tab===tab);b.setAttribute("aria-selected",String(b.dataset.tab===tab))});$("searchInput").placeholder=tab==="map"?"지역, 장소, 키워드 검색":"음식명 또는 종류 검색";if(tab==="food")renderFood();else{renderMap();renderRegions();renderDetail()}}
function search(){state.query=$("searchInput").value.trim();$("clearSearch").hidden=!state.query;if(state.tab==="map"){state.category="전체";renderMap();renderRegions();renderDetail()}else renderFood()}
function modal(id){let f=foods.find(x=>x.id===id);if(!f)return;lastFocus=document.activeElement;$("modalFoodImg").src=f.img;$("modalFoodImg").alt=f.nameKo;$("modalFoodKo").textContent=f.nameKo;$("modalFoodJa").textContent=f.nameJa;$("modalPhrase").textContent=f.phrase||f.nameJa+"、お願いします。";$("showModal").showModal();$("modalClose").focus()}
function credits(){$("credits").innerHTML=`<p>행정구역: ${esc(geo.source)} · ${link("https://github.com/hwcharlton/geo-data/tree/v1.0.0","원본 데이터","")}. 관광지역 핀은 대표 지점이며 경계가 아닙니다.</p><p>${data.sources.map(s=>link(s.url,s.label,"")).join(" ")}</p><p>사진: Wikimedia Commons · 크기 조정 및 WebP 변환</p><ul>${Object.entries(photos).map(([id,p])=>`<li>${esc(region(id)?.nameKo||id)}: ${link(p.source,p.title,"")} · ${esc(p.artist)} · ${p.licenseUrl?link(p.licenseUrl,p.license,""):esc(p.license)}</li>`).join("")}</ul>`}
async function init(){
 try{
 cities=await read("./data/cities.json");let city=cities.find(c=>c.default&&c.enabled)||cities.find(c=>c.enabled);if(!city)throw Error("도시 없음");
 const base=city.dataPath||"./data/"+city.id+"/";[data,foods,geo,photos]=await Promise.all([read(base+"districts.json"),read(base+"food.json"),read(base+"map.json"),read(base+"photos.json").catch(()=>({}))]);
 if(!data.districts.length||!foods.length||!geo.wards.length)throw Error("데이터 형식 오류");state.region=areas().find(a=>a.isBase)?.id||areas()[0].id;state.ward=region(state.region).ward;
 $("cityTitle").textContent=city.nameEn.toUpperCase();$("citySelect").replaceChildren(...cities.filter(c=>c.enabled).map(c=>new Option("일본 · "+c.nameKr,c.id)));$("citySelect").disabled=cities.filter(c=>c.enabled).length===1;setMapMode("center");renderRegions();renderWard();renderDetail();credits();
 document.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const ds=b.dataset;if(ds.tab)switchTab(ds.tab);if(ds.area)selectRegion(ds.area,true);if(ds.category){state.category=ds.category;renderDetail();renderMap()}if(ds.foodCategory){state.foodCategory=ds.foodCategory;renderFood()}if(ds.food)modal(ds.food)});
 $("searchInput").addEventListener("input",search);$("clearSearch").addEventListener("click",()=>{$("searchInput").value="";search();$("searchInput").focus()});
 $("centerMap").addEventListener("click",()=>setMapMode("center"));$("fullMap").addEventListener("click",()=>setMapMode("full"));$("zoomIn").addEventListener("click",()=>zoom(.8));$("zoomOut").addEventListener("click",()=>zoom(1.25));$("zoomReset").addEventListener("click",()=>setMapMode(state.mode));
 $("modalClose").addEventListener("click",()=>$("showModal").close());$("showModal").addEventListener("click",e=>{if(e.target===$("showModal"))$("showModal").close()});$("showModal").addEventListener("close",()=>{if(lastFocus?.isConnected)lastFocus.focus();$("modalFoodImg").removeAttribute("src")});
 }catch(e){console.error(e);$("detailPanel").innerHTML='<p class="empty">여행 데이터를 불러오지 못했습니다. GitHub Pages에서 열거나 로컬 HTTP 서버로 실행해 주세요.</p>'; }
}
document.addEventListener("DOMContentLoaded",init);
