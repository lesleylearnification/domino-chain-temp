const NS="http://www.w3.org/2000/svg";
const board=document.querySelector("#board"), routeLayer=$("#routeLayer"), jobLayer=$("#jobLayer"), truckLayer=$("#truckLayer"), nodeLayer=$("#nodeLayer"), effectLayer=$("#effectLayer"), draft=$("#draft"), toast=$("#toast");
function $(s){return document.querySelector(s)}
const colors=["#e43c55","#00a0c8","#f5ad13"];
const nodeDefs=[
 ["circle",180,310],["triangle",420,145],["square",735,245],["diamond",590,500],["circle2",865,480],["triangle2",305,525]
];
let visibleCount=3, routes=[], trucks=[], jobs=[], mode="line", drawing=null, selectedRoute=null, lastSpawn=0, lastGrowth=performance.now(), lineLimit=3, truckLimit=3, seq=0;

function shapeFor(type,x,y,s=34,cls="shape"){
 let e;
 if(type.startsWith("circle")){e=document.createElementNS(NS,"circle");e.setAttribute("cx",x);e.setAttribute("cy",y);e.setAttribute("r",s)}
 else if(type.startsWith("triangle")){e=document.createElementNS(NS,"path");e.setAttribute("d",`M${x} ${y-s-5} L${x+s+4} ${y+s} L${x-s-4} ${y+s} Z`)}
 else if(type==="square"){e=document.createElementNS(NS,"rect");e.setAttribute("x",x-s);e.setAttribute("y",y-s);e.setAttribute("width",s*2);e.setAttribute("height",s*2)}
 else{e=document.createElementNS(NS,"rect");e.setAttribute("x",x-s*.8);e.setAttribute("y",y-s*.8);e.setAttribute("width",s*1.6);e.setAttribute("height",s*1.6);e.setAttribute("transform",`rotate(45 ${x} ${y})`)}
 e.setAttribute("class",cls);return e
}
const nodes={};
nodeDefs.forEach(([id,x,y],i)=>{
 let g=document.createElementNS(NS,"g");g.classList.add("node");g.dataset.id=id;g.appendChild(shapeFor(id,x,y));let q=document.createElementNS(NS,"text");q.setAttribute("x",x);q.setAttribute("y",y+58);q.setAttribute("class","queue");g.appendChild(q);nodeLayer.appendChild(g);nodes[id]={id,x,y,g,q,visible:i<visibleCount};if(i>=visibleCount)g.style.display="none";
 g.addEventListener("pointerdown",e=>nodeDown(e,id));g.addEventListener("pointerenter",()=>{if(drawing)g.classList.add("hot")});g.addEventListener("pointerleave",()=>g.classList.remove("hot"));
});

function updateBank(){$("#lineBank").textContent=Math.max(0,lineLimit-routes.length);$("#truckBank").textContent=Math.max(0,truckLimit-trucks.length)}
function pt(e){let p=board.createSVGPoint();p.x=e.clientX;p.y=e.clientY;return p.matrixTransform(board.getScreenCTM().inverse())}
function pathD(ids, pointer=null){let pts=ids.map(id=>nodes[id]);let d=pts.length?`M${pts[0].x} ${pts[0].y}`:"";for(let i=1;i<pts.length;i++)d+=` L${pts[i].x} ${pts[i].y}`;if(pointer)d+=` L${pointer.x} ${pointer.y}`;return d}
function nodeDown(e,id){
 e.preventDefault();
 if(mode==="delete"){let affected=routes.filter(r=>r.ids.includes(id));if(affected.length){affected.forEach(deleteRoute);return}}
 if(mode!=="line")return;
 if(!drawing){
   if(routes.length>=lineLimit){toast.textContent="All lines are in use. Edit or delete one.";return}
   drawing={ids:[id],color:colors[routes.length%colors.length]};draft.setAttribute("stroke",drawing.color);draft.setAttribute("d",pathD(drawing.ids));toast.textContent="Drag through more sites. Release to run the line.";
 }else if(!drawing.ids.includes(id)){drawing.ids.push(id);draft.setAttribute("d",pathD(drawing.ids))}
}
board.addEventListener("pointermove",e=>{if(!drawing)return;let p=pt(e),near=nearestNode(p,55);if(near&&!drawing.ids.includes(near.id)){drawing.ids.push(near.id);near.g.classList.add("hot");setTimeout(()=>near.g.classList.remove("hot"),180)}draft.setAttribute("d",pathD(drawing.ids,p))});
board.addEventListener("pointerup",()=>{if(drawing){if(drawing.ids.length>=2)createRoute(drawing.ids,drawing.color);drawing=null;draft.setAttribute("d","")}});
function nearestNode(p,r){let best=null,d=r;Object.values(nodes).filter(n=>n.visible).forEach(n=>{let q=Math.hypot(p.x-n.x,p.y-n.y);if(q<d){best=n;d=q}});return best}

