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

 const shift=(p,a,b,z=0)=>{
  const [x,y]=world(p);
  return iso(x+a,y+b,z);
 };
 const raised=(p,h)=>shift(p,0,0,h);
// Projekcija izometrijskog crteža. Postojeći katastar registrujemo na ravni z=0.
function drawForest({outline,cut,center,terrain,inset,inside,random}) {
 const forest=inset(outline.map(world),5.45);
 const clearing=cut.map(world);
 const add=([x,y,z=0],a,b,h=0)=>[x+a,y+b,z+h];
 const lift=(p,h)=>add(p,0,0,h);
 const point=p=>iso(...p).map(n=>+n.toFixed(2)).join(' ');
 const path=ps=>'M'+ps.map(point).join('L');
 const paint=(role,d)=>'<path class="'+role+'" d="'+d+'"/>';
 const depthSort=ps=>ps.sort(([x,y],[a,b])=>x+y-a-b);
 const circle=(p,r)=>Array.from({length:20},(_,i)=>add(p,r*Math.cos(i*Math.PI/10),r*Math.sin(i*Math.PI/10)));
 const height=([x,y])=>6.05+1.05*Math.sin(x*.29)+.65*Math.cos(y*.41)+.42*Math.sin((x+y)*.57);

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
    if(!hole){
     const skirt=path([top(0)])+curve+'L'+point(at(1,0,2.8))+'Q'+point(at(.46,0,1.3))+' '+point(at(0,0,2.8))+'Z';
     walls+=paint('shadow',skirt);
    }
    edges+=path([p,q]);
    const t=.25+random()*.5;
    bark+=path([at(t),at(t+.04,0,3.7)])+path([at(t,0,1.6),at(t+.19,0,3.2)]);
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
const SECA="M2.5 13.5h11M5 13.5v-5M11 13.5v-5M5 8.5c0 .7 1.3 1.25 3 1.25s3-.55 3-1.25-1.3-1.25-3-1.25-3 .55-3 1.25ZM8 8.5l1-1";
const S=Math.sin(-22*Math.PI/180),C=Math.cos(-22*Math.PI/180),SY=.58,Z=.86;
const pr=([x,y])=>{x-=345;y-=225;return [384+(x*C-y*S)*Z,250+(x*S+y*C)*SY*Z]};
const f=n=>Math.round(n*10)/10;
const pts=a=>a.map(p=>{const q=pr(p);return f(q[0])+","+f(q[1])}).join(" ");
const L=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
let seed=3;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const inside=(pt,poly)=>{let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,yi]=poly[i],[xj,yj]=poly[j];if((yi>pt[1])!=(yj>pt[1])&&pt[0]<(xj-xi)*(pt[1]-yi)/(yj-yi)+xi)c=!c}return c};
const area=P=>P.reduce((s,p,i)=>{const q=P[(i+1)%P.length];return s+p[0]*q[1]-q[0]*p[1]},0)/2;
/* Međne tačke su zadate u kadru. Krošnje i seču računamo u ravni tla. */
function unproject([x,y]){
 const u=(x-384)/Z,v=(y-250)/(SY*Z);
 return [345+u*C+v*S,225-u*S+v*C]
}
const line=points=>"M"+points.map(([x,y])=>f(x)+" "+f(y)).join("L");
const reverse=points=>[...points].reverse();
const ring=(...sides)=>sides.flatMap(side=>side.slice(0,-1));

/* Pet međa šume. Svaki sused preuzima svoju među obrnutim redom. */
const west=[108,268],elbow=[312,175],ridge=[557,98],east=[661,222],foot=[296,353];
const upperLeft=[west,[180,221],[229,212],[248,188],elbow];
const upperRight=[elbow,[374,159],[412,132],[504,115],ridge];
const flank=[ridge,[602,131],[627,176],east];
const lowerRight=[east,[611,263],[551,270],[492,293],[415,285],[386,293],[358,327],foot];
const lowerLeft=[foot,[227,347],[161,356],[142,316],west];
const outline=ring(upperLeft,upperRight,flank,lowerRight,lowerLeft);
const OWN=outline.map(unproject);
const inOwn=p=>inside(p,OWN);

