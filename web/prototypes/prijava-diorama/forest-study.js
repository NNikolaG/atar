// Projekcija izometrijskog crteža. Postojeći katastar registrujemo na ravni z=0.
function drawForestStudy({outline,cut,center,terrain,inset,inside,random}) {
 const cos=Math.sqrt(3)/2;
 function createIso({scale=1,origin=[0,0]}={}){
  return (x,y,z=0)=>[origin[0]+scale*cos*(x-y),origin[1]+scale*((x+y)/2-z)];
 }
 function fit(points,width,pad){
  const unit=createIso();
  const xs=points.map(p=>unit(...p)[0]);
  const scale=(width-2*pad)/(Math.max(...xs)-Math.min(...xs));
  return {scale,origin:[pad-scale*Math.min(...xs),pad-scale*Math.min(...points.map(p=>unit(...p)[1]))]};
 }
 const world=([x,y])=>[(y+x/(2*cos))/4,(y-x/(2*cos))/4,0];
 const frame=fit([[0,0],[780,470],[780,0],[0,470]].map(world),780,0);
 const iso=createIso(frame);
 const forest=inset(outline.map(world),5.45);
 const clearing=cut.map(world);
 const add=([x,y,z=0],a,b,h=0)=>[x+a,y+b,z+h];
 const lift=(p,h)=>add(p,0,0,h);
 const point=p=>iso(...p).map(n=>+n.toFixed(2)).join(' ');
 const path=ps=>'M'+ps.map(point).join('L');
 const paint=(role,d)=>'<path class="'+role+'" d="'+d+'"/>';
 const depthSort=ps=>ps.sort(([x,y],[a,b])=>x+y-a-b);
 const circle=(p,r)=>Array.from({length:20},(_,i)=>add(p,r*Math.cos(i*Math.PI/10),r*Math.sin(i*Math.PI/10)));
 const height=([x,y])=>4.65+.71*Math.sin(x*.29)+.65*Math.cos(y*.41)+.42*Math.sin((x+y)*.57);

 // Na svakom luku isti krajevi zatvaraju i gornju površinu i bočni zid.
 function extrude(poly,hole){
  let rim='',walls='',etch='',bark='',edges='';
  const nodes=[];
  poly.forEach((p,i)=>{
   const q=poly[(i+1)%poly.length];
   const n=Math.max(1,Math.round(Math.hypot(q[0]-p[0],q[1]-p[1])/(hole?2.6:3.65)));
   for(let j=0;j<n;j++){
    const t=(j+(j?random()*.46-.23:0))/n;
    nodes.push(add(p,(q[0]-p[0])*t,(q[1]-p[1])*t));
   }
  });
  nodes.forEach((p,i)=>{
   const q=nodes[(i+1)%nodes.length];
   const dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy);
   const nx=dy/len*(hole?-1:1),ny=-dx/len*(hole?-1:1);
   const at=(t,d=0,h=0)=>add(p,t*dx+d*nx,t*dy+d*ny,h);
   const top=(t,d=0,h=0)=>at(t,d,height(at(t))+h);
   const swell=(hole ? .34:.63)+random()*(hole ? .6:.94);
   const arch=nx+ny>0?-.49:.58;
   const curve='C'+[top(.12,swell,arch),top(.72,swell*1.3,arch*1.55),top(1)].map(point).join(' ');
   if(!i)rim='M'+point(top(0));
   rim+=curve;
   if(nx+ny>0){
    const face=path([q,p,top(0)])+curve+'Z';
    walls+=paint('shadow',path([p,q,add(q,.9,-.36),add(p,.9,-.36)])+'Z');
    walls+=paint(nx>ny?'deep':'soft',face);
    edges+=path([p,q]);
    const t=.25+random()*.5;
    bark+=path([at(t),at(t+.04,0,2.8)])+path([at(t,0,1.6),at(t+.19,0,2.6)]);
    if(random()<.45)bark+=path([at(.88),at(.86,0,2.3)]);
   }
   if(!hole&&random()<.21)etch+='M'+point(top(.03,-1.4))+'Q'+point(top(.48,-.4,1.1))+' '+point(top(.95,-1.3));
  });
  return {rim:rim+'Z',walls:walls+paint('detail',edges)+paint('ink',bark),etch};
 }

 const outer=extrude(forest,false),inner=extrude(clearing,true);
 let scene=terrain+'<g class="study">';
 scene+=outer.walls+inner.walls;
 // Panjevi i oborena stabla, poređani od zadnje ivice čistine ka prednjoj.
 const debris=[[478,205],[494,194],[510,201],[487,215],[515,215],[540,211],[565,202],[552,219]].map(world);
 for(const p of depthSort(debris)){
  const r=.76+random()*.35;
  const cap=lift(p,.8);
  const base=circle(p,r).slice(0,9);
  scene+=paint('deep',path([...base,...base.reverse().map(q=>lift(q,.8))])+'Z');
  scene+=paint('solid',path(circle(cap,r))+'Z')+paint('detail',path(circle(cap,r*.48))+'Z');
 }
 for(const p of [[492,211],[498,216],[542,201],[531,218]].map(world)){
  const q=add(p,0,-4.6);
  scene+=paint('solid',path([p,q,lift(q,.94),lift(p,.94)])+'Z');
  const end=circle([0,0,0],.47).map(([x,z])=>add(p,x,0,z+.47));
  scene+=paint('solid',path(end)+'Z');
 }
 scene+='<g class="crown">'+paint('solid',outer.rim+inner.rim)+paint('detail',outer.etch);
 // Niske grupe krošnji dele istu visinu tla sa znakovima drveća.
 const spots=[[564,151],[606,212],[492,266],[431,246]].map(world);
 const margin=inset(forest,6),opening=inset(clearing,-5);
 const anchor=iso(...world(center));
 for(let i=0;i<450&&spots.length<41;i++){
  const p=world([130+random()*505,105+random()*243]);
  if(!inside(p,margin)||inside(p,opening))continue;
  const [x,y]=iso(...lift(p,height(p)));
  if(Math.abs(x-anchor[0])<23&&y>anchor[1]-100&&y<anchor[1])continue;
  if(spots.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<6.6))continue;
  spots.push(p);
 }
 depthSort(spots).forEach((p,i)=>{
  const a=lift(p,height(p));
  const mark=(u,v)=>add(a,u,-u,v);
  if(i%5>1&&p[0]-p[1]<132){
   let d='M'+point(mark(-1.5,0));
   for(const [u,v,h] of [[-1,.32,1.3],[.08,.57,1.85],[1.23,0,1.37]]){
    d+='Q'+point(mark(u,h))+' '+point(mark(u+.63,v));
   }
   scene+=paint('detail',d);
  }else{
   scene+=paint('ink',path([a,lift(a,1.7)]));
   const fir=[[0,4.9],[-.66,2.7],[-.36,2.7],[-.89,1],[.89,1],[.36,2.7],[.66,2.7]];
   const oak=[[-.12,1],[-.83,1.4],[-1,2.55],[-.63,3.12],[-.58,3.95],[.18,4.53],[.75,3.88],[.72,3.2],[1,2.6],[.81,1.47],[.18,1]];
   scene+=paint('solid',path((i%2?fir:oak).map(([u,v])=>mark(u,v)))+'Z');
  }
 });
 scene+='</g></g>';
 return {scene,anchor};
}