function createRoute(ids,color){
 let path=document.createElementNS(NS,"path");path.setAttribute("d",pathD(ids));path.setAttribute("stroke",color);path.setAttribute("class","route");routeLayer.appendChild(path);
 let r={id:"r"+(++seq),ids:[...ids],color,path};routes.push(r);path.addEventListener("pointerdown",e=>routeClick(e,r));
 if(trucks.length<truckLimit)addTruck(r);toast.textContent="Line running. Extend it, redraw it, or build another.";updateBank()
}
function routeClick(e,r){
 e.stopPropagation();selectedRoute=r;routes.forEach(x=>x.path.classList.toggle("selected",x===r));
 if(mode==="delete"){deleteRoute(r);return}
 if(mode==="line"){drawing={ids:[...r.ids],color:r.color,editing:r};r.path.style.opacity=.25;toast.textContent="Extend this line through another site, or redraw it."}
}
function deleteRoute(r){r.path.remove();routes=routes.filter(x=>x!==r);trucks.filter(t=>t.route===r).forEach(t=>{t.g.remove();trucks=trucks.filter(x=>x!==t)});updateBank();toast.textContent="Line recovered."}
function addTruck(r){
 let g=document.createElementNS(NS,"g"),b=document.createElementNS(NS,"rect"),load=document.createElementNS(NS,"circle");
 g.classList.add("truck");b.setAttribute("x","-21");b.setAttribute("y","-12");b.setAttribute("width","42");b.setAttribute("height","24");b.setAttribute("rx","5");b.setAttribute("fill",r.color);load.setAttribute("r","6");load.setAttribute("class","load");g.append(b,load);truckLayer.appendChild(g);
 let t={g,load,route:r,seg:0,p:0,dir:1,last:performance.now(),cargo:null};trucks.push(t);
 g.addEventListener("pointerdown",e=>{if(mode==="truck"){e.stopPropagation();dragTruck=t;toast.textContent="Drop the truck on another line."}});
 updateBank()
}
let dragTruck=null;
board.addEventListener("pointermove",e=>{if(!dragTruck)return;let p=pt(e);dragTruck.g.setAttribute("transform",`translate(${p.x} ${p.y})`)});
board.addEventListener("pointerup",e=>{if(!dragTruck)return;let p=pt(e),best=null,dist=45;routes.forEach(r=>{let d=distanceToRoute(p,r);if(d<dist){best=r;dist=d}});if(best){let old=dragTruck.route;dragTruck.route=best;dragTruck.seg=0;dragTruck.p=0;dragTruck.dir=1;toast.textContent="Truck reassigned. Watch both routes.";pulseRoute(old,"damage");pulseRoute(best,"recovery")}dragTruck=null});
function distanceToRoute(p,r){let best=999;r.ids.forEach((id,i)=>{if(i===r.ids.length-1)return;let a=nodes[id],b=nodes[r.ids[i+1]],vx=b.x-a.x,vy=b.y-a.y,l2=vx*vx+vy*vy,t=Math.max(0,Math.min(1,((p.x-a.x)*vx+(p.y-a.y)*vy)/l2)),x=a.x+t*vx,y=a.y+t*vy;best=Math.min(best,Math.hypot(p.x-x,p.y-y))});return best}