/* Put prolazi iznad gornje međe, a potok razdvaja livadu i njivu. */
const nw=[-60,-60],north=[148,-60],ne=[840,-60],se=[840,530],sw=[-60,530];
const start=[-60,226],end=[840,149];
const approach=[start,[32,239],west],fork=[elbow,[265,104],north];
const spur=[ridge,[647,46],ne],exit=[east,[728,200],end];
const road="M-60 226L32 239Q69 245 107 227L188 192Q212 184 229 166L246 149Q262 134 291 129L357 117Q377 113 406 101L541 67Q582 58 647 46L840 -60";
const bends=[
 [[-60,381],[55,348],[76,419],[190,399]],
 [[190,399],[238,391],[260,419],[333,388]],
 [[333,388],[400,360],[387,331],[473,345]],
 [[473,345],[573,361],[524,310],[641,305]],
 [[641,305],[710,302],[717,243],[840,264]]
];
const stream=bends.flatMap(([a,b,c,d])=>Array.from({length:40},(_,i)=>{
 const t=i/40;
 return L(L(L(a,b,t),L(b,c,t),t),L(L(b,c,t),L(c,d,t),t),t)
}));
stream.push(bends.at(-1).at(-1));
const bankLeft=stream[0],bankRight=stream.at(-1);
const ditch=[foot,[311,374],stream[80]];
const fields=[
 ["ha",ring(reverse(upperLeft),reverse(approach),[start,nw,north],reverse(fork))],
 ["hc",ring(reverse(upperRight),fork,[north,ne],reverse(spur))],
 ["hb",ring(reverse(flank),spur,[ne,end],reverse(exit))],
 [null,ring(reverse(lowerLeft),ditch,reverse(stream.slice(0,81)),[bankLeft,start],approach)],
 [null,ring(reverse(lowerRight),exit,[end,bankRight],reverse(stream.slice(80)),reverse(ditch))],
 ["hc",ring(stream,[bankRight,se,sw,bankLeft])]
];
function inset(P,d){const n=P.length,sg=area(P)>0?1:-1;
 return P.map((p,i)=>{const a=P[(i-1+n)%n],b=P[(i+1)%n];
  const nn=(u,v)=>{const l=Math.hypot(v[0]-u[0],v[1]-u[1])||1;return [-(v[1]-u[1])/l*sg,(v[0]-u[0])/l*sg]};
  const n1=nn(a,p),n2=nn(p,b),m=[n1[0]+n2[0],n1[1]+n2[1]],ml=Math.hypot(m[0],m[1])||1,cs=(m[0]*n1[0]+m[1]*n1[1])/ml,k=d/Math.max(cs,.6);
  return [p[0]+m[0]/ml*k,p[1]+m[1]/ml*k]})}

/* Uzak usek na zapadu prelazi u širu čistinu na istoku. */
const ZONE=[
 [449,207],[473,182],[501,170],[526,177],[544,175],[556,185],[581,188],
 [592,204],[574,219],[568,242],[540,248],[514,239],[494,244],[475,237],[467,214]
].map(unproject);
const zc=unproject([526,211]);

/* 6. Drveće, panjevi, oborena stabla. */
function broad([x,y],h,w){const cy=y-h*.64,rx=w*1.3,ry=h*.3;let s=`<ellipse class="gs" cx="${f(x+w*.7)}" cy="${f(y+.6)}" rx="${f(w*1.5)}" ry="${f(w*.5)}"/>`;
 s+=`<path class="tk" d="M${f(x)} ${f(y)}V${f(cy+ry*.4)}M${f(x)} ${f(y-h*.3)}l${f(w*.35)} ${f(-h*.12)}"/>`;
 const n=7,a0=rnd()*6;let d="";for(let k=0;k<=n;k++){const a=a0+k/n*Math.PI*2,am=a-Math.PI/n,j=.86+rnd()*.1;
  const P=[x+Math.cos(a)*rx*j,cy+Math.sin(a)*ry*j],Cp=[x+Math.cos(am)*rx*1.16,cy+Math.sin(am)*ry*1.16];
  d+=k==0?`M${f(P[0])} ${f(P[1])}`:`Q${f(Cp[0])} ${f(Cp[1])} ${f(P[0])} ${f(P[1])}`}
 s+=`<path class="tr" d="${d}Z"/><path class="sd" d="M${f(x+rx*.1)} ${f(cy+ry*.6)}Q${f(x+rx*.7)} ${f(cy+ry*.45)} ${f(x+rx*.72)} ${f(cy-ry*.15)}"/>`;
 return s}
