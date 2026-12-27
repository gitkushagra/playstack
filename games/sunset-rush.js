// Sunset Rush — a single 3.6 km point-to-point race. All distances in metres.
gameModules.set('sunset-rush',(root,signal)=>{
  const T=window.THREE;
  const length=3600,clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),PI=Math.PI;
  const paints=['#ff3049','#18bfeb','#ffe546','#faf5ec','#a164ff'];
  const labels=['Crimson','Lagoon','Solar','Pearl','Violet'];
  const svg=path=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="'+path+'"/></svg>';
  const soundIcon=enabled=>svg('M2 9h4l6-5v16l-6-5H2z '+(enabled?'M15 7q6 5 0 10v-3q2-2 0-4z M18 3q10 9 0 18v-3q6-6 0-12z':'M15 8l3 3 3-3 1 1-3 3 3 3-1 1-3-3-3 3-1-1 3-3-3-3z'));
  const key=(id,label,icon,caption)=>'<button class="drive" data-control="'+id+'" aria-label="'+label+'">'+svg(icon)+'<span>'+caption+'</span></button>';
  root.innerHTML=`
    <div class="rush">
      <canvas class="backdrop" aria-hidden="true"></canvas>
      <canvas class="race-view" aria-label="Sunset Rush 3D coastal race"></canvas>
      <div class="shade"></div><div class="flare"></div>
      <div class="tools">
        <button class="tool race-help" aria-label="How to race">?</button>
        <button class="tool audio-toggle" aria-label="Mute engine"></button>
        <button class="tool pause" aria-label="Pause race" hidden>${svg('M5 4h5v16H5zm9 0h5v16h-5z')}</button>
      </div>
      <div class="intro">
        <div class="race-logo"><h3>Sunset <em>Rush</em></h3></div>
        <div class="garage">
          <div class="paint-group"><div class="eyeline">Car color</div>
            <div class="paint">${paints.map((p,i)=>'<button style="--paint:'+p+'" aria-label="'+labels[i]+'"></button>').join('')}</div>
          </div>
          <div class="launch"><p>Coast Highway &nbsp; / &nbsp; 3.6 km &nbsp; / &nbsp; 6 drivers</p>
          <button class="primary-race start-race">Start race</button></div>
        </div>
      </div>
      <div class="hud" hidden>
        <div class="position"><b>6</b> / 6</div>
        <div class="course"><div class="timing"><span class="clock"></span><span class="remaining"></span></div>
          <div class="progress"><i></i><span></span><span></span><span></span><span></span><span></span><span class="you"></span></div>
        </div>
        <div class="gauge"><strong class="speed">0</strong><span class="unit">KM/H</span>
          <div class="tank"><i></i></div><div class="eyeline">Nitro</div></div>
        <div class="callout" role="status"></div>
      </div>
      <div class="controls" hidden>
        <div>${key('left','Steer left','M20 10H9l5-5-3-3L1 12l10 10 3-3-5-5h11z','A')}
        ${key('right','Steer right','M4 10h11l-5-5 3-3 10 10-10 10-3-3 5-5H4z','D')}</div>
        <div>${key('brake','Brake or drift','M4 4h16v4H4zm0 6h16v4H4zm0 6h16v4H4z','BRAKE')}
        ${key('nitro','Nitro','M12 1h8l-6 8h6L7 23l3-10H4z','NITRO')}</div>
      </div>
      <div class="overlay" hidden>
        <div class="eyeline">Coast Highway</div><h3></h3><p></p>
        <div class="choices"><button class="primary-race resume">Resume</button><button class="alt-race restart">Restart</button></div>
      </div>
    </div>`;
  const q=s=>root.querySelector(s),shell=q('.rush'),canvas=q('.race-view'),sky=q('.backdrop');
  let renderer;
  try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})}
  catch{shell.innerHTML='<div class="overlay"><h3>Sunset Rush</h3><p>This game needs WebGL 2. Open Playstack in a browser with hardware acceleration enabled to race.</p></div>';return}
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.08,540);
  scene.fog=new T.Fog(0xffad97,60,370);
  const viewW=()=>canvas.clientWidth,viewH=()=>canvas.clientHeight;
  let seed=83079;
  function random(){seed=seed*16807%2147483647;return seed/2147483647}
  const pick=a=>a[Math.floor(random()*a.length)];
  const asphalt=s=>Math.sin(s/89)*34+Math.sin(s/53)*11+Math.sin(s/178)*21;
  // Ease into the course from a straight start grid.
  function road(s){
    const t=clamp((s-80)/145,0,1);
    return asphalt(s)*t*t*(3-2*t);
  }
  const slope=s=>(road(s+1)-road(s-1))*.5;
  const bend=s=>(slope(s+6)-slope(s-6))/12;
  const rise=s=>Math.sin(s/77)*2.5+Math.sin(s/145)*4;
  const pitch=s=>(rise(s+1)-rise(s-1))*.5;
  const group=(p,x=0,y=0,z=0)=>{const m=new T.Group();m.position.set(x,y,z);p.add(m);return m};
  const basic=(color,opts={})=>new T.MeshBasicMaterial({color,side:T.DoubleSide,...opts});
  const put=(p,geometry,material,x=0,y=0,z=0)=>{
    const m=new T.Mesh(geometry,material);m.position.set(x,y,z);p.add(m);return m;
  };
  function texture(w,h,paint){
    const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map;
  }
  // Build colored triangles in batches, with baked highlights on outward-facing edges.
  class Batch{
    constructor(){this.pos=[];this.colors=[];this.idx=[];this.uv=[]}
    face(a,b,c,d,tint,light=1,uv){
      const k=this.pos.length/3,col=new T.Color(tint).multiplyScalar(light);
      for(const p of [a,b,c,d]){this.pos.push(...p);this.colors.push(col.r,col.g,col.b)}
      this.idx.push(k,k+1,k+2,k,k+2,k+3);
      if(uv)this.uv.push(...uv);
    }
    box(x,y,z,w,h,d,c){
      const a=x-w/2,b=x+w/2,u=y-h/2,v=y+h/2,f=z+d/2,r=z-d/2;
      this.face([a,u,f],[b,u,f],[b,v,f],[a,v,f],c,.84);
      this.face([a,v,f],[b,v,f],[b,v,r],[a,v,r],c,1.26);
      this.face([a,u,r],[a,u,f],[a,v,f],[a,v,r],c,.6);
      this.face([b,u,r],[b,u,f],[b,v,f],[b,v,r],c,.51);
      this.face([a,u,r],[b,u,r],[b,v,r],[a,v,r],c);
      this.face([a,u,r],[b,u,r],[b,u,f],[a,u,f],c,.38);
    }
    mesh(parent,material=solid){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));
      if(this.uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
      geo.setIndex(this.idx);return put(parent,geo,material);
    }
  }
  const solid=basic(0xffffff,{vertexColors:true});
  const mapped=map=>basic(0xffffff,{map,vertexColors:true});
  const rubber=basic('#101022'),alloy=basic('#c1b8dc'),hub=basic('#282538');
  const tire=new T.CylinderGeometry(.354,.354,.28,24),rim=new T.CylinderGeometry(.246,.246,.294,20);
  const center=new T.CylinderGeometry(.195,.195,.301,16);
  const pool=texture(128,128,ctx=>{
    const g=ctx.createRadialGradient(64,64,4,64,64,64);
    g.addColorStop(0,'white');g.addColorStop(.45,'#ffffff99');g.addColorStop(1,'#ffffff00');
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  });
  function glow(p,x,y,z,w,h,color,opacity=1,shadow=false){
    const m=put(p,new T.PlaneGeometry(w,h),basic(color,{map:pool,transparent:true,opacity,depthWrite:false,...(shadow?{}:{blending:T.AdditiveBlending})}),x,y,z);
    return m;
  }
  const plate=basic(0xffffff,{map:texture(256,76,(c,w,h)=>{
    c.fillStyle='#fff1d5';c.fillRect(0,0,w,h);c.fillStyle='#212039';c.font='1000 56px sans-serif';c.textAlign='center';c.fillText('RUSH',128,59);
  })});
  const cars=[];
  function car(color,player=false){
    const pivot=group(scene),body=group(pivot),paint=basic(color,{vertexColors:true});
    const shell=new Batch(),trim=new Batch(),glass=new Batch(),lights=new Batch(),wheels=[];
    // Sculpt the coupe as successive cross sections, running rear to front.
    const profile=[
      [2.18,.95,.83],[2.00,1.04,.88],[1.38,1.08,.91],[.98,1.05,.87],
      [0,.99,.8],[-1.25,1.045,.85],[-1.92,1,.68],[-2.22,.88,.54]
    ];
    const ring=([z,w,h],side)=>[[0,.22,z],[side*(w-.13),.22,z],[side*w,.35,z],[side*w,h-.13,z],[side*(w-.11),h,z],[0,h+.012,z]];
    for(const side of [-1,1]){
      for(let i=1;i<profile.length;i++){
        const a=ring(profile[i-1],side),b=ring(profile[i],side);
        for(let k=0;k<5;k++)shell.face(a[k],b[k],b[k+1],a[k+1],0xffffff,[.27,.56,.71,1.34,1.04][k]);
      }
      const sideGlass=[[1.38,.83,.91],[.46,.7,1.345],[-.42,.67,1.34],[-1.43,.87,.84]];
      for(let k=1;k<sideGlass.length;k++){
        const [z,w,h]=sideGlass[k-1],[zz,ww,hh]=sideGlass[k];
        const p=[w*side,h,z],p2=[ww*side,hh,zz],low=[.944*side,.8,z],low2=[.934*side,.8,zz];
        glass.face(low,low2,p2,p,k===2?'#181c39':'#292947');
        if(side===1){
          const windows=k!==2;
          const material=windows?glass:shell;
          material.face([-w,h,z],p,p2,[-ww,hh,zz],windows?'#241f3c':'#ffffff',windows?1:1.22);
        }
        if(k===1||k===3){
          const v=k===1?1:-1;
          shell.face(p,p2,[p2[0]+side*.017,p2[1]-.024,p2[2]+v*.15],[p[0]+side*.024,p[1]-.05,p[2]+v*.13],0xffffff,1.2);
        }
      }
      trim.box(side*.92,.238,0,.21,.13,2.42,'#1d172c');
      trim.box(side*.972,.358,0,.118,.08,2.33,'#332237');
      trim.box(side*1.04,.905,-.74,.27,.06,.12,'#19152a');
      shell.box(side*1.15,.97,-.76,.235,.135,.24,'#fff');
      trim.box(side*.99,.42,1.32,.14,.44,.77,'#0f1020');
      for(const z of [-1.37,1.35]){
        const wheel=group(pivot,side*.949,.37,z);
        for(const [geom,mat] of [[tire,rubber],[rim,alloy],[center,hub]])put(wheel,geom,mat).rotation.z=PI/2;
        if(player){
          const spoke=new Batch();
          spoke.box(side*.157,0,0,.015,.04,.424,'#c7caec');
          spoke.box(side*.157,0,0,.015,.424,.04,'#c7caec');
          spoke.mesh(wheel);wheels.push(wheel);
        }
      }
      // Tail light strips, wing pylons, side intakes and exhaust tips.
      trim.box(side*.665,.705,2.196,.55,.162,.06,'#210c23');
      lights.box(side*.665,.724,2.236,.494,.062,.018,'#ff1836');
      lights.box(side*.89,.677,2.235,.047,.119,.019,'#ff3b51');
      lights.box(side*.669,.729,2.249,.477,.021,.01,'#ffd5cc');
      trim.box(side*.67,.946,1.864,.06,.248,.24,'#25182a');
      trim.box(side*1.11,1.081,1.917,.06,.13,.365,'#24172b');
      trim.box(side*.69,.286,2.221,.332,.155,.072,'#868099');
      trim.box(side*.69,.286,2.26,.26,.1,.019,'#080716');
      trim.box(side*.88,.405,2.19,.116,.173,.03,'#291529');
      lights.box(side*.58,.494,-2.225,.5,.08,.015,'#fff3bb');
    }
    shell.box(0,.516,2.154,1.884,.579,.074,'#fff');
    shell.box(0,.37,-2.16,1.73,.35,.11,'#fff');
    // A narrow contrasting centre stripe with twin pinstripes.
    if(player){
      for(const side of [-1,1]){
        const l=side*.019,r=side*.129;
        for(const [rear,front,top,low] of [[2.18,2,.85,.9],[2,1.38,.9,.93],[.45,-.41,1.351,1.349]]){
          trim.face([l,top,rear],[r,top,rear],[r,low,front],[l,low,front],'#1e1b35');
        }
        trim.face([l,.82,2.193],[r,.82,2.193],[r,.76,2.193],[l,.76,2.193],'#1f1c32');
      }
    }
    trim.box(0,.226,2.132,1.92,.169,.154,'#0f1024');
    trim.box(0,.454,2.207,.83,.202,.038,'#150f22');
    trim.box(0,.684,2.199,.83,.108,.037,'#1d162e');
    trim.box(0,1.071,1.91,2.216,.065,.294,'#241932');
    trim.box(0,1.095,2.052,2.22,.023,.018,'#625572');
    trim.box(0,.205,-2.12,1.99,.105,.32,'#141125');
    for(let i=-2;i<=2;i++)trim.box(i*.18,.178,2.191,.037,.127,.184,'#121324');
    // Rear glass slats and warm sky reflected in the roof.
    for(let j=0;j<6;j++){
      const t=j/6,z=1.378-.92*t,h=.923+.435*t,w=.796-.143*t;
      glass.face([-w,h,z],[w,h,z],[w,h+.042,z-.088],[-w,h+.042,z-.088],['#434067','#555072','#675476','#845976','#a2677c','#d28681'][j]);
    }
    shell.mesh(body,paint);trim.mesh(body);glass.mesh(body);lights.mesh(body);
    put(body,new T.PlaneGeometry(.54,.152),plate,0,.45,2.231);
    glow(pivot,0,.047,0,3.75,7.55,0x05021a,.95,true).rotation.x=-PI/2;
    const tails=[],jets=[];
    for(const side of [-1,1]){
      tails.push(glow(body,side*.67,.72,2.27,1.02,.57,0xff153c,.6));
      if(player){
        const jet=group(body,side*.693,.285,2.28);
        const fire=put(jet,new T.CylinderGeometry(.01,.12,1.42,10),basic(0x62ffff),0,0,.7);
        fire.rotation.x=PI/2;
        glow(jet,0,.08,1,1.02,.88,0x257aff,.96);
        glow(jet,0,-.18,1,1.8,4,0x00caff,.88).rotation.x=-PI/2;
        jets.push(jet);
      }
    }
    const car={pivot,body,paint,wheels,jets,tails,s:0,x:0,v:0};
    cars.push(car);return car;
  }
  const me=car(paints[0],true);
  const rivals=['#1ac7fb','#ffcb1a','#9945ef','#faf7ea','#ff6918'].map(c=>car(c));

  // Scenery has separate batches for each stretch, culled as it passes the camera.
  const asphaltMap=texture(1024,1024,(c,w,h)=>{
    c.fillStyle='#39354e';c.fillRect(0,0,w,h);
    for(let i=0;i<50000;i++){
      c.fillStyle=i%2?'#decaff10':'#15122930';c.fillRect(random()*w,random()*h,1+2*random(),1+random()*4);
    }
    for(let i=0;i<4;i++)for(const dx of [-49,49]){
      const x=128+256*i+dx;
      const g=c.createLinearGradient(x-40,0,x+40,0);
      g.addColorStop(0,'#110f2d00');g.addColorStop(.5,'#15102856');g.addColorStop(1,'#110f2d00');
      c.fillStyle=g;c.fillRect(x-40,0,80,h);
    }
    c.fillStyle='#fbefdb';
    for(let i=1;i<4;i++)for(const y of [0,512])c.fillRect(256*i-4,y,8,200);
    for(const s of [0,1]){
      c.fillStyle='#d5b6bf';c.fillRect(s*985,0,39,h);
      c.fillStyle='#ff6a36';for(let j=0;j<8;j++)c.fillRect(s*985,j*128,39,64);
      c.fillStyle='#fff7dd';c.fillRect(49+915*s,0,10,h);
    }
    const g=c.createLinearGradient(0,0,w,0);
    g.addColorStop(0,'#dd54334d');g.addColorStop(.16,'#de674300');g.addColorStop(.5,'#f78a5925');g.addColorStop(.86,'#5c8aff00');g.addColorStop(1,'#42afff4d');
    c.fillStyle=g;c.fillRect(0,0,w,h);
  });
  asphaltMap.wrapT=T.RepeatWrapping;asphaltMap.anisotropy=4;
  const roadMat=mapped(asphaltMap);
  const towerMap=texture(256,512,(c,w,h)=>{
    c.fillStyle='#272549';c.fillRect(0,0,w,h);
    for(let j=0;j<38;j++)for(let i=0;i<12;i++){
      c.fillStyle=pick(['#6c4a74','#43456f','#504671','#ff9b74','#2a284f','#2c284f','#31335e','#eb6681','#7a85ae','#393a63']);
      c.fillRect(i*21+4,j*14+3,15,7);
    }
  });
  const buildings=mapped(towerMap),uv=[0,0,1,0,1,1,0,1];
  const signs=['SUNSET   //   RUSH','01   /   MARINA','02   /   SKYBRIDGE','03   /   DOWNTOWN','FINISH'];
  const archMaterials=signs.map(label=>mapped(texture(1024,128,(c,w,h)=>{
    c.fillStyle='#14112c';c.fillRect(0,0,w,h);c.fillStyle='#ecff54';c.fillRect(0,0,w,7);c.fillRect(0,h-7,w,7);
    c.save();c.transform(1,0,-.16,1,13,0);
    c.fillStyle='#f6fbff';c.textAlign='center';c.font='900 78px sans-serif';c.fillText(label,512,92);
    for(let i=0;i<3;i++){c.fillStyle='#ecff54';c.fillRect(42+36*i,28,19,72);c.fillRect(892+36*i,28,19,72)}
    c.restore();
  })));
  const decals=new Batch();
  for(const [s,i] of [[31,0],[640,1],[1520,2],[2440,3],[length,4]]){
    const x=road(s),y=rise(s),z=-s,sign=new Batch();
    for(const side of [-1,1]){
      decals.box(x+side*9.8,y+3.6,z,.46,7.2,.55,'#252043');
      decals.box(x+side*9.8,y+3.6,z+.31,.16,7.2,.1,'#fdce72');
    }
    sign.face([x-10,y+5.35,z],[x+10,y+5.35,z],[x+10,y+7.85,z],[x-10,y+7.85,z],0xffffff,1,uv);
    sign.mesh(scene,archMaterials[i]);
  }
  decals.mesh(scene);
  function palm(m,x,y,z,height){
    const lean=random()*1.6-.8,crown=x+lean,h=y+height;
    m.face([x-.2,y,z],[x+.2,y,z],[crown+.11,h,z],[crown-.11,h,z],'#382547');
    m.face([x,y,z-.16],[x,y,z+.16],[crown,h,z+.14],[crown,h,z-.14],'#522946');
    for(let i=0;i<11;i++){
      const a=i*2.4,dx=Math.cos(a),dz=Math.sin(a),reach=2+random()*2.4,dy=random()*2.6-1.6;
      const tint=pick(['#18314a','#2c2c4e','#283458','#292045','#2c3951']);
      const edge=(u,v)=>[crown+u*dx*reach+dz*v,h+Math.sin(u*PI)*1.05+dy*u,z+u*dz*reach-dx*v];
      m.face(edge(0,0),edge(.48,.5),edge(.5,0),edge(.48,-.5),tint,1.08);
      m.face(edge(.48,-.5),edge(.48,.5),edge(.84,.21),edge(1,-.12),tint);
      m.face(edge(0,0),edge(.48,.5),edge(.48,-.5),edge(0,0),tint);
    }
  }
  const sectors=[];
  for(let start=-96;start<length+420;start+=96){
    const part=group(scene),street=new Batch(),m=new Batch(),city=new Batch();
    sectors.push({start,part});
    const bridge=start>=1440&&start<2304;
    const center=start>=2304;
    for(let s=start;s<start+96;s+=3){
      const x=road(s),nx=road(s+3),y=rise(s),ny=rise(s+3),z=-s;
      function strip(l,r,h,k,color,batch=m,map=null){
        batch.face([x+l,y+h,z],[x+r,y+k,z],[nx+r,ny+k,z-3],[nx+l,ny+h,z-3],color,1,map);
      }
      strip(-10,10,0,0,'#fff',street,[0,s/20,1,s/20,1,(s+3)/20,0,(s+3)/20]);
      if(s===0||s===length){
        for(let j=0;j<2;j++)for(let i=0;i<34;i++){
          const lane=(i-17)*.52;
          const point=(u,t)=>[road(s+t)+u,rise(s+t)+.025,-s-t];
          m.face(point(lane,j*.52),point(lane+.52,j*.52),point(lane+.52,(j+1)*.52),point(lane,(j+1)*.52),(j+i)%2?'#ffefe9':'#25243a');
        }
      }
      for(const side of [-1,1]){
        const rail=side*10;
        strip(rail,rail,-.1,.81,'#353454');strip(rail,side*10.36,.82,.82,'#c2b5d2');
        strip(side*9.99,side*9.99,.51,.63,side===1?'#5ce9ff':'#ff995a');
        if(!bridge)strip(rail,side*80,-.12,-.12,side===1||center?'#4e4161':'#6367a0');
        if(s%12===0){
          m.box(x+side*10,y+.64,z,.17,.95,.17,'#27243c');
          m.box(x+side*10,y+1.02,z+.1,.14,.14,.07,'#fffcb2');
        }
        if(s%36===0){
          const pole=x+side*10.5;
          m.box(pole,y+3.7,z,.14,7.4,.17,'#2b2b47');
          m.box(pole-side*1.27,y+7.39,z,2.68,.14,.21,'#3b3458');
          m.box(pole-side*2,y+7.28,z,1.55,.11,.24,'#fff8b7');
          m.box(pole-side*.085,y+3.8,z+.1,.062,5,.06,side>0?'#72eaff':'#ff827e');
        }
        if(!bridge && (s%21===0||s<110&&s%12===0))palm(m,x+side*(13+random()*3.8),y,z,6.4+random()*6);
        if(bridge && s%96===0){
          const px=x+side*12.4;
          m.box(px,y+10,z,1.28,27,2,'#6d344d');
          m.box(px,y+20.2,z,1.6,7.1,2.3,'#ae5159');
          m.box(px,y+13,z+1.1,.33,20,.1,'#ffbd75');
          if(side===1)m.box(x,y+17,z,25,1.6,1.5,'#8d435d');
          for(let j=-4;j<=4;j++)if(j){
            const end=s+j*10,ex=road(end)+side*11.2;
            m.face([px-.1,y+21,z],[px+.1,y+21,z],[ex+.08,rise(end),-end],[ex-.08,rise(end),-end],'#ee8981');
          }
        }
        if(!bridge && s%24===0 && (side>0||center||s<65)){
          const xx=x+side*(29+random()*20),w=8+random()*13,h=9+random()*(center?61:32);
          const left=xx-w/2,right=xx+w/2,b=y-.6,t=b+h;
          city.face([left,b,z],[right,b,z],[right,t,z],[left,t,z],0xffdbc9,1,uv);
          city.face([xx-side*w/2,b,z],[xx-side*w/2,b,z-w],[xx-side*w/2,t,z-w],[xx-side*w/2,t,z],0xccdfff,.73,uv);
          const accent=pick(['#f851aa','#59dbef','#ff976f','#ff5f80']);
          m.box(xx,t,z-w/2,w+.1,.45,w+.1,accent);
          m.box(xx-side*w/2,t-h*.5,z,.26,h,.26,accent);
          if(h>23){m.box(xx,t+1,z-w/2,w*.58,2,w*.55,'#41355c');m.box(xx,t+4,z-w/2,.16,8,.16,'#2c2545')}
        }
        const curve=bend(s+8);
        if(s%9===0&&curve*side<-.0036){
          const xx=x+side*10.22,by=y+1.8;
          m.box(xx,by,z,2,1.42,.16,'#211e39');
          for(const up of [1,-1])m.face([xx-side*.55,by,z+.09],[xx+side*.15,by,z+.09],[xx+side*.77,by+up*.61,z+.09],[xx+side*.07,by+up*.61,z+.09],'#edff4f');
        }
      }
    }
    street.mesh(part,roadMat);m.mesh(part);if(city.pos.length)city.mesh(part,buildings);
  }
  const water=texture(512,512,(c,w,h)=>{
    c.fillStyle='#66679b';c.fillRect(0,0,w,h);
    for(let j=0;j<1600;j++){
      c.fillStyle=pick(['#cdb3da55','#453e843b','#eeabb567','#593a7b63']);
      c.fillRect(random()*w,random()*h,random()*74+3,random()*3+.5);
    }
  });
  water.wrapS=water.wrapT=T.RepeatWrapping;water.repeat.set(23,115);
  const ocean=put(scene,new T.PlaneGeometry(1800,6000),basic('#fff',{map:water}),0,-10,-1900);
  ocean.rotation.x=-PI/2;
  // A painted, panoramic horizon turns with the camera.
  const panorama=document.createElement('canvas');panorama.width=4096;panorama.height=1024;
  function horizon(){
    const c=panorama.getContext('2d'),w=panorama.width,h=panorama.height;
    const colors=c.createLinearGradient(0,0,0,730);
    for(const [at,color] of [[0,'#201940'],[.37,'#50417f'],[.65,'#b36096'],[.86,'#ff826e'],[1,'#ffca90']])colors.addColorStop(at,color);
    c.fillStyle=colors;c.fillRect(0,0,w,h);
    const sunX=2120,sunY=602;
    const halo=c.createRadialGradient(sunX,sunY,64,sunX,sunY,460);
    halo.addColorStop(0,'#ffd384d9');halo.addColorStop(1,'#ff765300');
    c.fillStyle=halo;c.fillRect(sunX-500,0,1000,h);
    c.save();c.beginPath();c.arc(sunX,sunY,99,0,2*PI);c.clip();
    const sun=c.createLinearGradient(0,520,0,690);sun.addColorStop(0,'#fffdd6');sun.addColorStop(1,'#ffd144');
    c.fillStyle=sun;c.fillRect(sunX-105,sunY-100,210,110);
    for(let j=0;j<7;j++)c.fillRect(sunX-105,sunY+12+j*14,210,12-j);
    c.restore();
    for(let i=0;i<140;i++){
      c.fillStyle=i%2?'#ffc3b137':'#cf75ad44';c.fillRect(random()*w,342+random()*293,random()*164,random()*5);
    }
    for(let layer=0;layer<3;layer++){
      c.fillStyle=['#af647f','#84527b','#594879'][layer];
      c.beginPath();c.moveTo(0,h);
      for(let x=0;x<=w+10;x+=12)c.lineTo(x,677+layer*23+Math.sin(x*.02+layer)*24+Math.sin(x*.009+1)*32-random()*16);
      c.lineTo(w,h);c.fill();
    }
    for(let i=0;i<330;i++){
      const x=random()*w,top=747-random()*88;
      c.fillStyle=pick(['#584477','#664777','#81597e']);c.fillRect(x,top,10+random()*28,140);
      c.fillStyle='#ffd49488';c.fillRect(x,top,12,2);
    }
  }
  horizon();
  const ctx=sky.getContext('2d');
  let ratio=1;
  function size(){
    const w=viewW(),h=viewH();if(!w||!h)return;
    ratio=w/h;camera.aspect=ratio;
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65,Math.sqrt(2200000/(w*h))));
    renderer.setSize(w,h,false);sky.width=Math.round(w*1.25);sky.height=Math.round(h*1.25);
    camera.updateProjectionMatrix();
  }
  const observer=new ResizeObserver(size);observer.observe(shell);size();
  const storage={
    get(key,fallback){try{return localStorage.getItem('rush-'+key)??fallback}catch{return fallback}},
    put(key,value){try{localStorage.setItem('rush-'+key,value)}catch{}}
  };
  const audioButton=q('.audio-toggle');
  let sound=storage.get('audio','on')==='on',audio,blocked=false;
  const audible=()=>sound&&(mode==='count'||mode==='race')&&!signal.aborted;
  function soundUI(){
    const enabled=sound&&!blocked;
    audioButton.innerHTML=soundIcon(enabled);
    audioButton.title=enabled?'Mute sound':'Enable sound';
    audioButton.setAttribute('aria-label',audioButton.title);
  }
  function unavailable(error){
    if(!audible())return;
    console.warn('Sunset Rush audio needs another tap.',error);
    blocked=true;soundUI();
  }
  // Unlock Web Audio in the Start/Resume gesture, before any network request.
  // Keep one uninterrupted engine loop and ramp its pitch instead of repeatedly
  // changing the playback rate of a streaming media element.
  function raceAudio(){
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!Context)return mediaAudio();
    const ctx=new Context();
    const master=ctx.createGain();
    master.gain.value=0;master.connect(ctx.destination);
    function loop(buffer,volume){
      const src=ctx.createBufferSource(),level=ctx.createGain();
      src.buffer=buffer;src.loop=true;level.gain.value=volume;
      src.connect(level);level.connect(master);src.start();
      return {src,level:level.gain};
    }
    // Give the engine an immediate low exhaust note and nitro a sustained
    // rush of air. Both keep working offline or if either WAV fails to decode.
    const rpm=ctx.createBuffer(1,24000,24000),wind=ctx.createBuffer(1,24000,24000);
    const rumble=rpm.getChannelData(0),noise=wind.getChannelData(0);
    for(let i=0;i<rumble.length;i++){
      const phase=2*PI*i/24000*82;
      rumble[i]=.14*Math.sin(phase)+.08*Math.sin(phase*2)+.06*Math.sin(phase*3);
      noise[i]=.72*(noise[i-1]||0)+.28*(Math.random()*2-1);
    }
    const exhaust=loop(rpm,.87),air=loop(wind,0);
    let motor,burst,shot;
    async function load(name){
      try{
        const res=await fetch('./assets/rush/'+name+'.wav',{signal});
        if(!res.ok)throw Error('HTTP '+res.status);
        const buffer=await ctx.decodeAudioData(await res.arrayBuffer());
        if(signal.aborted)return;
        if(name==='engine'){
          motor=loop(buffer,0);
          motor.src.playbackRate.value=exhaust.src.playbackRate.value;
          motor.level.setTargetAtTime(.96,ctx.currentTime,.08);
          exhaust.level.setTargetAtTime(.45,ctx.currentTime,.08);
        }else burst=buffer;
      }catch(error){
        if(!signal.aborted)console.warn('Using generated '+name+' sound.',error);
      }
    }
    let loaded=false;
    ctx.onstatechange=()=>{
      if(!audible())return;
      blocked=ctx.state!=='running';soundUI();
    };
    // Some browsers leave resume() pending instead of rejecting it. Allow
    // the next driving gesture to unlock the context without changing mute.
    function wake(){
      if(!audible()||ctx.state==='running')return;
      blocked=true;soundUI();
      ctx.resume().catch(unavailable);
    }
    shell.addEventListener('pointerdown',e=>{
      if(e.target.closest('.drive'))wake();
    },{signal});
    document.addEventListener('keydown',e=>{
      if(!e.repeat&&keys[e.code])wake();
    },{signal});
    return {
      start(){
        wake();
        if(!loaded){loaded=true;load('engine');load('boost')}
      },
      update(rate,volume,nitro){
        const t=ctx.currentTime;
        exhaust.src.playbackRate.setTargetAtTime(rate,t,.055);
        if(motor)motor.src.playbackRate.setTargetAtTime(rate,t,.055);
        master.gain.setTargetAtTime(volume,t,.025);
        air.level.setTargetAtTime(nitro?.33:0,t,.065);
      },
      boost(){
        if(!burst)return;
        shot?.stop();shot=ctx.createBufferSource();shot.buffer=burst;
        shot.connect(master);shot.start();
      },
      stop(){
        master.gain.setTargetAtTime(0,ctx.currentTime,.008);
        air.level.value=0;shot?.stop();shot=null;
      },
      close(){
        ctx.onstatechange=null;master.disconnect();
        ctx.close().catch(error=>console.warn('Closing race audio',error));
      }
    };
  }
  function mediaAudio(){
    const motor=new Audio('./assets/rush/engine.wav'),burst=new Audio('./assets/rush/boost.wav');
    motor.loop=true;motor.preservesPitch=false;burst.volume=.82;
    return {
      start(){if(motor.paused)motor.play().catch(unavailable)},
      update(rate,volume){motor.playbackRate=rate;motor.volume=volume},
      boost(){burst.currentTime=0;burst.play().catch(error=>console.warn('Nitro audio',error))},
      stop(){motor.pause();burst.pause()},
      close(){for(const clip of [motor,burst]){clip.pause();clip.removeAttribute('src');clip.load()}}
    };
  }
  function syncAudio(){
    blocked=false;soundUI();
    if(!audible()){audio?.stop();return}
    if(!audio){
      try{audio=raceAudio()}
      catch(error){console.warn('Using media playback for Sunset Rush.',error);audio=mediaAudio()}
    }
    audio.start();
  }
  audioButton.onclick=()=>{
    sound=blocked||!sound;storage.put('audio',sound?'on':'off');
    syncAudio();
  };
  const swatches=[...root.querySelectorAll('.paint button')];
  function paintCar(i){
    me.paint.color.set(paints[i]);
    swatches.forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
    storage.put('paint',i);
  }
  swatches.forEach((b,i)=>b.onclick=()=>paintCar(i));
  paintCar(clamp(+storage.get('paint','0')||0,0,paints.length-1));
  const buttons=[...root.querySelectorAll('.drive')],markers=[...root.querySelectorAll('.progress span')];
  const keys={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',KeyS:'brake',ArrowDown:'brake',Space:'brake',ArrowUp:'nitro',KeyW:'nitro',ShiftLeft:'nitro',ShiftRight:'nitro',KeyN:'nitro'};
  const held=new Map(),pulses=new Map();
  function down(action){if((pulses.get(action)||0)>elapsed)return true;for(const value of held.values())if(value===action)return true;return false}
  function showKeys(){for(const b of buttons)b.classList.toggle('held',down(b.dataset.control))}
  function release(){held.clear();pulses.clear();showKeys()}
  for(const b of buttons){
    b.onpointerdown=e=>{
      if(e.button!==0)return;
      b.setPointerCapture(e.pointerId);held.set(e.pointerId,b.dataset.control);
      pulses.set(b.dataset.control,elapsed+(b.dataset.control==='nitro'?.38:.135));showKeys();
    };
    b.onlostpointercapture=b.onpointercancel=b.onpointerup=e=>{held.delete(e.pointerId);showKeys()};
    b.oncontextmenu=e=>e.preventDefault();
  }
  const order=(n)=>n+(['st','nd','rd'][n-1]||'th');
  const format=t=>Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0');
  let mode='grid',previous,clock=0,count=0,elapsed=0,energy=1,boost=false,drift=false,boostLock=false;
  let steer=0,slide=0,rank=6,impact=0,cooldown=0,pass=0,contact='',progress=0,look=0,frame,lastTime=0;
  const best=()=>Number(storage.get('best','0'));
  const help='Auto throttle  ·  Steer with A / D or ← / →\nBrake with ↓ or Space while turning to drift.\nHold Shift or ↑ for nitro. Drifting refills it.';
  function ui(next){
    mode=next;
    q('.intro').hidden=mode!=='grid';
    q('.hud').hidden=!['race','count'].includes(mode);
    q('.controls').hidden=q('.hud').hidden;
    q('.pause').hidden=q('.hud').hidden;
    q('.overlay').hidden=mode!=='pause'&&mode!=='finish';
    if(q('.hud').hidden)release();
    q('.race-help').hidden=mode!=='grid';
    q('.restart').hidden=mode==='help';
    if(mode==='help'){
      q('.overlay').hidden=false;
      q('.overlay h3').textContent='How to race';
      q('.overlay p').textContent='Beat five rivals to the finish. Acceleration is automatic.\n\nHold the arrows to steer. Brake while turning to drift. Hold Nitro for a burst of speed. Drifting recharges it.\n\nUse A / D or ← / → to steer, Space to brake, Shift for nitro, P to pause.';
    }
    if(mode==='pause'){
      q('.overlay h3').textContent='Paused';
      q('.overlay p').textContent=help;
    }
    syncAudio();
    q('.resume').textContent=mode==='finish'?'Race again':mode==='help'?'Back':'Resume';
    q('.restart').textContent=mode==='finish'?'Garage':'Restart';
  }
  function grid(){
    release();clock=elapsed=steer=slide=impact=cooldown=pass=progress=look=0;
    energy=1;boost=drift=boostLock=false;rank=6;
    shell.classList.remove('hit','boost');
    Object.assign(me,{x:-2.3,s:0,v:0});
    rivals.forEach((r,i)=>Object.assign(r,{x:[2.3,-6.45,6.45,-2.3,2.3][i],s:5+5*i,v:0,finish:0}));
    lastPuff=0;for(const cloud of smoke)cloud.userData.start=undefined;
    ui('grid');
  }
  function begin(){
    grid();count=3;ui('count');
  }
  function pause(){
    if(mode==='pause')ui(previous);
    else if(mode==='race'||mode==='count'){previous=mode;ui('pause')}
  }
  function finish(){
    const record=best(),improved=!record||elapsed<record;
    if(improved)storage.put('best',elapsed);
    ui('finish');q('.overlay h3').textContent=rank===1?'Victory!':order(rank)+' place';
    q('.overlay p').textContent='Time '+format(elapsed)+'   /   '+(improved?'New personal best':'Best '+format(record))+'\n'+(rank===1?'You beat all five rivals.':'Use nitro on the straights and drift through bends.');
  }
  q('.start-race').onclick=begin;q('.pause').onclick=pause;
  q('.race-help').onclick=()=>ui('help');
  q('.resume').onclick=()=>mode==='help'?grid():mode==='finish'?begin():pause();
  q('.restart').onclick=()=>mode==='finish'?grid():begin();
  document.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    if(e.code==='KeyP'){if(!e.repeat)pause();return}
    if(e.code==='KeyR'&&mode!=='grid'){if(!e.repeat)begin();return}

    if(!keys[e.code]||!['race','count'].includes(mode))return;
    e.preventDefault();held.set(e.code,keys[e.code]);showKeys();
  },{signal});
  document.addEventListener('keyup',e=>{held.delete(e.code);showKeys()},{signal});
  const suspend=()=>{if(['race','count'].includes(mode))pause()};
  window.addEventListener('blur',suspend,{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()},{signal});
  // Motion in track coordinates. Lateral velocity has inertia and a centrifugal component.
  function step(dt){
    if(mode==='count'){count-=dt;if(count<=0){ui('race');count=0}return}
    if(mode!=='race')return;
    elapsed+=dt;
    for(const [input,expiry] of pulses)if(elapsed>=expiry){pulses.delete(input);showKeys()}
    impact=Math.max(0,impact-dt);cooldown-=dt;pass-=dt;
    const direction=Number(down('right'))-Number(down('left'));
    const braking=down('brake'),nitro=down('nitro');
    steer+=(direction-steer)*(1-Math.exp(-9*dt));
    drift=braking&&Math.abs(steer)>.32&&me.v>24;
    if(!nitro)boostLock=false;
    const use=nitro&&!braking&&energy>0&&!boostLock;
    if(use&&!boost&&sound)audio?.boost();
    boost=use;
    energy=clamp(energy+(use?-.282:drift?.42:.028)*dt,0,1);
    if(!energy)boostLock=true;
    const top=boost?86:66;
    let acc=boost?21:12-6*me.v/66;
    if(braking)acc=drift?-7.8:-29;
    else if(me.v>top)acc=-11;
    else acc=Math.min(acc,(top-me.v)*3);
    me.v=clamp(me.v+acc*dt,0,86);
    const curve=bend(me.s);
    const grip=drift?3.9:7.8;
    const desired=steer*(drift?20:17)*Math.min(1,me.v/12)-curve*me.v*me.v*(drift?.125:.40);
    slide+=(desired-slide)*(1-Math.exp(-grip*dt));
    me.x+=slide*dt;me.s+=me.v*dt;
    if(Math.abs(me.x)>8.42){
      const side=Math.sign(me.x);me.x=8.42*side;
      if(cooldown<=0){
        me.v*=.68;slide=-side*8;cooldown=.64;impact=.36;contact='Barrier';
      }else{me.v=Math.max(0,me.v-21*dt);slide=-side*1.8}
    }
    for(const [i,r] of rivals.entries()){
      const fast=56+i*2.77+2.6*Math.sin(elapsed*.59+i);
      const target=fast-Math.min(6,Math.abs(bend(r.s))*540);
      r.v+=clamp((target-r.v)*2,-12,9.6+i*.55)*dt;
      r.s+=r.v*dt;
      const lane=[2.3,-6.45,6.45,-2.3,2.3][i];
      r.x=lane+Math.sin(elapsed*.66+i)*.95*Math.min(elapsed/4,1);
      if(!r.finish&&r.s>=length)r.finish=elapsed;
      if(Math.abs(r.s-me.s)<4.28&&Math.abs(r.x-me.x)<2.12){
        const side=Math.sign(me.x-r.x)||1;
        if(cooldown<=0){
          if(r.s>me.s){me.v=Math.min(me.v*.79,r.v-1);me.v=Math.max(0,me.v);me.s=r.s-4.32}
          else r.v*=.82;
          slide=side*7;me.x=clamp(r.x+side*2.18,-8.4,8.4);
          impact=.32;contact='Contact';cooldown=.48;
        }
      }
    }
    const position=1+rivals.filter(r=>r.s>me.s).length;
    if(position<rank)pass=.78;
    rank=position;
    if(me.s>=length)finish();
  }
  const speedNumber=q('.speed'),distance=q('.remaining'),place=q('.position b'),notice=q('.callout');
  const clockEl=q('.clock'),tank=q('.tank i'),meter=q('.progress i');
  const text=(el,value)=>{if(el.textContent!==String(value))el.textContent=value};
  function hud(){
    const percent=s=>clamp(s/length*100,0,100)+'%';
    text(speedNumber,Math.round(me.v*3.6));text(place,rank);
    text(distance,Math.ceil(Math.max(0,length-me.s))+' m');text(clockEl,format(elapsed));
    meter.style.width=percent(me.s);tank.style.width=energy*100+'%';
    markers.forEach((m,i)=>m.style.left=percent(rivals[i]?.s??me.s));
    notice.classList.toggle('count',count>0||elapsed<.68);
    text(notice,count>0?Math.ceil(count):elapsed<.68?'GO!':impact>0?contact:boost?'Nitro':drift?'Drift +':pass>0?'Overtake':length-me.s<260?'Final stretch':'');
    shell.classList.toggle('boost',boost);shell.classList.toggle('hit',impact>.18);
    if(sound&&audio){
      const gear=Math.floor(me.v/15);
      const rate=.65+Math.min(1.25,me.v*.011+(me.v-gear*15)*.029+(boost?.15:0));
      audio.update(rate,.53+Math.min(.28,me.v*.004),boost);
    }
  }
  // Recycle translucent tyre smoke puffs and streaks of light at high speed.
  const smoke=Array.from({length:24},()=>glow(scene,0,0,0,1,1,0xcac5ef,.12));
  let puff=0,lastPuff=0;
  function effects(dt){
    if(drift&&mode==='race'&&elapsed-lastPuff>.045){
      lastPuff=elapsed;
      for(const side of [-1,1]){
        const cloud=smoke[puff++%smoke.length];
        cloud.position.copy(me.pivot.position);
        cloud.position.x+=side*.92;cloud.position.z+=1.37;
        cloud.position.y+=.2;cloud.userData.start=elapsed;
      }
    }
    for(const cloud of smoke){
      const age=elapsed-cloud.userData.start;
      cloud.visible=mode==='race'&&age>=0&&age<.42;
      if(!cloud.visible)continue;
      cloud.position.y+=1.22*dt;cloud.scale.setScalar(1.25+age*6);
      cloud.quaternion.copy(camera.quaternion);
      cloud.material.opacity=.32*(1-age/.42);
    }
  }
  function draw(dt){
    const gridView=mode==='grid',portrait=ratio<.83;
    const s=me.s,x=road(s)+me.x,y=rise(s),angle=Math.atan(slope(s));
    for(const item of sectors)item.part.visible=item.start>s-130&&item.start<s+420;
    for(const c of cars){
      const mine=c===me;
      c.pivot.visible=mine||c.s>s-14&&c.s<s+395;
      const yaw=-Math.atan(slope(c.s));
      c.pivot.position.set(road(c.s)+c.x,rise(c.s)+.028,-c.s);
      c.pivot.rotation.order='YXZ';
      c.pivot.rotation.set(pitch(c.s)*Math.cos(yaw),yaw-(mine?steer*(drift?.42:.13):0),mine?-steer*(drift?.06:.026):0);
      if(mine){
        for(const w of c.wheels)w.rotation.x-=dt*c.v/.354;
        c.body.rotation.x=boost?.019:down('brake')?-.037:0;
        for(const j of c.jets){j.visible=boost&&mode==='race';j.scale.z=.86+Math.sin(clock*49)*.21}
        for(const t of c.tails)t.material.opacity=down('brake')?1:.4;
      }
    }
    const smooth=1-Math.exp(-6*dt);
    progress+=((gridView?0:1)-progress)*smooth;
    look+=((boost?1:0)-look)*smooth;
    const camSide=(portrait?2.16:3.75)*(1-progress)*(1+(reduced.matches?0:.12*Math.sin(clock*.6)));
    const cameraHeight=(portrait?2.44:1.82)*(1-progress)+(portrait?3.65:3.18)*progress;
    const back=(portrait?8.56:7.25)+.46*look-(!portrait?.85:0)*(1-progress);
    const shake=(reduced.matches?0:impact*.17)*Math.sin(clock*88);
    camera.position.set(x-Math.sin(angle)*back+camSide*Math.cos(angle)-slide*.042,y+cameraHeight-back*pitch(s)+shake,-s+Math.cos(angle)*back+Math.sin(angle)*camSide);
    const incline=(portrait?.32:ratio>1.45?.277:.246)*progress+(portrait?.255:.148)*(1-progress);
    const tilt=angle-Math.atan2(camSide,back)*(portrait?1:1.16)+(slope(s+10)-slope(s))*.26*progress;
    camera.rotation.order='YXZ';
    camera.rotation.set(-incline+pitch(s),-tilt,(reduced.matches?0:-.026*steer*progress)+shake*.13);
    camera.fov=(portrait?73:59)+me.v*.054+(reduced.matches?1:look*7);
    camera.updateProjectionMatrix();
    const w=sky.width,h=sky.height,f=h*.5/Math.tan(camera.fov*PI/360);
    const scale=h/1040,sy=h*.5-f*Math.tan(incline-pitch(s))-scale*752;
    ctx.drawImage(panorama,w*.5-scale*2048-f*tilt,sy,4096*scale,1024*scale);
    effects(dt);renderer.render(scene,camera);
    if(!q('.hud').hidden)hud();
  }
  let remainder=0;
  function loop(now){
    frame=requestAnimationFrame(loop);
    if(mode==='pause'||mode==='help'||mode==='finish'||document.hidden){lastTime=now;return}
    if(mode==='grid'&&now-lastTime<32)return;
    let dt=Math.max(0,Math.min((now-lastTime)/1000,.1));lastTime=now;clock+=dt;
    // Fixed simulation steps keep handling and AI consistent across refresh rates.
    remainder+=dt;
    while(remainder>=1/90){step(1/90);remainder-=1/90}
    draw(dt);
  }
  grid();draw(0);frame=requestAnimationFrame(loop);
  return ()=>{
    cancelAnimationFrame(frame);observer.disconnect();
    audio?.close();
    const owned=new Set();
    scene.traverse(object=>{
      if(!object.isMesh)return;
      owned.add(object.geometry);owned.add(object.material);
      if(object.material.map)owned.add(object.material.map);
    });
    for(const item of owned)item.dispose();
    renderer.dispose();renderer.forceContextLoss();
  };
});