function jobShape(dest,x,y,s=6){return shapeFor(dest,x,y,s,"job")}
function spawnJob(){
 let vis=Object.values(nodes).filter(n=>n.visible),o=vis[Math.floor(Math.random()*vis.length)],ds=vis.filter(n=>n!==o),d=ds[Math.floor(Math.random()*ds.length)];
 let e=jobShape(d.id,o.x,o.y+58+jobs.filter(j=>j.at===o.id&&!j.onTruck).length*15);e.setAttribute("fill","#35323a");jobLayer.appendChild(e);jobs.push({id:++seq,at:o.id,dest:d.id,e,onTruck:null,born:performance.now()});drawQueues()
}
function drawQueues(){Object.values(nodes).forEach(n=>{let arr=jobs.filter(j=>j.at===n.id&&!j.onTruck);n.q.textContent=arr.length>=5?"●".repeat(Math.min(7,arr.length)):"";arr.forEach((j,i)=>{j.e.setAttribute("transform",`translate(${(i%4-1.5)*15} ${Math.floor(i/4)*16})`)})})}
function routeHas(r,id){return r.ids.includes(id)}
function pickup(t,nodeId){
 let before=queueSize(nodeId);
 if(t.cargo&&t.cargo.dest===nodeId){t.cargo.e.remove();jobs=jobs.filter(j=>j!==t.cargo);t.cargo=null;t.load.setAttribute("fill","#fbfaf7");pulseNode(nodeId,"recovery");}
 if(!t.cargo){
   let j=jobs.find(j=>j.at===nodeId&&!j.onTruck&&routeHas(t.route,j.dest));
   if(j){j.onTruck=t;j.e.style.display="none";t.cargo=j;t.load.setAttribute("fill","#35323a");}
 }
 drawQueues();
 if(before>=5 && queueSize(nodeId)<before) pulseRoute(t.route,"recovery");
}

function queueSize(id){return jobs.filter(j=>j.at===id&&!j.onTruck).length}
function routePressure(r){
  let q=r.ids.reduce((s,id)=>s+queueSize(id),0);
  let assigned=trucks.filter(t=>t.route===r).length||1;
  return q/assigned;
}
function consequenceTick(){
  let worst=null, worstQ=0;
  Object.values(nodes).filter(n=>n.visible).forEach(n=>{
    let q=queueSize(n.id);
    n.g.classList.toggle("warn",q>=5&&q<9);
    n.g.classList.toggle("fail",q>=9);
    if(q>worstQ){worst=n;worstQ=q}
  });
  routes.forEach(r=>{
    let p=routePressure(r);
    r.path.classList.toggle("slow",p>=6&&p<11);
    r.path.classList.toggle("bad",p>=11);
  });
  // Congested stops impose dwell time, which slows the truck and propagates pressure.
  trucks.forEach(t=>{
    let ids=t.route.ids, a=nodes[ids[t.seg]], b=nodes[ids[t.seg+1]];
    let endpoint=t.dir>0?b:a;
    t.speedFactor = Math.max(.38, 1 - queueSize(endpoint.id)*.055);
  });
  let text=$("#causeText");
  if(!routes.length) text.textContent="Build the network.";
  else if(worstQ>=9) text.textContent=`${label(worst.id)} is jammed → trucks slow → pressure spreads.`;
  else if(worstQ>=5) text.textContent=`${label(worst.id)} is backing up → service is slowing.`;
  else if(jobs.length>0) text.textContent="Flow is stable. Watch where demand begins to stack.";
  else text.textContent="Network clear.";
}
function label(id){return id.replace("2","").toUpperCase()}
function pulseRoute(r,kind="damage"){
 let p=r.path.cloneNode();p.removeAttribute("class");p.setAttribute("class",`effect ${kind}`);effectLayer.appendChild(p);
 let start=performance.now();function f(t){let q=Math.min(1,(t-start)/700);p.style.opacity=1-q;p.setAttribute("stroke-width",8+12*q);if(q<1)requestAnimationFrame(f);else p.remove()}requestAnimationFrame(f)
}
function pulseNode(id,kind="recovery"){
 let n=nodes[id],c=document.createElementNS(NS,"circle");c.setAttribute("cx",n.x);c.setAttribute("cy",n.y);c.setAttribute("r","48");c.setAttribute("class",`effect ${kind}`);effectLayer.appendChild(c);
 let start=performance.now();function f(t){let q=Math.min(1,(t-start)/650);c.setAttribute("r",48+35*q);c.style.opacity=1-q;if(q<1)requestAnimationFrame(f);else c.remove()}requestAnimationFrame(f)
}