function crossing(){
 const lane="M648 46Q615 61 636 93L690 159Q706 183 680 221L660 251Q647 268 658 290L672 314Q688 337 743 356L820 382";
 let s='<path class="lane" d="'+lane+'"/>';
 for(const dx of [-4,4]){
  s+='<path class="road" transform="translate('+dx+' 0)" d="'+lane+'"/>';
 }
 return s
}
function banks(){
 let s='<g class="bridge" transform="translate(665 302) skewX(30) rotate(-14)">';
 s+='<rect x="-6" y="-13" width="12" height="26"/>';
 for(let y=-10;y<=10;y+=4)s+='<path d="M-6 '+y+'h12"/>';
 s+='<path fill="none" d="M-6 -13V13M6 -13V13M-8 -17V9l2 4M-8 -17l2 4M-8 -4l2 4M4 -17V9l2 4M4 -17l2 4M4 -4l2 4"/></g>';
 for(const i of [46,48,93,127,128,129,158]){
  const [x,y]=stream[i];
  s+='<ellipse class="bridge" cx="'+f(x)+'" cy="'+f(y+Math.sin(i)*3)+'" rx="'+f(1.9+Math.sin(i))+'" ry="1.2"/>';
 }
 return s
}
function ground(){
 let s='<g class="surroundings">';
 for(const [texture,field] of fields){
  if(texture)s+='<path fill="url(#'+texture+')" d="'+line(field)+'Z"/>';
 }
 for(const edge of [fork,exit,ditch,approach,spur])s+='<path class="nb" d="'+line(edge)+'"/>';
 s+='<path class="lane" d="'+road+'"/>';
 for(const dy of [-5,0,5]){
  s+='<path class="road '+(dy?'':'track')+'" transform="translate(0 '+dy+')" d="'+road+'"/>';
 }
 for(const y of [0,5,19,24]){
  s+='<path class="furrows" transform="translate(0 '+y+')" d="M310 449Q391 384 462 389T636 354"/>';
 }
 s+=crossing();
 // Promenljiva širina korita. Kratki potezi prate tok na unutrašnjoj strani zavoja.
 const offset=(i,k)=>{
  const [x,y]=stream[i],r=5.5+1.4*Math.sin(i*.17)+.9*Math.sin(i*.39);
  return [x,y+r*k]
 };
 const bank=k=>stream.map((_,i)=>offset(i,k));
 s+='<path class="water" d="'+line([...bank(-1),...reverse(bank(1))])+'Z"/>';
 for(const [i,n,k] of [[17,6,.3],[35,8,-.4],[39,4,.26],[70,5,.3],[86,9,-.3],[91,4,.4],[113,6,.3],[130,7,-.3],[151,8,.4],[155,5,-.25],[173,8,.3]]){
  s+='<path class="ripple" d="'+line(Array.from({length:n},(_,j)=>offset(i+j,k)))+'"/>';
 }
 for(const [x,y] of [[97,372],[110,375],[236,381],[339,369],[351,362],[426,328],[491,332],[510,330],[579,304],[627,293],[644,291],[421,349],[448,355]]){
  s+='<path class="grass" d="M'+x+' '+y+'l-2 -3m4 3l1 -5m2 5l2 -2"/>';
 }
 s+=banks();
 s+='</g><polygon fill="url(#z3)" class="zone" points="'+pts(ZONE)+'"/>';
 return s+'<path class="own" pathLength="1" d="'+line(outline)+'Z"/>'
}

