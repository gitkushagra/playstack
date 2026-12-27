function createIsland(container) {
  const T=window.THREE;
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-6,6,4,-4,.1,60);
  const canvas=renderer.domElement;
  container.replaceChildren(canvas);
  const group=(parent,x=0,y=0,z=0)=>{
    const g=new T.Group();
    g.position.set(x,y,z);
    parent.add(g);
    return g;
  };
  camera.position.set(0,6.6,18);
  camera.lookAt(0,0,0);
  const ambient=new T.HemisphereLight(0xfffdff,0xe0d7fc,1.98);
  scene.add(ambient);
  const key=new T.DirectionalLight(0xfff5df,2.32);
  key.position.set(-6,10,6);key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:1,far:28});
  key.shadow.normalBias=.014;key.shadow.bias=-.00023;
  scene.add(key);
  const rim=new T.DirectionalLight(0xbde8ff,.85);
  rim.position.set(3,6,-7);
  scene.add(rim);
  const root=group(scene,0,-.04,0), land=group(root);
  land.rotation.y=.47;
  let seed=832;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const any=arr=>arr[Math.floor(rand()*arr.length)];
  // Bake the boxes for each moving part into one mesh. Distant details share draw calls.
  const cube=new T.BoxGeometry();
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.88});
  const sides=[.77,.94,1.025,.58,.94,.82];
  function batch(parent,paint){
    const pos=[],norm=[],col=[],index=[];
    function box(x,y,z,w,h,d,tint,shade=sides){
      const attr=cube.attributes;
      const origin=pos.length/3;
      const base=new T.Color(tint);
      for(let i=0;i<24;i++){
        const k=shade[Math.floor(i/4)];
        pos.push(x+w*attr.position.getX(i),y+h*attr.position.getY(i),z+d*attr.position.getZ(i));
        norm.push(attr.normal.getX(i),attr.normal.getY(i),attr.normal.getZ(i));
        col.push(base.r*k,base.g*k,base.b*k);
      }
      for(const i of cube.index.array)index.push(origin+i);
    }
    paint(box);
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
    geo.setIndex(index);
    const mesh=new T.Mesh(geo,material);
    mesh.castShadow=mesh.receiveShadow=true;
    parent.add(mesh);
    return mesh;
  }
  const leaves=['#79d52f','#8adc32','#9be143','#8bdb32','#81d232'];
  const dirt=['#ac623e','#9d5338','#874435','#b96c44','#844630','#904b36'];
  const rock=['#765355','#674856','#574053','#745154','#764843'];
  const size=.84;
  function terrain(b){
    // Island defined by columns of grass, soil and increasingly dark bedrock.
    const profile=[
      '001232100','122443210','123554321','234555432',
      '123454432','012344320','001232100'
    ];
    function height(i,j){return Number(profile[j+3]?.[i+4]||0)}
    for(let j=-3;j<=3;j++)for(let i=-4;i<=4;i++){
      const h=height(i,j);
      if(!h)continue;
      const x=i*size,z=j*size;
      const exposed=height(i+1,j)===0||height(i,j+1)===0||height(i-1,j)===0||height(i,j-1)===0;
      b(x,-.145,z,size,.29,size,any(leaves),[.57,.8,1,.5,.78,.71]);
      if(exposed){
        for(let k=-1;k<=1;k++){
          const u=k*size/3;
          b(x+u,-.32,z,size/3,.1+rand()*.41,size-.015,any(['#5eb829','#70c329','#4db027']));
          b(x,-.32,z+u,size-.016,.1+rand()*.4,size/3,any(['#6ac421','#59b420','#7aca24']));
        }
      }
      for(let l=0;l<h;l++){
        const y=-.57-.59*l;
        const colors=l<2?dirt:rock;
        const last=l===h-1;
        const depth=last?.42+rand()*.34:.59;
        b(x,y+.295-depth/2,z,size-.026,depth,size-.026,any(colors));
        if(l>=height(i,j+1))for(let k=0;k<3;k++){
          b(x+rand()*.58-.29,y+.36*rand()-.2,z+.409,.12+rand()*.16,.09+rand()*.12,.012,any(colors));
        }
        if(l>=height(i+1,j))for(let k=0;k<3;k++){
          b(x+.409,y+.3*rand()-.16,z+rand()*.58-.29,.012,.11+rand()*.14,.14+rand()*.1,any(colors));
        }
      }
      for(let k=0;k<4;k++){
        b(x+rand()*.62-.31,.006,z+rand()*.62-.31,.09+rand()*.12,.014,.08+rand()*.08,any(['#b5ed43','#95e83b','#64c923','#8cdb24']));
      }
    }
    function tree(x,z,s){
      function block(xx,y,zz,w,h,d,c){b(x+xx*s,y*s,z+zz*s,w*s,h*s,d*s,c)}
      block(0,.73,0,.37,1.46,.38,'#925031');
      block(.19,.8,.03,.04,.44,.12,'#673833');
      block(0,1.6,0,1.38,1.21,1.21,'#359437');
      block(.05,2.09,-.06,1.12,.77,.99,'#55b829');
      block(-.38,1.91,.25,.83,.74,1,'#79cc1e');
      block(.46,1.51,.27,.76,.81,.85,'#5fb624');
      block(-.04,2.38,-.09,.76,.5,.7,'#87d727');
      block(-.22,1.37,.6,.71,.53,.59,'#4eac20');
      for(let i=0;i<25;i++){
        const ax=rand()*1.24-.62,az=rand()*1.18-.59;
        block(ax,1.56+rand()*.67,az,.29,.28,.26,any(['#54b428','#95dc31','#7acf25','#67b821']));
      }
    }
    tree(3.29,.02,.83);
    tree(-3.19,-1.47,.73);
    function tuft(x,z,s){
      for(let i=-1;i<=1;i++){
        const h=(i===0?.47:.17+rand()*.21)*s;
        b(x+i*.105*s,h*.47,z+rand()*.085,s*.095,h,s*.105,any(['#57af1d','#399827','#67ba13']));
      }
    }
    for(let i=0;i<62;i++){
      let x=rand()*6.9-3.45,z=rand()*5-2.5;
      if((Math.abs(x)<2.5&&Math.abs(z)<1.05)||!height(Math.round(x/size),Math.round(z/size)))continue;
      tuft(x,z,rand()*.69+.35);
    }
    function flower(x,z,h,t){
      b(x,h/2,z,.06,h,.07,'#287f31');
      b(x+.057,h*.32,z,.12,.08,.095,'#48ac23');
      b(x,h,z,.27,.105,.085,t);
      b(x,h,z,.1,.28,.088,t);
      b(x,h,z+.04,.107,.108,.061,'#ffb50a');
    }
    for(const [x,z,h,t] of [[-2.65,.93,.5,'#fffdfa'],[-2.34,1.17,.33,'#ffde3b'],[-1.31,2.39,.43,'#ff4643'],[-1.06,2.21,.27,'#fff9cd'],[2,2.15,.38,'#fff'],[2.46,1.93,.51,'#ff393c'],[2.68,1.73,.31,'#ffde13'],[3.32,-.52,.41,'#ff4952'],[.72,2.51,.29,'#ffdf1a'],[-3.46,.36,.26,'#ffd91c']])flower(x,z,h,t);
    for(const [x,z,s] of [[.16,2.32,.33],[.55,2.13,.21],[2.97,1.1,.43],[-1.93,1.82,.34],[-2.2,1.69,.24],[-3.05,.26,.36]]){
      b(x,s*.28,z,s,s*.59,s*.8,'#b8b2a3');
    }
    for(const [x,z,r] of [[-3.27,-.5,.36],[-2.63,1.56,.44],[2.66,1.29,.35],[2.76,-1.44,.51],[1.53,2.58,.24],[-.45,2.64,.26]]){
      b(x,r*.44,z,r,r,r,'#4baf20');
      b(x+r*.4,r*.3,z+.18,r*.74,r*.74,r*.68,'#72c82c');
    }
  }
  batch(land,terrain);
  // Soft contact shadows below the floating game pieces and tree canopies.
  function shadow(x,z,w,d,alpha){
    const pad=document.createElement('canvas');
    pad.width=pad.height=96;
    const ctx=pad.getContext('2d');
    const gradient=ctx.createRadialGradient(48,48,0,48,48,48);
    gradient.addColorStop(0,'#1b3316');gradient.addColorStop(.54,'#17221188');gradient.addColorStop(1,'#12241000');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,96,96);
    const mat=new T.MeshBasicMaterial({transparent:true,map:new T.CanvasTexture(pad),opacity:alpha,depthWrite:false});
    const mesh=new T.Mesh(new T.PlaneGeometry(w,d),mat);
    mesh.rotation.x=-Math.PI/2;mesh.position.set(x,.022,z);
    root.add(mesh);
  }
  shadow(0,.04,6.3,2.95,.34);
  shadow(2.89,-1.38,.99,.95,.45);
  shadow(-3.39,.12,.84,.8,.4);
  function sculpture(parent,sprite,s,depth,coin=false){
    const rows=sprites[sprite];
    const mesh=batch(parent,b=>{
      const shade=coin?[.58,.7,1.2,.48,1,.75]:[.38,.49,1.42,.32,1,.56];
      rows.forEach((line,i)=>[...line].forEach((pix,j)=>{
        if(pix==='.')return;
        const x=(j+.5-line.length*.5)*s, y=(rows.length*.5-i-.5)*s;
        const color=new T.Color(palette[pix]);
        const above=!rows[i-1]||rows[i-1][j]==='.';
        const below=!rows[i+1]||rows[i+1][j]==='.';
        const lit=color.clone().lerp(new T.Color('#fffeda'),.34);
        const dark=color.clone().multiplyScalar(.57);
        b(x,y,0,s,s,depth,color,shade);
        if(above)b(x,y+s*.42,depth/2,s,s*.16,.012,lit);
        if(below)b(x,y-s*.40,depth/2,s,s*.20,.012,dark);
        if(!line[j-1]||line[j-1]==='.')b(x-s*.43,y,depth/2+.001,s*.14,s,.013,lit);
      }));
    });
    return mesh;
  }
  const floats=[];
  for(let [x,y,z,scale] of [[-4.86,-.41,0,.64],[4.84,-.91,.65,.72],[-3.36,-2.38,.26,.38],[3.26,-2.51,0,.34],[-4.52,-1.92,.83,.18],[4.97,-1.86,.52,.22],[1.57,-3.37,-.12,.27]]){
    let obj=group(root,x,y,z);
    obj.rotation.y=.54;
    batch(obj,b=>{
      b(0,0,0,scale,scale,scale,scale>.44?'#ab5b36':'#785051');
      if(scale>.44){
        b(0,scale*.46,0,scale*1.03,scale*.31,scale*1.03,'#87db26');
        b(-.15*scale,scale*.34,0,scale*.3,scale*.35,scale*1.01,'#6fc626');
        for(let i=0;i<3;i++)b((i-1)*.1,scale*.68,0,.082,.15+rand()*.25,.08,'#57ae22');
      }
    });
    floats.push({obj,y});
  }
  const coins=[];
  for(let [x,y,z,s] of [[-4.53,2.27,0,.118],[4.34,3.02,0,.122],[.15,3.67,-1,.088]]){
    const obj=sculpture(root,'coin',s,s*2.05,true);
    obj.position.set(x,y,z);
    coins.push({obj,y});
  }
  let pieces=[],time=0,drag=null,angle=0,pitch=0,dx=0,dy=0;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  function show(game){
    for(const {obj} of pieces){root.remove(obj);obj.geometry.dispose()}
    pieces=game.art.map(([sprite,x,y,s,zRot=0,z=0,turn=0])=>{
      const obj=sculpture(root,sprite,s,Math.max(s*3.06,.18));
      obj.position.set(x,y,z);obj.rotation.set(-.1,turn,zRot);
      return {obj,y,turn,zRot};
    });
    coins[2].obj.position.x=game.id==='tic-tac-toe'?.15:-2.83;
    coins[2].y=game.id==='tic-tac-toe'?3.67:3.25;
    angle=dx=dy=pitch=0;
    render();
  }
  function sizeCanvas(){
    let width=container.clientWidth,height=container.clientHeight;
    if(!width||!height)return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    renderer.setSize(width,height,false);
    const aspect=width/height, halfH=Math.max(4.43,5.72/aspect);
    camera.top=halfH;camera.bottom=-halfH;
    camera.left=-halfH*aspect;camera.right=halfH*aspect;
    camera.updateProjectionMatrix();
    render();
  }
  new ResizeObserver(sizeCanvas).observe(container);
  container.addEventListener('pointerdown',e=>{
    drag=[e.clientX,e.clientY,angle,pitch];container.setPointerCapture(e.pointerId);
  });
  container.addEventListener('pointermove',e=>{
    if(drag){
      dx=drag[2]+(e.clientX-drag[0])*.012;
      dy=Math.max(-.28,Math.min(.36,drag[3]+(e.clientY-drag[1])*.005));
    }else if(!motion.matches){
      const r=container.getBoundingClientRect();
      dx=((e.clientX-r.left)/r.width-.5)*.35;
      dy=((e.clientY-r.top)/r.height-.5)*.16;
    }
    if(motion.matches){angle=dx;pitch=dy;render()}
  });
  function release(){
    drag=null;dx=dy=0;angle%=2*Math.PI;
    if(angle>Math.PI)angle-=2*Math.PI;
    if(angle<-Math.PI)angle+=2*Math.PI;
    if(motion.matches){angle=pitch=0;render()}
  }
  container.addEventListener('lostpointercapture',release);
  container.addEventListener('pointerleave',()=>{if(!drag)release()});
  function render(){
    const t=motion.matches?0:time;
    root.rotation.y=angle+.049*Math.sin(.67*t);
    root.rotation.x=pitch;
    root.position.y=-.10+Math.sin(1.45*t)*.077;
    pieces.forEach(({obj,y,turn,zRot},i)=>{
      obj.position.y=y+.074*Math.sin(t*1.84+i*2);
      obj.rotation.y=turn+.071*Math.sin(t*1.28+i);
      obj.rotation.z=zRot+.036*Math.sin(t*1.6+i*1.67);
    });
    floats.forEach(({obj,y},i)=>obj.position.y=y+.145*Math.sin(t*1.45+i*1.77));
    coins.forEach(({obj,y},i)=>{
      obj.position.y=y+.156*Math.sin(t*2+i*1.51);
      // Let each coin face the player between short, staggered flips.
      const phase=(t+i*1.76)%5.28;
      const f=Math.max(0,Math.min(1,(phase-4.13)/1.15));
      obj.rotation.y=.46*Math.cos(i*3)+.2*Math.sin(t*1.67+i*3)+2*Math.PI*f*f*(3-2*f);
      obj.rotation.z=-.12;
    });
    renderer.render(scene,camera);
  }
  let last=0;
  // Avoid rendering frames offscreen or under a game dialog.
  let visible=true;
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting}).observe(canvas);
  motion.addEventListener('change',()=>{release();render()});
  function animate(now){
    requestAnimationFrame(animate);
    if(now-last<(drag?14:31)||motion.matches||!visible||document.hidden||document.querySelector('dialog[open]'))return;
    time+=Math.min((now-last)/1000,.06);
    last=now;
    angle+=(dx-angle)*(drag?.29:.105);
    pitch+=(dy-pitch)*.11;
    render();
  }
  function theme(){
    const night=document.documentElement.classList.contains('night');
    ambient.color.set(night?0xb1beff:0xfffdff);
    key.color.set(night?0xf4d8fd:0xfff5df);
    rim.intensity=night?1.9:.85;
    render();
  }
  sizeCanvas();theme();requestAnimationFrame(animate);
  return {show,theme};
}