function animate(now){
 trucks.forEach(t=>{
  let ids=t.route.ids;if(ids.length<2)return;
  let a=nodes[ids[t.seg]],b=nodes[ids[t.seg+1]],dt=now-t.last;t.last=now;t.p+=dt/(2200/(t.speedFactor||1));
  if(t.p>=1){t.p=0;let arrived=t.dir>0?ids[t.seg+1]:ids[t.seg];pickup(t,arrived);
    if(t.dir>0){if(t.seg<ids.length-2)t.seg++;else t.dir=-1}else{if(t.seg>0)t.seg--;else t.dir=1}
    a=nodes[ids[t.seg]];b=nodes[ids[t.seg+1]]
  }
  let q=t.dir>0?t.p:1-t.p,x=a.x+(b.x-a.x)*q,y=a.y+(b.y-a.y)*q,ang=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI+(t.dir<0?180:0);t.g.setAttribute("transform",`translate(${x} ${y}) rotate(${ang})`)
 });
 if(routes.length&&now-lastSpawn>Math.max(1150,2400-visibleCount*150)){spawnJob();lastSpawn=now}
 if(routes.length>=2&&visibleCount<nodeDefs.length&&now-lastGrowth>10000){let n=nodes[nodeDefs[visibleCount][0]];n.visible=true;n.g.style.display="";n.g.classList.add("hot");setTimeout(()=>n.g.classList.remove("hot"),1200);visibleCount++;lastGrowth=now;toast.textContent="New site. Reshape the network.";if(visibleCount===5){lineLimit++;truckLimit++;updateBank()}}
 consequenceTick();requestAnimationFrame(animate)
}requestAnimationFrame(animate);

function setMode(m){mode=m;["newLine","truckTool","deleteTool"].forEach(id=>$("#"+id).classList.remove("active"));$("#"+(m==="line"?"newLine":m==="truck"?"truckTool":"deleteTool")).classList.add("active");toast.textContent=m==="line"?"Draw or extend a line.":m==="truck"?"Grab a truck and drop it on another line.":"Tap a line to recover it."}
$("#newLine").onclick=()=>setMode("line");$("#truckTool").onclick=()=>setMode("truck");$("#deleteTool").onclick=()=>setMode("delete");$("#reset").onclick=()=>location.reload();setMode("line");updateBank();

const onboarding=$("#onboarding"), tut=$("#tutorialOverlay"), tutStage=$("#tutorialStage");
const tutData=[
["Build routes.","Drag from one site through another to connect them."],
["Watch the operation.","Trucks automatically move work through the network you build."],
["Spot pressure.","Waiting work stacks up when part of your network cannot keep up."],
["Change the network.","Extend routes, recover lines, or move trucks. Then watch what your change causes."]
];
let tutIndex=0;

function startGame(){
  if(onboarding) onboarding.classList.add("hidden");
  if(tut) tut.classList.add("hidden");
  try{localStorage.setItem("dominoTutorialSeen","1")}catch(e){}
}

function renderTut(){
  tutStage.className="tutorial-stage step"+(tutIndex+1);
  $("#tutorialStep").textContent=(tutIndex+1)+" / 4";
  $("#tutorialTitle").textContent=tutData[tutIndex][0];
  $("#tutorialText").textContent=tutData[tutIndex][1];
  const next=$("#tutorialNext");
  next.textContent=tutIndex===3?"YOUR TURN":"NEXT";
  next.dataset.action=tutIndex===3?"start":"next";
}

$("#tutorialBtn").addEventListener("click",()=>{
  onboarding.classList.add("hidden");
  tut.classList.remove("hidden");
  tutIndex=0;
  renderTut();
});

$("#skipBtn").addEventListener("click",startGame);
$("#tutorialSkip").addEventListener("click",startGame);

$("#tutorialNext").addEventListener("click",(e)=>{
  e.preventDefault();
  if(e.currentTarget.dataset.action==="start" || tutIndex>=3){
    startGame();
    return;
  }
  tutIndex++;
  renderTut();
});

try{
  if(localStorage.getItem("dominoTutorialSeen")==="1"){
    $("#tutorialBtn").textContent="REPLAY QUICK TUTORIAL";
    $("#skipBtn").textContent="START GAME";
  }
}catch(e){}