function stump([x,y],w){const r=w*.5;return `<path class="cut" d="M${f(x-r)} ${f(y-2.2)}V${f(y)}A${f(r)} ${f(r*.45)} 0 0 0 ${f(x+r)} ${f(y)}V${f(y-2.2)}"/><ellipse class="cut" cx="${f(x)}" cy="${f(y-2.2)}" rx="${f(r)}" ry="${f(r*.45)}"/><ellipse class="sd" cx="${f(x)}" cy="${f(y-2.2)}" rx="${f(r*.45)}" ry="${f(r*.2)}"/>`}
function log([x,y],len,ang){const dx=Math.cos(ang)*len,dy=Math.sin(ang)*len*.5,r=1.8;return `<path class="cut" d="M${f(x)} ${f(y-r)}L${f(x+dx)} ${f(y+dy-r)}L${f(x+dx)} ${f(y+dy+r)}L${f(x)} ${f(y+r)}Z"/><ellipse class="cut" cx="${f(x)}" cy="${f(y)}" rx="${f(r*.7)}" ry="${f(r)}"/>`}
const canopyHeight=17;
const point=([x,y])=>f(x)+" "+f(y);
function forest(ring,hole){
 const base=ring.map(pr);
 const roof=base.map(([x,y])=>[x,y-canopyHeight+2.6*Math.sin(x/21)+rnd()*2]);
 let top="M"+point(roof[0]),trunks="",echoes="";
 // Od zapadnog do istočnog vrha otvora, odnosno obrnuto na spoljnoj ivici.
 const left=base.findIndex(([x])=>x===Math.min(...base.map(p=>p[0])));
 const right=base.findIndex(([x])=>x===Math.max(...base.map(p=>p[0])));
 const visible=points=>hole?points.slice(left,right+1):points.slice(right).concat(points.slice(0,left+1));
 const front=visible(base);
 const rim=visible(roof);
 const face=line(front)+"L"+line(reverse(rim)).slice(1)+"Z";
 roof.forEach((a,i)=>{
  const j=(i+1)%roof.length,b=roof[j];
  const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const nx=(b[1]-a[1])/length*(hole?-1:1),ny=(a[0]-b[0])/length*(hole?-1:1);
  const along=(t,d)=>{
   const [x,y]=L(a,b,t);
   return [x+d*nx,y+d*ny]
  };
  // Deonice različite širine i visine prekidaju ritam oboda.
  const count=Math.max(1,Math.round(length/(hole?9:13+4*Math.sin(a[0]/24))));
  let u=0;
  for(let k=1;k<=count;k++){
   const v=k===count?1:(k+rnd()*.44-.22)/count;
   const lift=(hole?1.8:2.7)+rnd()*(hole?1.8:5.4);
   const arc=(t,d)=>point(along(u+t*(v-u),d));
   top+="C"+arc(.12,lift*.8)+" "+arc(.62,lift)+" "+arc(1,k===count?0:rnd()*2-1);
   if(!hole&&rnd()<.21){
    echoes+="M"+arc(.26,-4)+"Q"+arc(.71,-.8)+" "+arc(1.12,-5);
   }
   if(ny>.2){
    const [x,y]=L(base[i],base[j],u+(v-u)*(.28+rnd()*.48));
    const lean=rnd()*1.8-.9;
    trunks+="M"+point([x,y])+"l"+f(lean)+" -12m"+f(-lean*.55)+" 7l"+(rnd()<.5?-2.6:2.6)+" -3";
    if(rnd()<.4)trunks+="M"+point([x+3,y-2])+"v-8";
   }
   u=v;
  }
 });
 const depth=hole?'<path class="reflection" d="'+face+'"/>':'<path class="contact" d="'+line(front)+'"/>';
 const wall='<path class="wall" d="'+face+'"/>'+depth+'<path class="tk" d="'+trunks+'"/><path class="edge" d="'+line(front)+'"/>';
 return {top:top+"Z",wall,echoes}
}

