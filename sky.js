// Two independent low-resolution layers keep the horizon crisp as clouds move.
function drawSky(){
  const world = document.querySelector('#world');
  const night = document.documentElement.classList.contains('night');
  let seed = 2739;
  const rnd=()=> (seed=seed*16807%2147483647)/2147483647;
  const w=world.clientWidth,h=world.clientHeight,pixel=Math.max(3,Math.round(Math.min(w/282,h/160)));
  const W=Math.ceil(w/pixel), H=Math.ceil(h/pixel), mobile=w<=780||w<=1150&&w/h<=.8;
  const sky=document.querySelector('#sky'), hills=document.querySelector('#hills');
  sky.width=Math.round(W*1.06);sky.height=hills.height=H;hills.width=W;
  let c=sky.getContext('2d');
  function rect(x,y,sx,sy,color){
    c.fillStyle=color;
    c.fillRect(Math.round(x),Math.round(y),Math.round(sx),Math.round(sy));
  }
  if(night) for(let i=0;i<W*.6;i++){
    let x=rnd()*W,y=rnd()*H*.77;
    if(mobile?y>H*.41&&y<H*.79&&x>W*.04&&x<W*.95:x<W*.47&&x>W*.05&&y>H*.15&&y<H*.72)continue;
    rect(x,y,1,1,rnd()>.5?'#fff8e4':'#c6c7ff88');
  }
  // Cloud formations made from overlapping stepped puffs.
  function cloud(x,y,s,a,big){
    c.save();c.globalAlpha=a;
    const cols=night?['#686da8','#8581b8','#9995c6']:['#c4e8ff','#e7f7ff','#ffffff'];
    const puffs=big?[[0,3,10],[5,6,18],[10,10,13],[13,13,8],[18,8,9],[22,5,11],[27,7,5],[31,4,6],[34,2,6]]:[[0,2,7],[3,4,10],[6,7,9],[8,9,6],[12,5,9],[16,6,4],[20,3,4],[23,1,5]];
    function block(u,v,ww,hh,tone){
      const left=Math.round(u*s),top=Math.round(v*s);
      rect(x+left,y+top,Math.round((u+ww)*s)-left,Math.round((v+hh)*s)-top,cols[tone]);
    }
    for(let [u,v,len] of puffs)block(u,-v,len,v+1,0);
    for(let [u,v,len] of puffs)block(u,-v,len,v-1,1);
    for(let [u,v,len] of puffs)block(u,-v,len,Math.max(1,v-2),2);
    if(big){
      block(2,1,18,1,0);block(8,2,8,1,0);block(23,1,5,1,0);
      block(5,-3,6,1,1);block(16,-4,7,2,1);block(18,-5,3,1,1);
      block(31,-2,4,1,1);block(41,0,3,1,2);
    }
    c.restore();
  }
  if(mobile){
    cloud(-14,H*.21,.95,.86,true);cloud(W*.8,H*.16,.9,.77,true);
    cloud(W*.65,H*.39,.62,.48,false);cloud(-8,H*.47,.52,.6,false);
    cloud(W*.83,H*.63,1,.4,true);
  }else{
    cloud(-29,H*.25,1.15,.8,true);cloud(.31*W,H*.16,.72,.76,false);
    cloud(.48*W,H*.36,.94,.55,false);
    cloud(.71*W,H*.18,.56,.65,false);cloud(.89*W,H*.37,1.34,.98,true);
    cloud(.41*W,H*.55,.55,.56,false);cloud(-16,H*.57,.82,.64,false);
    cloud(.8*W,H*.58,1.1,.5,true);
  }
  c=hills.getContext('2d');
  const color=(day,n)=>night?n:day;
  const horizon=Math.min(H*(mobile?.26:.43),W*.3);
  // Blue distance, then grassier terraces with individual ridge lines.
  function ridge(pts,fill,top,texture){
    let i=1,bump=0;
    for(let x=0;x<W;x++){
      let u=x/W;
      while(pts[i][0]<u)i++;
      const [a,b]=pts[i-1],[d,e]=pts[i];
      let y=H-horizon*(b+(e-b)*(u-a)/(d-a));
      if(x%3===0)bump=Math.floor(rnd()*3);
      y=Math.round(y/2)*2+bump;
      rect(x,y,1,H,fill);
      rect(x,y,1,2,top);
      if(rnd()>.76)rect(x,y+2,1,1,top);
      if(texture&&rnd()>.58)rect(x,y+4+rnd()*8,2,1,texture);
    }
  }
  ridge([[0,.89],[.056,1],[.094,.83],[.155,.73],[.21,.61],[.28,.64],[.34,.51],[.43,.83],[.49,.72],[.56,.61],[.63,.69],[.72,.81],[.8,.73],[.89,.88],[.935,1.1],[1,.89]],color('#aadced','#68649e'),color('#afe1f2','#726ca4'));
  ridge([[0,.75],[.09,.65],[.15,.49],[.3,.6],[.37,.45],[.49,.62],[.55,.55],[.64,.74],[.78,.52],[.86,.66],[.96,.78],[1,.91]],color('#89cfde','#514e89'),color('#92d5e3','#595a90'));
  ridge([[0,.63],[.065,.49],[.13,.48],[.17,.36],[.37,.44],[.49,.34],[.8,.45],[.88,.35],[1,.7]],color('#72c6c2','#384d7f'),color('#78d1c6','#445a8a'));
  // Layered leafy silhouettes around the edges.
  function bush(x,y,r,light,base,shade){
    for(let j=0;j<3;j++){
      const a=x+(j-1)*r*.65, b=y+(j===1?0:r*.43);
      rect(a-.63*r,b+.24*r,r*1.26,r,shade);
      rect(a-.46*r,b+.09*r,r*.91,r*.8,base);
      rect(a-.56*r,b+.32*r,r,r*.48,base);
      rect(a-.27*r,b,r*.54,r*.28,light);
      rect(a-.46*r,b+.14*r,r*.26,r*.25,light);
      for(let k=0;k<r/3;k++)rect(a-.3*r+rnd()*.63*r,b+.28*r+rnd()*.35*r,2,1,rnd()>.5?light:shade);
    }
  }
  const canopy=(x,y,r)=>bush(x,y,r,color('#7bdb94','#467895'),color('#4bc89a','#32688b'),color('#36b89a','#21527b'));
  for(let i=0;i<2;i++){
    let side=i?1:-1,edge=i?W:0;
    canopy(edge-side*5,H-horizon*.58,horizon*.31);
    canopy(edge-side*18,H-horizon*.45,horizon*.24);
    canopy(edge-side*32,H-horizon*.31,horizon*.18);
  }
  ridge([[0,.35],[.1,.21],[.28,.13],[.55,.17],[.84,.19],[1,.38]],color('#5dc789','#26467a'),color('#7bde8a','#38647d'),color('#45bc88','#1b3c71'));
  for(let x=-6;x<W+8;x+=7+rnd()*12){
    let ratio=Math.pow(Math.abs(2*x/W-1),5);
    let r=5+rnd()*7+ratio*9;
    bush(x,H-r-(ratio*7),r,color('#b0ed6d','#5a8c92'),color('#76d664','#396784'),color('#46bb72','#234e79'));
  }
  ridge([[0,.16],[.1,.11],[.23,.07],[.46,.05],[.61,.09],[.74,.08],[.94,.13],[1,.18]],color('#89dd5b','#2a5474'),color('#c5f778','#528884'),color('#6dcd5c','#264067'));
  for(let i=0;i<W/6;i++){
    let x=rnd()*W,y=H-rnd()*(3+Math.pow(Math.abs(2*x/W-1),3)*6);
    rect(x,y,2,1,color('#b9f663','#468279'));
    if(rnd()>.82){
      rect(x,y-2,1,3,color('#41ad63','#1b586b'));
      rect(x-1,y-3,3,1,i%2?'#fffcec':'#ffe86c');
      rect(x,y-4,1,3,i%2?'#fffcec':'#ffe86c');
      rect(x,y-3,1,1,i%2?'#ffb334':'#ff8050');
    }
  }
}
new ResizeObserver(drawSky).observe(document.querySelector('#world'));
drawSky();
