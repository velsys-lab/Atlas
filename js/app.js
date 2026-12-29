"use strict";
const $=id=>document.getElementById(id), esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])), norm=v=>String(v??"").normalize("NFKC").toLowerCase().replace(/[\s·・&(),/.-]/g,"");
const NS="http://www.w3.org/2000/svg"; const el=(name,attrs={})=>{let n=document.createElementNS(NS,name);for(let [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n};
const maps=q=>"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(q);
const directions=(from,to)=>"https://www.google.com/maps/dir/?api=1&origin="+encodeURIComponent(from)+"&destination="+encodeURIComponent(to)+"&travelmode=transit";
const link=(url,label="구글지도",klass="maplink")=>`<a class="${klass}" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)}</a>`;
function hotelDirections(destination,origin){
 const params=new URLSearchParams({api:"1",destination});
 if(origin)params.set("origin",origin);
 return "https://www.google.com/maps/dir/?"+params.toString();
}
function hotelDistance(a){
 if(!validCoords(baseHotel?.coordinates)||!validCoords(a.coordinates))return "";
 const rad=v=>v*Math.PI/180, p=baseHotel.coordinates,q=a.coordinates;
 const dlat=rad(q.lat-p.lat),dlon=rad(q.lon-p.lon);
 const t=Math.sin(dlat/2)**2+Math.cos(rad(p.lat))*Math.cos(rad(q.lat))*Math.sin(dlon/2)**2;
 const km=12742*Math.asin(Math.sqrt(Math.min(1,t)));
 return km<1?Math.round(km*1000/10)*10+"m":km.toFixed(1)+"km";
}
function renderHotel(){
 const panel=$("baseHotel");panel.hidden=!baseHotel;$("hotelLegend").hidden=!baseHotel;
 if(!baseHotel)return;
 panel.innerHTML=`<div class="hotel-main"><span class="hotel-symbol" aria-hidden="true">◆</span><div><small>숙소 거점</small><h2>${esc(baseHotel.nameKo)} <span lang="ja">${esc(baseHotel.nameJa)}</span></h2><p lang="ja">${esc(baseHotel.addressJa)}</p></div></div><div class="hotel-actions"><button id="hotelShow" type="button" aria-haspopup="dialog">택시 기사에게 보여주기</button>${link(hotelDirections(baseHotel.mapQuery),"숙소로 길찾기")}</div>`;
 $("hotelModalBody").innerHTML=`<div class="hotel-address-display" lang="ja"><p>${esc(baseHotel.nameJa)}までお願いします。</p><strong>${esc(baseHotel.nameJa)}</strong><p>${esc(baseHotel.addressJa)}</p></div><p class="muted">${esc(baseHotel.stationAccess)}</p>${link(baseHotel.source,"호텔 공식 안내")}`;
 $("hotelShow").addEventListener("click",()=>$("hotelModal").showModal());
}
function transitLink(from,to,override){
 const origin=override?.origin||from.stationQuery,destination=override?.destination||to.stationQuery;
 const specific=Boolean(override?.origin||override?.destination);
 return link(directions(origin,destination),specific?"안내 경로 확인":"대표역 경로")
}
const state={tab:"map",region:"shinjuku",ward:null,query:"",category:"전체",placeArea:"",placePurpose:"전체",placeQuery:"",placeLimit:24,foodCategory:"전체",barsCategory:"전체",mode:"center",view:null};
let data,foods,barsData=null,geo,photos={},cities=[],lastFocus=null,ready=false,baseRegion=null,baseHotel=null;
const areas=()=>data.districts, region=id=>areas().find(x=>x.id===id), ward=id=>geo.wards.find(x=>x.id===id);
async function read(url){const r=await fetch(url);if(!r.ok)throw new Error(url+" "+r.status);return r.json()}
function filteredText(q,...items){const words=String(q).trim().split(/\s+/).map(norm).filter(Boolean);const txt=norm(items.flat(Infinity).join(" "));return words.length>0&&words.every(w=>txt.includes(w))}
function regionMatch(a,q){return filteredText(q,a.id,a.nameKo,a.nameJa,a.tagline,a.summary,a.station,a.stationQuery,a.lines,a.tip,a.zone,a.tags,ward(a.ward)?.name)}
// A place can serve several purposes without duplicating its source record.
const placePurposes=["전체","쇼핑","캐릭터·게임","관광·야경","체험","밤문화 거리","먹거리·술집 구역"];
const characterPlace=p=>/캐릭터|키디랜드|포켓몬|닌텐도|산리오|피규어|건담|게임|만화|애니메이션|sanrio|nintendo|pokemon|kiddy land/i.test([p.name,p.desc,p.mapQuery].join(" "));
function placePurposeMatch(p,purpose){
 if(purpose==="전체")return true;
 if(purpose==="쇼핑")return p.category==="쇼핑";
 if(purpose==="캐릭터·게임")return characterPlace(p);
 if(purpose==="관광·야경")return p.category==="관광"||(p.category==="체험"&&/전망대|야경/.test([p.name,p.desc].join(" ")));
 if(purpose==="체험")return p.category==="체험";
 if(purpose==="밤문화 거리")return p.category==="밤문화";
 if(purpose==="먹거리·술집 구역")return ["맛집","술집"].includes(p.category);
 return false
}
function placeMatch(a,p,q){
 const text=[p.name,p.desc,p.mapQuery].join(" ");
 const aliases=/산리오|sanrio/i.test(text)?"헬로키티 키티 hello kitty サンリオ ハローキティ":"";
 // Do not match a whole district merely because its summary mentions a store.
 return filteredText(q,a.id,a.nameKo,a.nameJa,p.name,p.desc,p.category,p.mapQuery,aliases,characterPlace(p)?"캐릭터 게임":"")
}
const allPlaces=()=>areas().flatMap(a=>a.places.map(p=>({a,p})));
function getPlaces(){return allPlaces().filter(({a,p})=>(state.category==="전체"||state.category===p.category)&&(!state.query||placeMatch(a,p,state.query)))}
function getCatalogPlaces(){return allPlaces().filter(({a,p})=>(!state.placeArea||a.id===state.placeArea)&&placePurposeMatch(p,state.placePurpose)&&(!state.query||placeMatch(a,p,state.query)))}
function featuredPlaces(a){
 const picked=a.places.slice(0,3);
 const add=p=>{if(p&&!picked.includes(p)&&picked.length<5)picked.push(p)};
 a.places.filter(characterPlace).slice(0,2).forEach(add);
 if(!picked.some(p=>p.category==="쇼핑"))add(a.places.find(p=>p.category==="쇼핑"));
 a.places.slice(0,4).forEach(add);
 return picked
}
function purposeForCategory(category){return {"관광":"관광·야경","밤문화":"밤문화 거리","맛집":"먹거리·술집 구역","술집":"먹거리·술집 구역"}[category]||category}

function eligibleRegions(){if(!state.query)return null;return new Set(areas().filter(a=>(state.category==="전체"&&regionMatch(a,state.query))||getPlaces().some(x=>x.a.id===a.id)).map(a=>a.id))}
function preserveFocus(container,render){const node=document.activeElement;const active=container.contains(node);const key=active?focusKey(node):null;const old=key?[...container.querySelectorAll('button,[data-map-key],a')].filter(e=>focusKey(e)===key).indexOf(node):0;render();if(key&&!node.isConnected){const matches=[...container.querySelectorAll('button,[data-map-key],a')].filter(e=>focusKey(e)===key);(matches[old]||matches[0]||container.querySelector('button,[data-map-key],a'))?.focus({preventScroll:true})}}
function focusKey(node){return node.getAttribute('data-map-key')||[...node.attributes].filter(a=>a.name.startsWith('data-')||a.name==='href'||a.name==='id').map(a=>a.name+'='+a.value).join('|')||null}
function activeButton(btn,active){btn.classList.toggle("selected",active);btn.setAttribute("aria-pressed",String(active))}
function svgButton(node,label,handler){node.setAttribute("role","button");node.setAttribute("tabindex","0");node.setAttribute("aria-label",label);node.addEventListener("click",handler);node.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();handler(e)}})}
const fixedMapMedia=matchMedia("(max-width:760px), (hover:none) and (pointer:coarse)");
function syncMapInteraction(){const fixed=fixedMapMedia.matches;$("tokyoMap").setAttribute("aria-label",fixed?"도쿄 관광 지역 지도. 구역 또는 핀을 선택하세요":"도쿄 23구 및 관광 지역 지도. 드래그 또는 방향키로 이동");if(fixed)setMapMode("center")}
function setMapMode(mode){if(fixedMapMedia.matches)mode="center";state.mode=mode;state.view=[...geo[mode]];activeButton($("centerMap"),mode==="center");activeButton($("fullMap"),mode==="full");applyView();if(state.tab==="map")renderMap()}
function applyView(){$("tokyoMap").setAttribute("viewBox",state.view.join(" "))}
function constrainView(){let [x,y,w,h]=state.view;const [fx,fy,fw,fh]=geo.full;state.view=[w>=fw?fx+(fw-w)/2:Math.min(fx+fw-w,Math.max(fx,x)),h>=fh?fy+(fh-h)/2:Math.min(fy+fh-h,Math.max(fy,y)),w,h]}
function pan(dx,dy){if(fixedMapMedia.matches)return;state.view[0]+=dx;state.view[1]+=dy;constrainView();applyView()}
function zoom(factor){if(fixedMapMedia.matches)return;let [x,y,w,h]=state.view;const min=200,max=geo.full[2]*1.15;let newW=Math.min(max,Math.max(min,w*factor));let f=newW/w;state.view=[x+(w-newW)/2,y+(h-h*f)/2,newW,h*f];constrainView();applyView();renderMap()}
function revealPoint([px,py]){if(fixedMapMedia.matches)return;let [x,y,w,h]=state.view;if(px<x+w*.06||px>x+w*.94||py<y+h*.06||py>y+h*.94){state.view=[px-w/2,py-h/2,w,h];constrainView();applyView()}}
function bindPan(){const svg=$("tokyoMap");let drag=null,suppress=false;
 svg.addEventListener("pointerdown",e=>{if(!ready||!e.isPrimary||e.button!==0)return;suppress=false;if(fixedMapMedia.matches)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,view:[...state.view],moved:false}});
 svg.addEventListener("pointermove",e=>{if(fixedMapMedia.matches||!drag||e.pointerId!==drag.id)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<5)return;if(!drag.moved){drag.moved=true;svg.setPointerCapture(e.pointerId);svg.classList.add("dragging")}const ctm=svg.getScreenCTM();if(!ctm)return;state.view=[drag.view[0]-dx/ctm.a,drag.view[1]-dy/ctm.d,drag.view[2],drag.view[3]];constrainView();applyView()});
 const end=e=>{if(!drag||e.pointerId!==drag.id)return;suppress=drag.moved;drag=null;svg.classList.remove("dragging");if(svg.hasPointerCapture(e.pointerId))svg.releasePointerCapture(e.pointerId)};
 svg.addEventListener("pointerup",end);svg.addEventListener("pointercancel",end);svg.addEventListener("lostpointercapture",end);svg.addEventListener("pointerleave",e=>{if(drag&&!drag.moved)end(e)});
 svg.addEventListener("click",e=>{if(suppress){e.stopImmediatePropagation();e.preventDefault();suppress=false}},true);
 svg.addEventListener("keydown",e=>{if(!ready||fixedMapMedia.matches)return;const d=state.view[2]*.12;const moves={ArrowLeft:[-d,0],ArrowRight:[d,0],ArrowUp:[0,-d],ArrowDown:[0,d]};if(moves[e.key]){e.preventDefault();pan(...moves[e.key])}});
}
function scrollToDetail(scroll){if(scroll&&matchMedia("(max-width:760px)").matches)$("detailPanel").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth",block:"start"})}
function isPointerActivation(e){return e?.type==="click"&&e.detail!==0}
function selectWard(id,scroll){state.ward=id;state.query="";$("searchInput").value="";$("clearSearch").hidden=true;let members=areas().filter(a=>a.ward===id);if(members.length===1){selectRegion(members[0].id,scroll)}else {state.region=null;state.category="전체";renderMap();renderWard();renderRegions();renderDetail();scrollToDetail(scroll)}}
function renderWard(){$("wardPanel").hidden=true}
const offsets={shinjuku:[-12,-14,"end"],shibuya:[-13,6,"end"],harajuku:[-13,3,"end"],ebisu:[13,2,"start"],nakameguro:[-12,12,"end"],ginza:[-14,8,"end"],tokyo_shimbashi:[14,-5,"start"],tsukiji:[14,15,"start"],akihabara:[-12,-4,"end"],ueno:[-12,-8,"end"],asakusa:[0,-15,"middle"],skytree:[0,24,"middle"],shimokitazawa:[0,-15,"middle"],toyosu:[0,23,"middle"],odaiba:[12,-9,"start"],roppongi:[12,2,"start"],ikebukuro:[12,-6,"start"]};
const short={harajuku:"하라주쿠",tokyo_shimbashi:"도쿄역",skytree:"스카이트리",odaiba:"오다이바",shimokitazawa:"시모키타자와"};
function renderMap(){const svg=$("tokyoMap");preserveFocus(svg,()=>renderMapContent())}
function labelPlate(t,b,scale){const px=3/scale,py=1.5/scale;const box=el("rect",{x:b.x-px,y:b.y-py,width:b.width+px*2,height:b.height+py*2,rx:3/scale,class:"map-label-bg"});t.before(box);return {x:b.x-px,y:b.y-py,width:b.width+px*2,height:b.height+py*2}}
function renderMapContent(){
 const wgroup=$("mapWards"),pgroup=$("mapRegions");wgroup.replaceChildren();pgroup.replaceChildren();
 const scale=$("tokyoMap").getScreenCTM()?.a||1, eligible=eligibleRegions(),showWards=state.mode==="full"&&state.view[2]>=800;
 for(const w of geo.wards){
  const path=el("path",{d:w.path,fill:w.color,"fill-rule":"evenodd",class:"ward"+(w.id===state.ward?" active":""),"aria-pressed":String(w.id===state.ward),"data-map-key":"ward-"+w.id});svgButton(path,w.name,e=>selectWard(w.id,isPointerActivation(e)));const title=el("title");title.textContent=w.name;path.append(title);wgroup.append(path);
  if(showWards){const [x,y,x2,y2]=w.bounds,[lx,ly]=w.labelXY||[(x+x2)/2,(y+y2)/2];const t=el("text",{x:lx,y:ly,"text-anchor":"middle",class:"ward-label"});t.textContent=w.name;t.style.fontSize=Math.max(12,10/scale)+"px";wgroup.append(t);labelPlate(t,t.getBBox(),scale)}
 }
 if(baseHotel?.mapXY?.length===2){
  const [hx,hy]=baseHotel.mapXY,r=7/scale;
  const marker=el("g",{class:"hotel-marker","pointer-events":"none"});
  const title=el("title");title.textContent=baseHotel.nameKo;
  marker.append(title,el("path",{d:`M ${hx} ${hy-r} L ${hx+r} ${hy} L ${hx} ${hy+r} L ${hx-r} ${hy} Z`,class:"hotel-marker-shape"}));pgroup.append(marker);
 }
 const list=[...areas()].sort((a,b)=>Number(a.id===state.region)-Number(b.id===state.region)), labels=[];
 for(const a of list){
  const active=a.id===state.region;const [x,y]=a.mapXY;const g=el("g",{class:"pin"+(active?" active":""),"aria-pressed":String(active),"data-map-key":"pin-"+a.id,opacity:eligible&&!eligible.has(a.id)?.25:1});
  svgButton(g,a.nameKo,e=>selectRegion(a.id,isPointerActivation(e)));const nearest=Math.min(...areas().filter(b=>b.id!==a.id).map(b=>Math.hypot(x-b.mapXY[0],y-b.mapXY[1])));const hit=Math.min(23/scale,nearest/2-.5);const size=Math.min(Math.max(6,7/scale),hit*.75);
  g.append(el("circle",{cx:x,cy:y,r:hit,fill:"transparent",stroke:"none",class:"pin-hit"}),el("circle",{cx:x,cy:y,r:size,fill:a.color||"#50d7a3",class:"pin-mark"}));
  if(!showWards||active){const [dx,dy,anchor]=offsets[a.id]||[12,0,"start"];const t=el("text",{x:x+dx,y:y+dy,"text-anchor":anchor});t.textContent=short[a.id]||a.nameKo;t.style.fontSize=Math.max(15,11/scale)+"px";g.append(t);labels.push({t,active,g})}
  pgroup.append(g);
 }
 // Keep selected label and suppress colliding labels at compact sizes.
 const taken=[],gap=2/scale,pad=3/scale;for(const {t,active,g} of labels.reverse()){
  const id=g.getAttribute("data-map-key").slice(4),[x,y]=region(id).mapXY,original=[+t.getAttribute("x"),+t.getAttribute("y"),t.getAttribute("text-anchor")];
  const positions=[original,[x+10/scale,y+4/scale,"start"],[x-10/scale,y+4/scale,"end"],[x,y-10/scale,"middle"],[x,y+18/scale,"middle"],[x+9/scale,y-9/scale,"start"],[x-9/scale,y-9/scale,"end"]];
  let chosen=false;
  for(const [tx,ty,anchor] of positions){
   t.setAttribute("x",tx);t.setAttribute("y",ty);t.setAttribute("text-anchor",anchor);
   const raw=t.getBBox(),b={x:raw.x-pad,y:raw.y-pad,width:raw.width+pad*2,height:raw.height+pad*2};
   const overlaps=taken.some(q=>b.x<q.x+q.width+gap&&b.x+b.width+gap>q.x&&b.y<q.y+q.height+gap&&b.y+b.height+gap>q.y);
   const coversHotel=baseHotel?.mapXY&&baseHotel.mapXY[0]>b.x-gap-7/scale&&baseHotel.mapXY[0]<b.x+b.width+gap+7/scale&&baseHotel.mapXY[1]>b.y-gap-7/scale&&baseHotel.mapXY[1]<b.y+b.height+gap+7/scale;
   const coversPin=coversHotel||areas().some(a=>a.id!==id&&a.mapXY[0]>b.x-gap&&a.mapXY[0]<b.x+b.width+gap&&a.mapXY[1]>b.y-gap&&a.mapXY[1]<b.y+b.height+gap);
   const [vx,vy,vw,vh]=state.view,clipped=b.x<vx||b.y<vy||b.x+b.width>vx+vw||b.y+b.height>vy+vh;
   if(!overlaps&&!coversPin&&!clipped){labelPlate(t,raw,scale);taken.push(b);chosen=true;break}
  }
  if(!chosen){if(active){t.setAttribute("x",original[0]);t.setAttribute("y",original[1]);t.setAttribute("text-anchor",original[2]);taken.push(labelPlate(t,t.getBBox(),scale))}else t.remove()}
 }
}
function renderRegions(){const panel=$("districtChips"),eligible=eligibleRegions(),list=areas().filter(a=>!eligible||eligible.has(a.id));$("regionCount").textContent=list.length+"곳";preserveFocus(panel,()=>{panel.innerHTML=list.length?list.map(a=>`<button class="region-button ${a.id===state.region?"selected":""}" aria-pressed="${a.id===state.region}" data-area="${esc(a.id)}"><span class="dot" style="--dot:${esc(a.color)}"></span>${esc(a.nameKo)}</button>`).join(""):'<p class="empty">검색된 지역 없음</p>'})}
function selectRegion(id,scroll){if(!region(id))return;state.region=id;state.ward=region(id).ward;state.category="전체";state.query="";$("searchInput").value="";$("clearSearch").hidden=true;revealPoint(region(id).mapXY);renderMap();renderWard();renderRegions();renderDetail();scrollToDetail(scroll)}
function filters(items,selected,attr){return `<div class="filters" aria-label="분류 필터">${items.map(c=>`<button ${attr}="${esc(c)}" class="${c===selected?"selected":""}" aria-pressed="${c===selected}">${esc(c)}</button>`).join("")}</div>`}
function compactPlace(a,p,showArea){return `<article class="compact-place"><div><span class="category" data-cat="${esc(p.category)}">${esc(p.category)}</span><h3>${esc(p.name)}</h3>${showArea?`<button class="compact-area" type="button" data-area="${esc(a.id)}">${esc(a.nameKo)} 지역</button>`:""}</div>${link(maps(p.mapQuery),"지도")}</article>`}
function catalogPlaceCard(a,p){
 return `<article class="panel catalog-place"><div class="catalog-place-header"><span class="category" data-cat="${esc(p.category)}">${esc(p.category)}</span><span class="catalog-area">${esc(a.nameKo)}</span></div><h3>${esc(p.name)}</h3><p class="catalog-description">${esc(p.desc)}</p><div class="catalog-actions"><button type="button" data-place-region="${esc(a.id)}">지역 지도</button>${link(maps(p.mapQuery),"구글지도")}</div></article>`
}
function renderPlaces(){
 preserveFocus($("placesView"),()=>{
  $("placeArea").value=state.placeArea;
  $("placeFilterBar").innerHTML=filters(placePurposes,state.placePurpose,"data-place-purpose");
  const list=getCatalogPlaces(),shown=list.slice(0,state.placeLimit);
  $("placeCount").textContent=shown.length+" / "+list.length+"곳";
  $("placesGrid").innerHTML=shown.length?shown.map(({a,p})=>catalogPlaceCard(a,p)).join(""):'<p class="empty">검색된 장소가 없습니다. 검색어나 필터를 바꿔보세요.</p>';
  $("morePlaces").hidden=shown.length>=list.length;
  $("morePlaces").textContent=Math.min(24,list.length-shown.length)+"곳 더 보기";
 })
}
function focusPlaces(){const heading=$("placesTitle");heading.focus({preventScroll:true});window.scrollTo({top:0,behavior:"instant"})}
function browsePlaces(areaId="",query="",purpose="전체"){
 state.placeArea=areaId;state.placePurpose=placePurposes.includes(purpose)?purpose:"전체";state.placeQuery=query;state.placeLimit=24;
 switchTab("places");focusPlaces()
}
function openPlaceRegion(id){
 switchTab("map");selectRegion(id,false);
 const h=$("detailPanel").querySelector(".region-head h2");
 if(h){h.tabIndex=-1;h.focus({preventScroll:true})}
 $("detailPanel").scrollIntoView({behavior:"instant",block:"start"})
}

function renderDetail(){preserveFocus($("detailPanel"),renderDetailContent)}
function renderDetailContent(){
 let panel=$("detailPanel");
 if(state.query.trim()){
  const q=state.query, matches=getPlaces(),matchingAreas=areas().filter(a=>regionMatch(a,q));
  panel.innerHTML=`<div class="section-title"><h2>검색 결과</h2><small>${matches.length}곳</small></div><p class="muted">“${esc(q)}”</p>${filters(data.categories,state.category,"data-category")}
  ${matchingAreas.length?`<div class="map-search-regions">${matchingAreas.map(a=>`<button type="button" data-area="${esc(a.id)}">${esc(a.nameKo)} 지역</button>`).join("")}</div>`:""}
  <div class="place-list">${matches.length?matches.slice(0,5).map(({a,p})=>compactPlace(a,p,true)).join(""):'<p class="empty">해당하는 장소가 없습니다. 다른 검색어나 분류를 선택하세요.</p>'}</div>
  ${matches.length?`<button type="button" class="browse-all" data-browse-search>장소 탭에서 검색 이어가기</button>`:""}`;return;
 }
 if(!state.region){
  const w=ward(state.ward), members=areas().filter(a=>a.ward===w.id);
  panel.innerHTML=`<div class="region-head"><h2>${esc(w.name)} <span>행정구역</span></h2>${link(maps(w.id+" City Tokyo Japan"),"지도 보기")}</div><p class="muted">${members.length?"이 구에서 탐색할 관광지역을 선택하세요.":"이 구에는 아직 등록된 관광지역이 없습니다."}</p><div class="place-list" style="margin-top:14px">${members.map(a=>`<article class="place">${photos[a.id]?`<img class="hero-photo" src="${esc(photos[a.id].src)}" alt="${esc(a.nameKo)}" loading="lazy" decoding="async">`:""}<h3>${esc(a.nameKo)}</h3><p>${esc(a.tagline)}</p><button data-area="${esc(a.id)}">지역 상세 보기</button></article>`).join("")}</div>`;return;
 }
 const a=region(state.region), ph=photos[a.id];const ps=featuredPlaces(a);
 panel.innerHTML=`${ph?`<img class="hero-photo${a.id==="skytree"?" portrait":""}" src="${esc(ph.src)}" alt="${esc(a.nameKo)} 대표 사진" decoding="async"><a class="photo-credit" href="${esc(ph.source)}" target="_blank" rel="noopener noreferrer">${esc(ph.artist||"Wikimedia Commons")} · ${esc(ph.license)} · 사진 출처</a>`:""}
  <div class="region-head"><h2>${esc(a.nameKo)} <span><b lang="ja">${esc(a.nameJa)}</b> · ${esc(ward(a.ward)?.name||"")}</span></h2><div class="region-map-actions">${link(maps(a.stationQuery),"역 지도")}${validCoords(a.coordinates)?`<button type="button" data-detail-map="${esc(a.id)}" aria-haspopup="dialog">상세 지도</button>`:""}</div></div><p class="tagline">${esc(a.tagline)}</p><p class="summary">${esc(a.summary)}</p><div class="tags">${a.tags.map(t=>`<span class="tag">${esc(t)}</span>`).join("")}</div>
  <dl class="facts"><div><dt>추천 시간</dt><dd>${esc(a.bestTime)}</dd></div><div><dt>대표 역</dt><dd>${esc(a.station)}</dd></div><div><dt>철도</dt><dd>${esc(a.lines)}</dd></div>${baseHotel?`<div><dt>숙소 기준</dt><dd>${hotelDistance(a)?`대표 지점까지 직선 약 ${esc(hotelDistance(a))} · `:""}${link(hotelDirections(a.stationQuery,baseHotel.mapQuery),"숙소 출발 경로")}</dd></div>`:""}${a.transitFromShinjuku&&a.id!==baseRegion?.id?`<div><dt>${esc(baseRegion?.nameKo||"신주쿠")} 역간</dt><dd>${esc(a.transitFromShinjuku)} · ${transitLink(baseRegion||{stationQuery:"Shinjuku Station Tokyo"},a,a.baseRoute)}</dd></div>`:""}</dl><p class="area-tip">${esc(a.tip)}</p>
  <div class="section-title"><h2>대표 장소</h2><small>${ps.length}/${a.places.length}곳</small></div><div class="place-list compact-list">${ps.length?ps.map(p=>compactPlace(a,p,false)).join(""):'<p class="empty">등록된 장소가 없습니다.</p>'}</div>
  <button type="button" class="browse-all" data-browse-area="${esc(a.id)}">이 지역 장소 전체 보기 (${a.places.length}곳) →</button>
  <div class="section-title"><h2>다음 지역</h2><small>현재 지역 기준</small></div>${a.neighbors.map(id=>{let b=region(id);return b?`<div class="neighbor"><button data-area="${esc(b.id)}"><strong>${esc(b.nameKo)}</strong><small class="neighbor-line">${esc(a.neighborTransport?.[id]||"경로 확인")}</small></button>${transitLink(a,b,a.neighborRoutes?.[id])}</div>`:""}).join("")}<p class="muted" style="margin-top:8px">숙소 기준 거리는 대표 지점까지의 직선거리이며 실제 이동거리와 다릅니다. 이동시간은 대략적인 역 간 기준입니다. 대표역 경로는 안내에 나온 역과 다를 수 있으니 실제 출발역·도착역 및 환승을 확인하세요.</p>`;
}
function renderFood(){preserveFocus($("foodView"),renderFoodContent)}
function renderFoodContent(){
 $("foodFilterBar").innerHTML=filters(["전체",...new Set(foods.map(f=>f.category).filter(Boolean))],state.foodCategory,"data-food-category");
 const list=foods.filter(f=>(state.foodCategory==="전체"||f.category===state.foodCategory)&&(!state.query||filteredText(state.query,f.nameKo,f.nameJa,f.desc,f.category,f.mapQuery,f.spots?.flatMap(s=>[s.name,s.areaName,s.note]))));
 $("foodGrid").innerHTML=list.length?list.map(f=>`<article class="panel food-card"><img src="${esc(f.img)}" alt="${esc(f.nameKo)}" loading="lazy" decoding="async" width="1200" height="900"><div class="food-body"><span class="category" data-cat="${f.category==="식사"?"맛집":f.category==="술안주"?"술집":esc(f.category)}">${esc(f.category)}</span><h2>${esc(f.nameKo)}</h2><span class="ja" lang="ja">${esc(f.nameJa)}</span><p>${esc(f.desc)}</p><div class="food-actions">${f.spots?.length?`<button type="button" data-food-spots="${esc(f.id)}" aria-haspopup="dialog">추천 가게 (${f.spots.length})</button>`:""}<button type="button" class="primary" data-food="${esc(f.id)}" aria-haspopup="dialog">일본인에게 보여주기</button>${link(maps(f.mapQuery),"구글지도에서 찾기")}</div></div></article>`).join(""):'<p class="empty">검색된 음식이 없습니다.</p>';
}
const barItems=()=>Array.isArray(barsData?.bars)?barsData.bars:[];
const catalog=kind=>kind==="bars"?barItems():foods;
const spotSearchFields=f=>f.spots?.flatMap(s=>[s.name,s.areaName,s.note,s.mapQuery]);
function renderBars(){preserveFocus($("barsView"),()=>{
 const items=barItems(), categories=["전체",...new Set([...(Array.isArray(barsData?.categories)?barsData.categories:[]),...items.map(b=>b.category)].filter(c=>c&&c!=="전체"))];
 $("barsFilterBar").innerHTML=filters(categories,state.barsCategory,"data-bars-category");
 const list=items.filter(b=>(state.barsCategory==="전체"||b.category===state.barsCategory)&&(!state.query||filteredText(state.query,b.nameKo,b.nameJa,b.category,b.vibe,b.drinks,b.desc,b.tip,b.mapQuery,spotSearchFields(b))));
 $("barsGrid").innerHTML=list.length?list.map(b=>`<article class="panel food-card bar-card"><img src="${esc(b.img)}" alt="${esc(b.nameKo)} 분위기 예시" loading="lazy" decoding="async" width="1200" height="900"><div class="food-body"><span class="category" data-cat="${esc(b.category)}">${esc(b.category)}</span><h2>${esc(b.nameKo)}</h2><span class="ja" lang="ja">${esc(b.nameJa)}</span><dl class="bar-facts"><div><dt>분위기</dt><dd>${esc(b.vibe)}</dd></div><div><dt>주류</dt><dd>${esc(b.drinks)}</dd></div></dl><p>${esc(b.desc)}</p>${b.tip?`<p class="bar-tip"><strong>방문 팁</strong> ${esc(b.tip)}</p>`:""}<div class="food-actions">${b.spots?.length?`<button type="button" data-bar-spots="${esc(b.id)}" aria-haspopup="dialog">추천 가게 (${b.spots.length})</button>`:""}<button type="button" class="primary" data-bar="${esc(b.id)}" aria-haspopup="dialog">일본인에게 보여주기</button>${link(maps(b.mapQuery),"구글지도에서 찾기")}</div></div></article>`).join(""):'<p class="empty">검색된 술집 유형이 없습니다.</p>';
 const caution=barsData?.caution, notes=Array.isArray(caution?.items)?caution.items:[];
 $("barsCaution").hidden=!notes.length;$("barsCautionTitle").textContent=caution?.title||"방문 전 주의사항";$("barsCautionItems").innerHTML=notes.map(n=>`<li>${esc(n)}</li>`).join("");
})}
function spotsModal(id,kind="food"){
 let f=catalog(kind).find(x=>x.id===id);if(!f||!f.spots?.length)return;
 lastFocus=document.activeElement;
 $("spotsCat").textContent=f.category;
 $("spotsTitle").textContent=f.nameKo+" 추천 가게";
 $("spotsJa").textContent=f.nameJa;
 $("spotsBody").innerHTML=`<div class="spots-quick">${link(maps(f.mapQuery),"도쿄 전체 검색")}<button type="button" class="primary" data-spots-phrase="${esc(f.id)}" data-spots-kind="${kind}">일본인에게 보여주기</button></div><div class="spot-list">${f.spots.map(s=>`<article class="spot-card${state.query&&filteredText(state.query,s.name,s.areaName,s.note,s.mapQuery)?" spot-match":""}"><div class="spot-top"><h3>${esc(s.name)}</h3><span class="tag">${esc(s.areaName)}</span></div><p>${esc(s.note)}</p><div class="spot-actions">${s.areaId&&region(s.areaId)?`<button type="button" class="spot-area" data-spot-area="${esc(s.areaId)}">${esc(region(s.areaId).nameKo)} 지도 보기</button>`:"<span></span>"}${link(maps(s.mapQuery),"구글지도에서 보기")}</div></article>`).join("")}</div><p class="muted">영업시간·휴무·웨이팅·예약 여부는 방문 전 Google Maps에서 확인하세요.</p>`;
 $("spotsModal").showModal();$("spotsModal").scrollTop=0;$("spotsClose").focus();
}
function switchTab(tab){if(state.tab===tab||!["map","places","food","bars"].includes(tab)||(tab==="bars"&&!barItems().length))return;state.tab=tab;state.query=tab==="places"?state.placeQuery:"";$("searchInput").value=state.query;$("clearSearch").hidden=!state.query;for(const t of ["map","places","food","bars"])$(t+"View").hidden=t!==tab;document.querySelectorAll("[data-tab]").forEach(b=>{b.classList.toggle("active",b.dataset.tab===tab);b.setAttribute("aria-pressed",String(b.dataset.tab===tab))});$("searchInput").placeholder=tab==="map"?"지역, 장소, 키워드 검색":tab==="places"?"장소, 지역, 캐릭터·게임 등 검색":tab==="food"?"음식명, 가게명, 지역 검색":"술집, 분위기, 주류, 지역 검색";$("searchInput").setAttribute("aria-label",$("searchInput").placeholder);if(tab==="places")renderPlaces();else if(tab==="food")renderFood();else if(tab==="bars")renderBars();else{state.category="전체";renderMap();renderRegions();renderDetail()}}
function search(){state.query=$("searchInput").value.trim();$("clearSearch").hidden=!state.query;if(state.tab==="map"){state.category="전체";renderMap();renderRegions();renderDetail()}else if(state.tab==="places"){state.placeQuery=state.query;state.placeLimit=24;renderPlaces()}else if(state.tab==="bars")renderBars();else renderFood()}
function modal(id,keepFocus,kind="food"){let f=catalog(kind).find(x=>x.id===id);if(!f)return;if(!keepFocus)lastFocus=document.activeElement;const isBar=kind==="bars";$("modalFoodImg").src=f.img;$("modalFoodImg").alt=f.nameKo+(isBar?" 분위기 예시":"");$("modalFoodKo").textContent=f.nameKo;$("modalFoodJa").textContent=f.nameJa;$("modalPhrase").textContent=f.phrase||f.nameJa+(isBar?"を探しています。":"、お願いします。");$("modalPhraseHint").textContent=isBar?"직원에게 이 문장을 보여주세요.":"이 메뉴를 부탁합니다.";$("modalNearbyJa").textContent=isBar?"近くにこういうお店はありますか？":"これ、近くで美味しいお店ありますか？";$("modalNearbyKo").textContent=isBar?"근처에 이런 술집이 있나요?":"이거, 근처에 맛있는 가게 있나요?";$("showModal").showModal();$("showModal").scrollTop=0;$("modalClose").focus()}
// District-level map. No API key or server required. Create only while dialog is open.
const detailColors={"쇼핑":"#61bcf3","맛집":"#f2bc69","술집":"#ce99ef","밤문화":"#f18fb2","관광":"#7bd8c5","체험":"#f2e184"};
const validCoords=c=>c&&Number.isFinite(c.lat)&&Number.isFinite(c.lon)&&Math.abs(c.lat)<=90&&Math.abs(c.lon)<=180;
const latLng=c=>[c.lat,c.lon];
let detailMap=null,detailBounds=null,detailMarkers=[],detailReturnFocus=null,detailResize=null,detailTimer=null,detailBasemapCleanup=null;
function detailColor(category){return detailColors[category]||"#ced6e3"}
function detailBadge(label,color){return `<span class="detail-map-number" style="--marker-color:${color}">${esc(label)}</span>`}
function fitDetailMap(){if(detailMap&&detailBounds){detailMap.invalidateSize({pan:false});detailMap.fitBounds(detailBounds,{padding:[30,35],maxZoom:16,animate:false})}}
function closeDetailMap(){
 clearTimeout(detailTimer);detailBasemapCleanup?.();detailBasemapCleanup=null;detailResize?.disconnect();detailResize=null;
 if(detailMap){detailMap.remove();detailMap=null}detailBounds=null;detailMarkers=[];
 if(detailReturnFocus?.isConnected)detailReturnFocus.focus({preventScroll:true});detailReturnFocus=null
}
function highlightDetailPlace(i){$("detailMapPlaces").querySelectorAll("[data-detail-place]").forEach(b=>b.setAttribute("aria-pressed",String(Number(b.dataset.detailPlace)===i)))}
function selectDetailPlace(i,fromList=false){
 const marker=detailMarkers[i];highlightDetailPlace(i);
 if(marker&&detailMap){if(fromList&&matchMedia("(max-width:760px)").matches){$("detailMapCanvas").scrollIntoView({behavior:"instant",block:"start"});marker.getElement()?.focus({preventScroll:true})}detailMap.panTo(marker.getLatLng(),{animate:false});marker.openPopup()}
}
// Vector backdrop: real OSM-derived roads, railway and parks with a deliberately sparse label set.
const vectorStyleUrl="https://tiles.openfreemap.org/styles/dark";
let vectorLibraryPromise;
function loadVectorLibrary(){
 if(window.maplibregl)return Promise.resolve(window.maplibregl);
 if(!vectorLibraryPromise)vectorLibraryPromise=new Promise((resolve,reject)=>{
  const script=document.createElement("script");script.src="https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js";script.async=true;
  const timer=setTimeout(()=>{script.remove();reject(new Error("Map library timeout"))},5000);
  script.onload=()=>{clearTimeout(timer);window.maplibregl?resolve(window.maplibregl):reject(new Error("Map library unavailable"))};script.onerror=()=>{clearTimeout(timer);script.remove();reject(new Error("Map library unavailable"))};document.head.append(script)
 }).catch(e=>{vectorLibraryPromise=null;throw e});
 return vectorLibraryPromise
}
function simplifyBasemap(style){
 const source=style.layers.find(l=>l["source-layer"]==="transportation")?.source;
 if(!source)throw Error("Vector source unavailable");
 const font=style.layers.find(l=>l.type==="symbol"&&Array.isArray(l.layout?.["text-font"])&&l.layout["text-font"].every(f=>typeof f==="string"))?.layout["text-font"]||["Noto Sans Regular"];
 // Remove arbitrary icons, business labels, building labels, addresses and local street names.
 const layers=style.layers.filter(l=>l.type!=="symbol"&&l["source-layer"]!=="poi"&&l["source-layer"]!=="housenumber").map(l=>{
  const paint={...l.paint},sl=l["source-layer"];
  if(l.type==="background")paint["background-color"]="#182533";
  if(l.type==="fill"||l.type==="fill-extrusion"){if(sl==="building"){paint[l.type+"-color"]="#263645";paint[l.type+"-opacity"]=.38;if(l.type==="fill")paint["fill-outline-color"]="#2b3b49"}else if(l.type==="fill"&&sl==="water")paint["fill-color"]="#183f58";else if(l.type==="fill"&&(sl==="park"||sl==="landcover"))paint["fill-color"]="#24483e"}
  if(l.type==="line"&&sl==="transportation"){
   paint["line-opacity"]=.8;
   if(/rail/i.test(l.id))paint["line-color"]="#748a98";
   else if(/road|highway|street|bridge|tunnel/i.test(l.id)&&!/case|casing|outline|dash/i.test(l.id))paint["line-color"]=["match",["get","class"],["motorway","trunk","primary"],"#56758b",["secondary","tertiary"],"#435e73","#304556"]
  }
  return {...l,paint}
 });
 const names=["coalesce",["get","name:ko"],["get","name:en"],["get","name"]];
 const shops=["any",["==",["get","subclass"],"convenience"],["==",["get","class"],"convenience"]];
 // major road text only; labels are collision-managed by MapLibre, not baked into images.
 layers.push({id:"atlas-major-roads",type:"symbol",source,"source-layer":"transportation_name",minzoom:13,filter:["in",["get","class"],["literal",["motorway","trunk","primary","secondary","tertiary"]]],layout:{"symbol-placement":"line","text-field":names,"text-font":font,"text-size":11,"symbol-spacing":350,"text-max-angle":35},paint:{"text-color":"#a4b6c8","text-halo-color":"#182533","text-halo-width":1}});
 layers.push({id:"atlas-convenience-dots",type:"circle",source,"source-layer":"poi",minzoom:14.75,filter:shops,paint:{"circle-radius":3,"circle-color":"#adc7c4","circle-stroke-color":"#172332","circle-stroke-width":1}});
 layers.push({id:"atlas-convenience-names",type:"symbol",source,"source-layer":"poi",minzoom:15,filter:shops,layout:{"text-field":["coalesce",["get","name:ko"],["get","name:en"],["get","name"],"Shop"],"text-font":font,"text-size":10,"text-offset":[0,0.7],"text-anchor":"top","text-padding":6,"text-max-width":10},paint:{"text-color":"#c6d9d8","text-halo-color":"#182533","text-halo-width":1}});
 return {...style,layers}
}
function startRasterBasemap(map){
  let tileLoaded=false,tileFailed=false;const tiles=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>',className:"atlas-dark-tiles",keepBuffer:1});
  const reportTiles=()=>{if(detailMap!==map)return;$("detailMapStatus").textContent=tileFailed?(tileLoaded?"일부 지도 타일을 불러오지 못했습니다. 장소 목록과 구글지도 링크를 이용할 수 있습니다.":"지도 배경을 불러오지 못했습니다. 장소 위치와 구글지도 링크를 이용하세요."):(tileLoaded?"기본 지도 · 지도 이동·확대 가능":"지도를 불러오는 중…")};
  tiles.on("tileload",()=>{tileLoaded=true;reportTiles()});tiles.on("tileerror",()=>{tileFailed=true;reportTiles()});
  detailTimer=setTimeout(()=>{if(!tileLoaded){tileFailed=true;reportTiles()}},7000);
  tiles.addTo(map)
}
function startDetailBasemap(map){
 let stopped=false,vector=null,holder=null,timeout=null,loaded=false;
 const controller=new AbortController(),active=()=>!stopped&&detailMap===map;
 const attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · <a href="https://openmaptiles.org/">OpenMapTiles</a> · <a href="https://openfreemap.org/">OpenFreeMap</a>';
 const sync=()=>{if(!active()||!vector)return;const c=map.getCenter();vector.jumpTo({center:[c.lng,c.lat],zoom:map.getZoom()-1})};
 const resize=()=>{if(!active()||!vector)return;vector.resize();sync()};
 function dispose(){clearTimeout(timeout);controller.abort();map.off("move zoom",sync);map.off("resize",resize);if(vector){vector.remove();vector=null}holder?.remove();holder=null;map.attributionControl.removeAttribution(attribution)}
 function fallback(){if(!active())return;dispose();stopped=true;startRasterBasemap(map)}
 detailBasemapCleanup=()=>{stopped=true;dispose()};
 timeout=setTimeout(fallback,9000);
 (async()=>{try{
  const [lib,response]=await Promise.all([loadVectorLibrary(),fetch(vectorStyleUrl,{signal:controller.signal})]);
  if(!response.ok)throw Error("Vector style HTTP "+response.status);
  const style=simplifyBasemap(await response.json());if(!active())return;
  if(lib.supported&&!lib.supported())throw Error("WebGL unavailable");
  holder=document.createElement("div");holder.className="atlas-vector-map";holder.setAttribute("aria-hidden","true");$("detailMapCanvas").prepend(holder);
  const c=map.getCenter();vector=new lib.Map({container:holder,style,center:[c.lng,c.lat],zoom:map.getZoom()-1,interactive:false,attributionControl:false,fadeDuration:0,renderWorldCopies:false});
  map.on("move zoom",sync);map.on("resize",resize);map.attributionControl.addAttribution(attribution);
  vector.on("error",()=>{if(!loaded)fallback()});
  vector.on("load",()=>{if(!active())return;loaded=true;clearTimeout(timeout);$("detailMapStatus").textContent="간소화 지도 · 이동·확대 가능";const legend=document.createElement("span");legend.innerHTML='<i class="convenience-dot" aria-hidden="true"></i> 편의점 (확대 시)';$("detailMapLegend").append(legend);resize()});
  resize()
 }catch(e){fallback()}})()
}
function openDetailMap(id){
 const a=region(id),dialog=$("detailMapModal");if(!a||!validCoords(a.coordinates)||dialog.open)return;
 detailReturnFocus=document.activeElement;
 const entries=[{name:a.station,category:"대표역",desc:"지역 이동의 기준이 되는 대표 역입니다.",mapQuery:a.stationQuery,coordinates:a.coordinates},...a.places];
 $("detailMapTitle").textContent=a.nameKo+" 상세 지도";$("detailMapStationLink").href=maps(a.stationQuery);
 $("detailMapLegend").innerHTML=[["대표역","#50d7a3"],...Object.entries(detailColors).filter(([k])=>entries.some(p=>p.category===k))].map(([k,c])=>`<span>${detailBadge(k==="대표역"?"역":"",c)}${esc(k)}</span>`).join("");
 $("detailMapPlaces").innerHTML=entries.map((p,i)=>`<article class="detail-map-place"><button type="button" data-detail-place="${i}" aria-pressed="false">${detailBadge(i||"역",i?detailColor(p.category):"#50d7a3")}<span><small>${esc(p.category)}</small><strong>${esc(p.name)}</strong></span></button>${link(maps(p.mapQuery),"구글지도")}<p>${esc(p.desc)}</p></article>`).join("");
 $("detailMapStatus").textContent="지도를 불러오는 중…";$("detailMapCanvas").hidden=false;$("detailMapFit").disabled=false;
 dialog.showModal();dialog.scrollTop=0;$("detailMapClose").focus();
 if(!window.L){$("detailMapCanvas").hidden=true;$("detailMapFit").disabled=true;$("detailMapStatus").textContent="지도 기능을 불러오지 못했습니다. 아래 장소 목록과 구글지도 링크를 이용하세요.";return}
 try{
  const map=detailMap=L.map("detailMapCanvas",{zoomControl:true,fadeAnimation:false,zoomAnimation:false,scrollWheelZoom:false,zoomSnap:0.25,zoomDelta:0.5,attributionControl:true,minZoom:10,maxZoom:19});
  const points=entries.filter(p=>validCoords(p.coordinates)).map(p=>latLng(p.coordinates));detailBounds=L.latLngBounds(points);fitDetailMap();
  entries.forEach((p,i)=>{
   if(!validCoords(p.coordinates)){const b=$("detailMapPlaces").querySelector(`[data-detail-place="${i}"]`);b.disabled=true;return}
   const color=i?detailColor(p.category):"#50d7a3",label=i||"역";
   const icon=L.divIcon({className:"atlas-detail-pin"+(i?"":" atlas-station-pin"),html:detailBadge(label,color),iconSize:[30,30],iconAnchor:[15,15],popupAnchor:[0,-17]});
   const marker=L.marker(latLng(p.coordinates),{icon,title:p.name,alt:p.name,keyboard:true,zIndexOffset:i?0:500}).addTo(map);
   marker.bindPopup(`<div class="atlas-map-popup"><small>${esc(p.category)}</small><strong>${esc(p.name)}</strong><p>${esc(p.desc)}</p>${link(maps(p.mapQuery),"구글지도에서 보기")}</div>`,{maxWidth:235,minWidth:120,autoPanPadding:[14,14]});
   marker.on("click",()=>highlightDetailPlace(i));marker.on("popupopen",()=>highlightDetailPlace(i));
   const node=marker.getElement();if(node){node.setAttribute("role","button");node.setAttribute("aria-label",p.name+" "+p.category);node.addEventListener("keydown",e=>{if(e.key===" "){e.preventDefault();e.stopPropagation();selectDetailPlace(i)}})}
   if(!i)marker.bindTooltip(esc(a.station),{permanent:true,direction:"bottom",offset:[0,14],className:"atlas-station-label"});
   detailMarkers[i]=marker
  });
  // Bounds first, then tile requests; only visible viewport tiles are requested.
  fitDetailMap();startDetailBasemap(map);requestAnimationFrame(()=>{if(detailMap===map)fitDetailMap()});
  if(window.ResizeObserver){let width=$("detailMapCanvas").clientWidth,height=$("detailMapCanvas").clientHeight;detailResize=new ResizeObserver(()=>{const canvas=$("detailMapCanvas");if(detailMap===map&&(width!==canvas.clientWidth||height!==canvas.clientHeight)){width=canvas.clientWidth;height=canvas.clientHeight;fitDetailMap()}});detailResize.observe($("detailMapCanvas"))}
 }catch(e){detailBasemapCleanup?.();detailBasemapCleanup=null;if(detailMap){detailMap.remove();detailMap=null}clearTimeout(detailTimer);$("detailMapCanvas").hidden=true;$("detailMapFit").disabled=true;$("detailMapStatus").textContent="지도를 표시할 수 없습니다. 아래 장소 목록과 구글지도 링크를 이용하세요."}
}
function catalogCredits(items,label,id){const entries=items.filter(f=>f.photoCredit);return entries.length?`<p>${label} (${entries.length}종): Wikimedia Commons · 크기 조정 및 JPEG 변환</p><ul id="${id}">${entries.map(f=>{const p=f.photoCredit;return `<li>${esc(f.nameKo)}: ${link(p.source,p.title,"")} · ${esc(p.artist)} · ${p.licenseUrl?link(p.licenseUrl,p.license,""):esc(p.license)}</li>`}).join("")}</ul>`:""}
function credits(){$("credits").innerHTML=`<p>행정구역: ${esc(geo.source)} · ${link("https://github.com/hwcharlton/geo-data/tree/v1.0.0","원본 데이터","")}. 관광지역 핀은 대표 지점이며 경계가 아닙니다.</p><p>${data.sources.map(s=>link(s.url,s.label,"")).join(" ")}</p><p>지역 사진: Wikimedia Commons · 크기 조정 및 WebP 변환</p><ul>${Object.entries(photos).map(([id,p])=>`<li>${esc(region(id)?.nameKo||id)}: ${link(p.source,p.title,"")} · ${esc(p.artist)} · ${p.licenseUrl?link(p.licenseUrl,p.license,""):esc(p.license)}</li>`).join("")}</ul>${catalogCredits(foods,"음식 사진","foodPhotoCredits")}${catalogCredits(barItems(),"술집 유형 예시 사진","barPhotoCredits")}`}
async function init(){
 const controls=[...document.querySelectorAll(".header button,.header input,.map-mode button,.zoom-controls button,#citySelect")];controls.forEach(b=>b.disabled=true);$("retryLoad").addEventListener("click",()=>location.reload());
 try{
 cities=await read("./data/cities.json");let city=cities.find(c=>c.default&&c.enabled)||cities.find(c=>c.enabled);if(!city)throw Error("도시 없음");
 const base=city.dataPath||"./data/"+city.id+"/";[data,foods,geo,photos,barsData,baseHotel]=await Promise.all([read(base+"districts.json"),read(base+"food.json"),read(base+"map.json"),read(base+"photos.json").catch(()=>({})),read(base+"bars.json").catch(()=>null),read(base+"base.json").catch(()=>null)]);document.querySelector('[data-tab="bars"]').hidden=!barItems().length;
 if(!data.districts.length||!foods.length||!geo.wards.length)throw Error("데이터 형식 오류");baseRegion=areas().find(a=>a.id===baseHotel?.regionId)||areas().find(a=>a.isBase)||areas()[0];state.region=baseRegion.id;state.ward=region(state.region).ward;
 $("cityTitle").textContent=city.nameEn.toUpperCase();$("citySelect").replaceChildren(...cities.filter(c=>c.enabled).map(c=>new Option("일본 · "+c.nameKr,c.id)));controls.forEach(b=>b.disabled=false);$("citySelect").disabled=true;ready=true;$("placeArea").replaceChildren(new Option("전체 지역",""),...areas().map(a=>new Option(a.nameKo,a.id)));renderHotel();$("hotelClose").addEventListener("click",()=>$("hotelModal").close());$("hotelModal").addEventListener("close",()=>$("hotelShow")?.focus());bindPan();setMapMode("center");syncMapInteraction();renderRegions();renderWard();renderDetail();credits();
 document.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const ds=b.dataset;if(ds.tab)switchTab(ds.tab);if(ds.browseArea)browsePlaces(ds.browseArea);if(ds.browseSearch!==undefined)browsePlaces("",state.query,purposeForCategory(state.category));if(ds.placePurpose){state.placePurpose=ds.placePurpose;state.placeLimit=24;renderPlaces()}if(ds.placeRegion)openPlaceRegion(ds.placeRegion);if(ds.detailMap)openDetailMap(ds.detailMap);if(ds.detailPlace!==undefined)selectDetailPlace(Number(ds.detailPlace),true);if(ds.area)selectRegion(ds.area,e.detail!==0);if(ds.category){state.category=ds.category;renderDetail();renderMap();renderRegions()}if(ds.foodCategory){state.foodCategory=ds.foodCategory;renderFood()}if(ds.barsCategory){state.barsCategory=ds.barsCategory;renderBars()}if(ds.food)modal(ds.food);if(ds.bar)modal(ds.bar,false,"bars");if(ds.barSpots)spotsModal(ds.barSpots,"bars");if(ds.foodSpots)spotsModal(ds.foodSpots);if(ds.spotsPhrase){$("spotsModal").close();modal(ds.spotsPhrase,true,ds.spotsKind||"food")}if(ds.spotArea){lastFocus=null;$("spotsModal").close();switchTab("map");selectRegion(ds.spotArea,false);const heading=$("detailPanel").querySelector(".region-head h2");if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}$("detailPanel").scrollIntoView({behavior:"instant",block:"start"})}});
 $("placeArea").addEventListener("change",()=>{state.placeArea=$("placeArea").value;state.placeLimit=24;renderPlaces()});
 $("resetPlaceFilters").addEventListener("click",()=>{state.placeArea="";state.placePurpose="전체";$("searchInput").value="";search();$("placeArea").focus()});
 $("morePlaces").addEventListener("click",()=>{const first=state.placeLimit;state.placeLimit+=24;renderPlaces();const heading=$("placesGrid").children[first]?.querySelector("h3");if(heading){heading.tabIndex=-1;heading.focus()}});
 $("searchInput").addEventListener("input",search);$("clearSearch").addEventListener("click",()=>{$("searchInput").value="";search();$("searchInput").focus()});
 $("centerMap").addEventListener("click",()=>setMapMode("center"));$("fullMap").addEventListener("click",()=>setMapMode("full"));$("zoomIn").addEventListener("click",()=>zoom(.8));$("zoomOut").addEventListener("click",()=>zoom(1.25));$("zoomReset").addEventListener("click",()=>setMapMode(state.mode));
 $("detailMapClose").addEventListener("click",()=>$("detailMapModal").close());$("detailMapFit").addEventListener("click",fitDetailMap);$("detailMapModal").addEventListener("close",closeDetailMap);$("detailMapModal").addEventListener("click",e=>{if(e.target===$("detailMapModal")){const b=e.target.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)e.target.close()}});
 $("modalClose").addEventListener("click",()=>$("showModal").close());$("showModal").addEventListener("click",e=>{if(e.target===$("showModal"))$("showModal").close()});$("showModal").addEventListener("close",()=>{if(lastFocus?.isConnected)lastFocus.focus();$("modalFoodImg").removeAttribute("src")});
 $("spotsClose").addEventListener("click",()=>$("spotsModal").close());$("spotsModal").addEventListener("click",e=>{if(e.target===$("spotsModal"))$("spotsModal").close()});$("spotsModal").addEventListener("close",()=>{if(!$("showModal").open&&lastFocus?.isConnected)lastFocus.focus()});
 }catch(e){ready=false;controls.forEach(b=>b.disabled=true);$("loadError").hidden=false;console.error(e);$("detailPanel").innerHTML='<p class="empty">여행 데이터를 불러오지 못했습니다. GitHub Pages에서 열거나 로컬 HTTP 서버로 실행해 주세요.</p>'; }
}
document.addEventListener("DOMContentLoaded",init);
fixedMapMedia.addEventListener("change",()=>{if(ready)syncMapInteraction()});
let resizeFrame;window.addEventListener("resize",()=>{if(ready&&state.tab==="map"){cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(renderMap)}});