function mass(){
 seed=17;
 const outer=forest(inset(OWN,19),false),inner=forest(ZONE,true);
 // Panjevi i oborena stabla u grupama, sa slobodnim prostorom oko oznake.
 let s='<g class="wood">'+outer.wall+inner.wall;
 for(const p of [[478,205],[494,194],[510,201],[487,215],[515,215],[540,211],[565,202],[552,219]]){
  s+=stump(p,6.5);
 }
 s+=log([492,211],19,-.63)+log([498,216],15,-.58)+log([542,201],15,-.6)+log([531,218],17,-.68);
 s+='<g class="roof">';
 s+='<path class="canopy" fill-rule="evenodd" d="'+outer.top+inner.top+'"/>';
 s+='<path class="cover" d="'+inner.top+'"/>';
 s+='<path class="sd" d="'+outer.echoes+'"/>';
 s+='<path class="sd" d="M202 286q5-7 13-5q7-7 14-3M286 231q6-8 15-6q4-5 9-4M367 200q6-8 13-6q5-7 13-5M357 282q7-10 17-7M486 161q7-6 12-4"/>';
 // Kartografski znaci za četinare i lišćare u istoj debljini poteza.
 const fir="M0 0v-4M0-16l-4 7h2l-3.5 6h11L2-9h2Z";
 const oak="M0 0v-7m0 3l2-2M-1-4C-7-3-8-10-5-11C-5-16 2-18 4-13C9-11 6-3 1-4Z";
 const groves=[
  [183,265,1],[225,309,0],[212,312,1],[247,245,0],[260,248,1],[305,295,1],[339,210,1],
  [344,257,0],[415,183,1],[420,244,1],[433,247,1],[472,145,0],
  [487,256,0],[553,145,1],[608,209,1],[275,184,1],[435,132,1],[582,127,1]
 ];
 for(const [x,y,pine] of groves){
  s+='<path class="mk" style="fill:var(--surface)" transform="translate('+x+' '+y+')" d="'+(pine?fir:oak)+'"/>';
 }
 return s+'</g></g>'
}

/* Slajd 2. Lokalna osa u prati trag kombajna, v ide popreko njive.
   Susede, put i međe izvodimo iz istih tačaka u ravni oranice. */
// Klasje se uzdiže iznad strništa. Prednju ivicu čine kratke vlati.
function wheat(plot){
 const base=[[.05,.055],[.95,.055],[.95,.283],[.403,.283],[.403,.608],[.355,.608],[.355,.945],[.05,.945]].map(plot);
 const high=base.map(p=>raised(p,3.8));
 const front=base.slice(1);
 let sides="";
 let blades="",rim="M"+point(high[0]);
 for(let i=0;i<base.length;i++){
  const a=base[i],b=base[(i+1)%base.length];
  if(i>0&&i<base.length-1){
   const shadow=[a,b,shift(b,1.7,-.34),shift(a,1.7,-.34)];
   sides+='<path class="gs" d="'+line(shadow)+'Z"/>';
   sides+='<path class="'+(i%2?"end-grain":"wall")+'" d="'+line([a,b,high[i+1],high[i]])+'Z"/>';
  }
  const n=Math.round(Math.hypot(a[0]-b[0],a[1]-b[1])/4);
  for(let k=1;k<=n;k++){
   const [x,y]=L(a,b,k/n);
   const h=14.5+rnd()*2.6;
   rim+="l1 -1.5L"+point([x,y-h]);
   if(i>0&&i<base.length-1)blades+="M"+point([x,y])+"l"+f(rnd()*3)+" "+f(2-h);
  }
 }
 let s='<path class="contact" d="'+line(front)+'"/>'+sides;
 s+='<path class="sd" d="'+blades+'"/><path class="edge" d="'+line(front)+'"/>';
 s+='<path class="canopy" d="'+rim+'Z"/>';
 for(const v of [.09,.125,.235,.262,.348,.394,.44,.488,.534,.586,.655,.798,.852,.91]){
  const end=v<.28?.924:v<.61?.387:.34;
  const row=[.067,end*.55,end].map(u=>raised(plot([u,v]),3.8));
  s+='<path class="furrows" d="'+line(row)+'"/>';
 }
 for(const v of [.161,.192,.713,.744]){
  const end=v>.3?.33:.92;
  s+='<path class="furrows" transform="translate(0 -15)" d="'+line([[.073,v],[end,v]].map(plot))+'"/>';
 }
 for(const [u,v] of [[.115,.207],[.297,.159],[.526,.209],[.884,.225],[.217,.396],[.324,.53],[.111,.617],[.244,.843]]){
  const [x,y]=plot([u,v]);
  s+='<path class="mk" transform="translate('+f(x)+' '+f(y-15)+') rotate(12)" d="M0 0v-13m0 9q-4-1-4-5q4 1 4 5q4-1 4-5q-4 1-4 5m0-5q-4-1-4-5q4 1 4 5q4-1 4-5q-4 1-4 5m0-4q-3-3 0-6q3 3 0 6Z"/>';
 }
 return s
}

function farmland(){
 const plot=([u,v])=>[102+433*u+123*v,244-156*u+148*v];
 const a=[0,0],b=[1,0],c=[1,1],d=[0,1],e=[.6,0],g=[.34,1];
 const top=[.6,-1.7],bottom=[.34,2.7],nw=[-1,-1.7],ne=[2,-1.7],sw=[-1,2.7],se=[2,2.7];
 const l=[-1,0],r=[2,0],ll=[-1,1],rr=[2,1];
 const shape=points=>line(points.map(plot));
 const neighbors=[
  ["hc",[l,nw,top,e,a]],["ha",[e,top,ne,r,b]],
  ["hb",[l,a,d,ll]],["hc",[b,r,rr,c]],
  ["ha",[ll,d,g,bottom,sw]],["hb",[g,c,rr,se,bottom]]
 ];
 let s='<g class="surroundings">';
 for(const [pattern,poly] of neighbors)s+='<path fill="url(#'+pattern+')" d="'+shape(poly)+'Z"/>';
 for(const edge of [[l,a],[b,r],[ll,d],[c,rr],[e,top],[g,bottom]]){
  s+='<path class="nb" d="'+shape(edge)+'"/>';
 }
 // Poljski put sa dva kolotraga i drvoredom uz severnu među.
 for(const v of [-.137,-.116,-.158]){
  s+='<path class="'+(v===-.137?'lane':'road')+'" d="'+shape([[-.7,v],[1.1,v],[1.55,v-.12]])+'"/>';
 }
 seed=83;
 for(const u of [.07,.135,.19,.43,.49,.55,.62,.86,.927]){
  const p=plot([u,-.061]);
  s+=broad(p,22+rnd()*14,6+rnd()*3);
 }
 for(const v of [1.1,1.125,1.27,1.295]){
  s+='<path class="furrows" d="'+shape([[-.6,v],[.3,v],[.34,v+.04]])+'"/>';
 }
 s+='</g><path class="own" pathLength="1" d="'+shape([a,e,b,c,g,d])+'Z"/>';
 // Ovratine ostaju slobodne za okretanje kombajna.
 s+='<g class="harvest">';
 for(const k of [.023,.04]){
  s+='<path class="sd" d="'+shape([[k,k],[1-k,k],[1-k,1-k],[k,1-k]])+'Z"/>';
 }
 for(let i=0;i<11;i++){
  const v=.085+i*.083;
  const row=shape([[.065,v],[.29,v-.003],[.63,v+.006],[.935,v]])+
            shape([[.065,v+.022],[.29,v+.018],[.63,v+.027],[.935,v+.022]]);
  s+='<path class="swath" d="'+row+'"/>';
  let straw="";
  for(let j=0;j<29;j++){
   if(rnd()<.38)continue;
   const [x,y]=plot([.08+j*.03+rnd()*.012,v+.028]);
   straw+="M"+point([x,y])+"l-1 -3m4 2v-4";
   if(rnd()<.35)straw+="m3 3l1 -3";
  }
  s+='<path class="stubble" d="'+straw+'"/>';
 }
 s+=wheat(plot);
 const bales=[[.443,.807],[.615,.854],[.86,.828]];
 for(const [u,v] of bales){
  const [x,y]=plot([u,v]);
  s+='<use href="#bale" x="'+f(x)+'" y="'+f(y)+'"/>';
 }
 s+='</g>';
 // Nepravilan trag vatre prekida redove. Nagorela strnjika ostaje u zoni.
 const fire="M369 233l18-14 24-6-5-5 31-13 19-3 15-11 28-2 25-12 23 5-8 8 20 5-6 9 20 6-17 12-31 7 5 4-26 9-20-1-35 15-21-1-13 6-25-3 8-8Z";
 s+='<g class="burn"><path fill="var(--surface)" d="'+fire+'"/><path class="zone" fill="url(#z3)" d="'+fire+'"/>';
 for(const [x,y] of [[405,228],[427,231],[436,212],[458,204],[452,233],[486,197],[503,213],[520,190],[534,205]]){
  s+='<path class="tk" d="M'+x+' '+y+'l6 -2m-2 0l-2 -3m6 2l4-1"/>';
 }
 return s+'</g>'
}

function meadow(){
 seed=97;
 // Jedna linija obale određuje i među livade i početak poplave.
 const bank=x=>356-.31*(x-246)+17*Math.sin((x-250)/52)+6*Math.sin(x/29);
 const curve=(start,end,y)=>Array.from({length:(end-start)/2+1},(_,i)=>{
  const x=start+2*i;
  return [x,y(x)];
 });
 const upstream=curve(-30,246,bank),shore=curve(246,650,bank),downstream=curve(650,810,bank);
 const near=upstream.slice(0,-1).concat(shore,downstream.slice(1));
 const opposite=x=>bank(x-48)+44+9*Math.sin(x/68);
 const far=curve(-30,810,opposite);
 const west=[106,237],bend=[318,143],east=[526,87];
 const crest=[west,[168,203],[226,192],bend,[397,129],east];
 const side=[east,[561,138],[607,170],shore.at(-1)];
 const left=[shore[0],[194,321],west];
 const parcel=ring(crest,side,reverse(shore),left);
 const plot=line(parcel)+"Z";
 const outerLeft=[-30,105],outerRight=[810,-17],split=[172,-100];
 const neighbors=[
  ["hb",[outerLeft,[-30,-100],split,...reverse(crest.slice(0,4))]],
  ["ha",[split,[810,-100],outerRight,...reverse(crest.slice(3))]],
  ["hc",[outerLeft,...reverse(left),...reverse(upstream.slice(0,-1))]],
  ["hb",[outerRight,...reverse(downstream),...reverse(side.slice(0,-1))]],
  ["ha",[...far,[810,550],[-30,550]]]
 ];
 let s='<g class="surroundings">';
 for(const [texture,poly] of neighbors)s+='<path fill="url(#'+texture+')" d="'+line(poly)+'Z"/>';
 for(const edge of [[outerLeft,west],[split,bend],[east,outerRight]])s+='<path class="nb" d="'+line(edge)+'"/>';
 s+='<path class="water" d="'+line(near.concat(reverse(far)))+'Z"/>';
 // Odronjeni rub se spušta do vode. Između krajeva poplave obala je potopljena.
 for(const reach of [near.filter(([x])=>x<=318),near.filter(([x])=>x>=594)]){
  const foot=reach.map(([x,y],i)=>{
   const taper=Math.min(1,Math.abs(x-(x<=318?318:594))/36);
   return raised([x,y],-taper*(2+.48*Math.sin(i*.19)));
  });
  s+='<path class="end-grain" d="'+line([...reach,...reverse(foot)])+'Z"/>';
  s+='<path class="ripple" d="'+line(foot)+'"/>';
  for(let i=0;i<reach.length;i+=5){
   s+='<path class="sd" d="'+line([reach[i],L(reach[i],foot[i],.72)])+'"/>';
  }
 }
 for(const fraction of [.09,.2,.87]){
  for(let x=0;x<755;x+=124){
   const start=x+2*Math.floor(rnd()*30);
   const trail=curve(start,start+42+2*Math.floor(rnd()*26),u=>bank(u)*(1-fraction)+opposite(u)*fraction);
   s+='<path class="ripple" d="'+line(trail)+'"/>';
  }
 }
 for(const x of [142,198,275,313,382,435,474,533,650,712]){
  const y=(bank(x)+opposite(x))/2;
  s+='<path class="ripple" d="M'+point([x-10,y])+'h14m4 0h4m-17 4h9"/>';
 }
 for(const [x,y,h,w] of [[113,217,42,10],[136,203,55,12],[157,193,34,8],[587,137,46,10],[611,152,61,11],[635,166,40,9],[568,opposite(568)+6,36,10],[597,opposite(597)+10,48,12],[619,opposite(619)+13,31,8]]){
  s+=broad([x,y],h,w);
 }
 s+='</g>';
 const inlet=shore.filter(([x])=>x>=318&&x<=594);
 const tide=inlet.map(([x,y],i)=>{
  const t=i/(inlet.length-1);
  return [x,y-Math.sin(Math.PI*t)**.75*(88+13*Math.sin(x/18)+4*Math.sin(x/6)+2*Math.cos(x/3))];
 });
 const flood=line(tide.concat(reverse(inlet)))+"Z";
 let grass="",tufts="";
 for(let y=100;y<380;y+=10){
  for(let x=115;x<640;x+=16){
   const p=[x+rnd()*15,y+rnd()*9];
   if(!inside(p,parcel)||!inside([p[0],p[1]-13],parcel)||rnd()<.44)continue;
   if(rnd()<.1)tufts+="M"+point(p)+"q-1 -5 -5 -7m6 7q0 -7 2 -11m0 11q1 -4 5 -6";
   else grass+="M"+point(p)+"l-2 -3m4 3l1 -5m2 4l2 -2";
  }
 }
 s+='<g class="wood"><path class="sd" d="'+grass+'"/><path class="mk" d="'+tufts+'"/>';
 for(const x of [262,272,302,311,603,612,627]){
  const root=[x,bank(x)-3];
  s+='<path class="sd" d="'+line([root,shift(root,2.1,-.8)])+'"/>';
  s+='<path class="tk" d="M'+x+' '+f(bank(x)-3)+'q-1 -9 -6 -13m7 13v-18m-1 0v4m2 17q1 -9 5 -12"/>';
 }
 s+='</g><g class="flood"><path class="water" d="'+flood+'"/><path class="zone" fill="url(#z3)" d="'+flood+'"/>';
 for(const [x,y] of [[364,281],[394,252],[412,268],[438,235],[471,248],[491,212],[513,214]]){
  s+='<path class="mk" d="M'+x+' '+y+'h17m-10 4h14m4 0h3"/>';
 }
 return s+'</g><path class="own" pathLength="1" d="'+plot+'"/>';
}

const flame="M8 14c-3 0-5-2-5-5 0-1.6.7-3 2-4-.1 1.5.7 2.4 1.5 2.8C8 6.1 8.4 4 7.6 1.5 11 3.5 13 6.2 13 9c0 3-2 5-5 5Z";
const waves="M2 5q1.5-1.5 3 0t3 0t3 0t3 0M2 8.5q1.5-1.5 3 0t3 0t3 0t3 0M2 12q1.5-1.5 3 0t3 0t3 0t3 0";
function spatialForest(){
 seed=17;
 return drawForest({outline,cut:ZONE.map(pr),center:pr(zc),terrain:ground(),inset,inside,random:rnd}).scene;
}
function drawScene(mode){
 const [terrain,at,icon]=mode==="river"?[meadow(),[447,259],waves]:
  mode==="wheat"?[farmland(),[473,214],flame]:
  [mode==="original"?ground()+mass():spatialForest(),pr(zc),SECA];
 const pin=`<g class="pin" transform="translate(${f(at[0])},${f(at[1]-7)})"><ellipse class="gnd" rx="2.2" ry="1.3"/><line class="st" y2="-55"/><circle class="r" cy="-68" r="13"/><g transform="translate(-8,-76)"><path class="i" d="${icon}"/></g></g>`;
 
 return {terrain,pin};
}
if(typeof module!=="undefined")module.exports=drawScene;
