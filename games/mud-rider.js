// Mud Rider — dirt-bike trials. Positions are in metres, angles in radians.
gameModules.set('mud-rider',(root,signal)=>{
  const {sin,cos,atan,abs,max,min,PI,hypot}=Math,TAU=PI*2;
  const clamp=(n,a,b)=>max(a,min(n,b));
  const approach=(n,to,k,dt)=>n+(to-n)*(1-Math.exp(-k*dt));
  const wrap=a=>Math.atan2(sin(a),cos(a));
  const trails=[
    {name:'Pine Valley',level:'Easy',gold:21,limit:1.12,sky:['#42bfef','#fff6cd'],haze:'#ffe3a6',hills:['#709f8c','#54847b'],grass:'#88b837',soil:'#a55c2e',mud:'#59301c',
      trees:['#347346','#18614b','#73a337','#e89727'],gates:[90,178,268],pools:[[14,22],[64,74],[114,122],[193,208],[245,252],[307,319]],
      profile:[[0,0],[25,0],[35,2.4,.45],[37,2.7],[51,-.7],[66,-.2],[79,2],[89,1],[104,1],[111,2.2],[119,.1],[136,3.6,.46],[138,4],[151,-.5],[161,0],[178,2],[191,.1],[210,.1],[222,3,.52],[224,3.6],[237,.5],[245,1.4],[256,.4],[268,1],[280,1],[291,4.2,.51],[293,4.7],[307,0],[325,0],[337,2.2],[348,.6],[360,.6]]},
    {name:'Copper Pass',level:'Medium',gold:29,limit:.95,sky:['#ff9f53','#fff19d'],haze:'#ffd697',hills:['#dc854c','#b44e37'],grass:'#dda239',soil:'#bd612c',mud:'#74331d',
      trees:['#b52e22','#db5b1c','#df9121','#636628'],gates:[100,210,309],pools:[[12,20],[59,69],[128,136],[167,175],[227,238],[265,276],[338,349],[382,392]],
      profile:[[0,0],[23,0],[34,4,.7],[36,4.7],[51,-1],[57,-1.5],[72,-1.5],[79,1],[85,0],[100,3],[109,3],[118,6,.51],[120,6.5],[132,.4],[140,1],[151,4,.68],[153,4.6],[166,-1.1],[178,-1.1],[189,3],[199,0],[210,1],[222,.5],[240,.5],[247,3,.65],[249,3.7],[263,-1],[277,-1],[291,5,.72],[293,5.7],[306,2],[316,2],[326,4.4],[338,-1],[352,-1],[364,3.5,.64],[366,4],[379,0],[395,0],[406,3],[413,2],[420,2]]},
    {name:'Blackwater',level:'Hard',gold:38,limit:.77,sky:['#6869cb','#ffbf8b'],haze:'#e9ada5',hills:['#8c6695','#574979'],grass:'#339580',soil:'#885039',mud:'#442833',
      trees:['#0f5455','#143655','#337665','#d97348'],gates:[110,230,353],pools:[[8,26],[53,69],[93,102],[123,137],[161,172],[195,215],[248,260],[287,301],[331,345],[367,390],[415,423],[441,458]],
      profile:[[0,0],[27,0],[35,3,.7],[37,3.65],[50,-1.6],[70,-1.6],[76,1.1],[82,-.5],[87,1.4],[94,-1.2],[102,-1.2],[110,0],[119,0],[127,-1],[139,-1],[149,3.6,.76],[151,4.4],[163,0],[175,0],[183,3.5,.78],[185,4.2],[197,-.5],[216,-.5],[230,2],[240,2],[247,4.8],[259,0],[271,1],[276,3,.69],[278,3.6],[289,-1.2],[302,-1.2],[312,2],[319,-.6],[325,2.2],[333,-1],[345,-1],[353,1.5],[361,1.5],[369,-1.2],[392,-1.2],[400,2.6,.83],[402,3.4],[414,-1.3],[425,-1.3],[433,2.4,.76],[435,3.1],[445,-.8],[459,-.8],[470,2],[480,2]]}
  ];
  // Cubic segments share position and slope. The mesh, tyres and shadows all
  // sample this same profile, including the take-off lips and landing zones.
  function course(trail){
    const path=trail.profile,len=path.at(-1)[0];
    function height(x){
      if(x<=0)return 0;
      if(x>=len)return path.at(-1)[1];
      let lo=0,hi=path.length-1;
      while(hi-lo>1){
        const mid=(lo+hi)>>1;
        if(path[mid][0]>x)hi=mid;else lo=mid;
      }
      const [a,y,m=0]=path[lo],[b,z,n=0]=path[hi],u=(x-a)/(b-a);
      return y+(z-y)*u*u*(3-2*u)+(b-a)*u*(1-u)*((1-u)*m-u*n);
    }
    const slope=x=>(height(x+.04)-height(x-.04))/.08;
    const wet=x=>trail.pools.some(([a,b])=>x>a&&x<b);
    return {height,slope,wet,len};
  }

  const half=.79,radius=.38;
  function ride(trail,onEvent){
    const {height,slope,wet,len}=course(trail);
    const b={time:0,gate:0,crashes:0,flips:0,airBest:0,done:false};
    function spawn(){
      const x=trail.gates[b.gate-1]||0;
      Object.assign(b,{x,y:height(x)+radius,vx:0,vy:0,a:atan(slope(x)),omega:0,
        contact:[0,0],spin:0,air:0,airStart:0,wet:false,grounded:true,fall:0,power:0});
    }
    spawn();
    function reset(){
      b.time+=2;b.crashes++;spawn();onEvent('reset');
    }
    function step(dt,input){
      if(b.done)return;
      if(b.fall>0){b.fall-=dt;if(b.fall<=0)reset();return}
      b.time+=dt;
      const gas=input.gas&&!input.brake,lean=Number(input.back)-Number(input.front);
      b.power=approach(b.power,gas?1:0,9,dt);
      const angle=wrap(b.a),c=cos(angle),s=sin(angle);
      let fx=0,fy=-15,torque=0,touch=0;
      // Two independent spring-damper contacts react along the surface normal.
      for(let i=0;i<2;i++){
        const lever=i?half:-half,dx=lever*c,dy=lever*s,x=b.x+dx;
        const m=slope(x),normal=1/hypot(1,m);
        const compression=radius-(b.y+dy-height(x))*normal;
        b.contact[i]=clamp(compression,0,.14);
        if(compression<=0)continue;
        touch++;
        const vn=((b.vy+b.omega*dx)-m*(b.vx-b.omega*dy))*normal;
        const force=clamp(compression*320-vn*13,0,160)*normal;
        fx-=force*m;fy+=force;torque+=force*(dx+m*dy);
      }
      const grade=atan(slope(b.x)),error=wrap(angle-grade);
      const inMud=touch>0&&wet(b.x-half);
      if(inMud&&!b.wet&&b.vx>2)onEvent('splash');
      b.wet=inMud;
      if(touch){
        if(abs(error)>1.34||(b.air>.12&&abs(error)>trail.limit)){
          b.fall=1.05;b.power=0;onEvent('crash');return;
        }
        if(b.air>.18){
          const turns=Math.round(abs(b.a-b.airStart)/TAU);
          b.airBest=max(b.airBest,b.air);b.flips+=turns;
          onEvent('land',b.air,turns);
        }
        b.a=angle;b.air=0;
        const maxSpeed=inMud?9.4:18.8;
        const drive=gas?(inMud?11:14):0;
        const drag=input.brake?24:gas?1.4:4;
        const resistance=drag+max(0,b.vx-maxSpeed)*4+(inMud?b.vx*.37:0);
        const thrust=drive-min(resistance,b.vx/dt+drive);
        fx+=thrust*cos(grade);fy+=thrust*sin(grade);
        // Weight transfer lifts the front wheel on demand. Coasting pulls it down.
        torque+=lean*12+thrust*.21-11*error-b.omega*3.8;
      }else{
        if(!b.air)b.airStart=b.a;
        b.air+=dt;
        torque=(gas?2.85:0)+lean*12.5-b.omega*(lean?1.55:2.45);
        if(!lean)torque-=wrap(angle-atan(slope(b.x+min(b.vx*.18,3))))*3.3;
      }
      b.grounded=!!touch;
      b.omega=clamp(b.omega+torque*dt/.72,-8.4,8.4);b.a+=b.omega*dt;
      b.vx=clamp(b.vx+fx*dt,0,22);b.vy=clamp(b.vy+fy*dt,-26,19);
      if(touch&&!gas&&b.vx<.3)b.vx=0;
      b.x+=b.vx*dt;b.y+=b.vy*dt;
      b.spin-=(b.vx+(inMud?b.power*5:0))*dt/radius;
      if(b.x>=trail.gates[b.gate]){b.gate++;onEvent('flag',b.gate)}
      if(b.x>=len){b.done=true;onEvent('finish')}
    }
    return {bike:b,step,reset};
  }
  // Interface
  const T=window.THREE;
  const icon=path=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" d="'+path+'"/></svg>';
  const icons={
    sound:'M2 9h4l6-5v16l-6-5H2zM14 7q6 5 0 10v-3q2-2 0-4zM17 3q11 9 0 18v-3q7-6 0-12z',
    mute:'M2 9h4l6-5v16l-6-5H2z M15 8l3 3 3-3 1 1-3 3 3 3-1 1-3-3-3 3-1-1 3-3-3-3z',
    pause:'M5 4h5v16H5zm9 0h5v16h-5z',play:'M6 3v18l14-9z',
    back:'M10 5V1L1 8l9 7v-5c5 0 9 3 10 10h3C22 9 19 6 10 5z',
    front:'M14 5V1l9 7-9 7v-5C9 10 5 13 4 20H1C2 9 5 6 14 5z',
    brake:'M3 3h18v5H3zm0 7h18v4H3zm0 6h18v5H3z',gas:'M3 20l9-7 9 7v-5l-9-7-9 7zm0-9 9-7 9 7V7l-9-7-9 7z',
    flag:'M3 2h2v20H3zM6 3h5v4H6zm5 4h5v4h-5zm5-4h5v4h-5zM6 11h5v4H6zm10 0h5v4h-5z',
    retry:'M4 5V1L0 9h9L6 7a7 7 0 1 1-1 8l-3 1A10 10 0 1 0 4 5z'
  };
  const control=(key,name,short)=>'<button aria-label="'+name+'" data-key="'+key+'">'+icon(icons[key])+'<span>'+short+'</span></button>';
  root.innerHTML=`
    <div class="mud">
      <canvas aria-label="Mud Rider 3D dirt-bike trail"></canvas>
      <div class="mr-vignette"></div>
      <div class="mr-tools">
        <button aria-label="How to ride" class="mr-help">?</button>
        <button class="mr-audio"></button>
        <button aria-label="Pause ride" class="mr-pause" hidden>${icon(icons.pause)}</button>
      </div>
      <div class="mr-home">
        <div class="mr-logo">
          <div class="mr-stamp">${icon(icons.flag)} Dirt bike trials</div>
          <h3>Mud<br><span>Rider</span></h3>
        </div>
        <div class="mr-select">
          <div class="mr-trails" role="group" aria-label="Select trail">
            ${trails.map((t,i)=>'<button data-trail="'+i+'"><span>0'+(i+1)+' / '+t.level+'</span><strong>'+t.name+'</strong></button>').join('')}
          </div>
          <div class="mr-start"><div class="mr-record"></div><button class="mr-go mr-primary">${icon(icons.play)} Start ride</button></div>
        </div>
      </div>
      <div class="mr-hud" hidden>
        <div class="mr-timing"><strong>0:00.00</strong><span></span></div>
        <div class="mr-distance"><div><span></span><span></span></div><div class="mr-line"><b></b><i></i><i></i><i></i></div></div>
        <div class="mr-message" role="status"></div>
        <div class="mr-speed"><strong>0</strong> km/h</div>
        <div class="mr-input">
          <div>${control('back','Lean back','Back')}${control('front','Lean forward','Fwd')}</div>
          <div>${control('brake','Brake','Brake')}${control('gas','Throttle','Gas')}</div>
        </div>
      </div>
      <div class="mr-panel" hidden><div>
        <div class="mr-stamp"></div><h3></h3><div class="mr-copy"></div>
        <div class="mr-actions">
          <button class="mr-primary mr-resume"></button><button class="mr-again">Restart</button><button class="mr-exit">Trails</button>
        </div>
      </div></div>
    </div>`;
  const q=s=>root.querySelector(s),all=s=>[...root.querySelectorAll(s)],shell=q('.mud');
  const canvas=q('canvas'),panel=q('.mr-panel'),hud=q('.mr-hud'),message=q('.mr-message');
  const buttons=all('[data-key]'),tabs=all('[data-trail]'),dots=all('.mr-line i');
  const get=k=>{try{return localStorage.getItem('mud-rider-'+k)}catch{}};
  const save=(k,v)=>{try{localStorage.setItem('mud-rider-'+k,v)}catch{}};
  const fmt=t=>{
    const cs=Math.round(100*t);
    return Math.floor(cs/6000)+':'+(cs%6000/100).toFixed(2).padStart(5,'0');
  };
  let index=clamp(Math.floor(Number(get('trail'))||0),0,2),trail,track,sim,b;
  let state='menu',now=0,notice=0,rideTime=0,camX=0,camY=0,zoom=0;
  let renderer;
  try{renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})}
  catch{
    shell.innerHTML='<div class="mr-panel"><div><h3>WebGL 2 needed</h3>Enable hardware acceleration or try another browser to ride.</div></div>';return;
  }
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(43,1,.045,245);
  const vec=(...v)=>new T.Vector3(...v);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function group(parent,x=0,y=0,z=0){
    const obj=new T.Group();parent.add(obj);obj.position.set(x,y,z);return obj;
  }
  function mesh(parent,geo,mat,x=0,y=0,z=0){
    const obj=new T.Mesh(geo,mat);obj.position.set(x,y,z);parent.add(obj);return obj;
  }
  function texture(w,h,draw){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    draw(c.getContext('2d'),w,h);
    const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
  }
  const basic=opts=>new T.MeshBasicMaterial({side:T.DoubleSide,...opts});
  const sun=new T.DirectionalLight(0xffeccb,2.25);sun.position.set(5,9,6);
  const rim=new T.DirectionalLight(0xffe4a9,1.8);rim.position.set(-4,3,-5);
  scene.add(sun,rim,new T.HemisphereLight(0xfff9fa,0xaf958d,1.62));
  const world=group(scene),sky=group(scene);
  // Batch each section into one coloured mesh. The bike has separate groups
  // for the suspension, wheels and rider so they can move independently.
  const lit=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:17,specular:0x181819});
  const flat=basic({vertexColors:true});
  const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,12,8);
  const colors=new Map(),forms=[cube,sphere];
  const cylinders=new Map();
  function cylinder(n){
    if(!cylinders.has(n)){
      const g=new T.CylinderGeometry(1,1,1,n);cylinders.set(n,g);forms.push(g);
    }
    return cylinders.get(n);
  }
  function model(parent,build,material=lit){
    const positions=[],colorsOut=[],normals=[],ob=new T.Group(),v=vec();
    function color(hex){
      if(!colors.has(hex))colors.set(hex,new T.Color(hex));
      return colors.get(hex);
    }
    function primitive(g,hex){
      ob.updateMatrix();
      const p=g.attributes.position,n=g.attributes.normal,c=color(hex),first=positions.length/3;
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i).applyMatrix4(ob.matrix);
        positions.push(v.x,v.y,v.z);
        v.fromBufferAttribute(n,i).divide(ob.scale).normalize().applyQuaternion(ob.quaternion);
        normals.push(v.x,v.y,v.z);colorsOut.push(c.r,c.g,c.b);
      }
      for(const i of g.index.array)indices.push(first+i);
    }
    const indices=[];
    function solid(g,col,x,y,z,w,h,d,rz=0,ry=0,rx=0){
      ob.position.set(x,y,z);ob.scale.set(w,h,d);ob.rotation.set(rx,ry,rz);primitive(g,col);
    }
    const box=(...a)=>solid(cube,...a),ball=(...a)=>solid(sphere,...a);
    function rod(col,a,b,r,sides=9){
      const dir=vec(...b).sub(vec(...a));
      ob.position.set(...a).lerp(vec(...b),.5);ob.scale.set(r,dir.length(),r);
      ob.quaternion.setFromUnitVectors(vec(0,1,0),dir.normalize());primitive(cylinder(sides),col);
    }
    function tri(col,a,b,d){
      const c=color(col),j=positions.length/3;
      const normal=vec(...b).sub(vec(...a)).cross(vec(...d).sub(vec(...a))).normalize();
      for(const p of [a,b,d]){
        positions.push(...p);normals.push(normal.x,normal.y,normal.z);colorsOut.push(c.r,c.g,c.b);
      }
      indices.push(j,j+1,j+2);
    }
    function quad(col,a,b,c,d){tri(col,a,b,c);tri(col,a,c,d)}
    function plate(col,shape,w,z=0){
      const side=(p,k)=>[...p,z+k*w/2];
      for(let i=0;i<shape.length;i++){
        const a=shape[i],b=shape[(i+1)%shape.length];
        quad(col,side(a,1),side(a,-1),side(b,-1),side(b,1));
        if(i>0&&i<shape.length-1)for(const k of [-1,1])tri(col,side(shape[0],k),side(a,k),side(b,k));
      }
    }
    build({box,ball,rod,tri,quad,plate});
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colorsOut,3));
    geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    geometry.setIndex(indices);return mesh(parent,geometry,material);
  }
  const lime='#bbf316',green='#66981e',ink='#17222c',matte='#303741',rubber='#191b20';
  const silver='#a8b9c0',silver2='#596978',ivory='#fffbec',orange='#ff6c18';
  const rig=group(scene),frame=group(rig),rider=group(frame);
  const numberMap=texture(160,120,ctx=>{
    ctx.fillStyle=ivory;ctx.fillRect(0,0,160,120);ctx.fillStyle=ink;
    ctx.font='italic 1000 111px Impact, Arial, sans-serif';ctx.textAlign='center';ctx.fillText('27',80,103,145);
  });
  const numberPlate=basic({map:numberMap});
  const wheels=[-half,half].map((x,i)=>{
    const hub=group(rig,x),wheel=group(hub),w=i?.096:.121;
    model(wheel,({rod,box,quad})=>{
      const ring=(r,z,a)=>[r*cos(a),r*sin(a),z];
      const profile=[[.262,-.055],[.29,-w],[.342,-w*.82],[.36,-w*.44],[.36,w*.44],[.342,w*.82],[.29,w],[.262,.055],[.262,-.055]];
      for(let j=0;j<36;j++){
        const a=TAU*j/36,b=TAU*(j+1)/36;
        for(let t=1;t<profile.length;t++){
          const p=profile[t-1],q=profile[t];
          quad(t===8?silver2:rubber,ring(...p,a),ring(...p,b),ring(...q,b),ring(...q,a));
        }
        for(const k of [-1,1]){
          const offset=a+(k<0?.055:0);
          box('#23232b',.36*cos(offset),.36*sin(offset),k*w*.43,.038,.044,w*.92,offset,0,k*.21);
          quad(lime,ring(.244,k*.067,a),ring(.261,k*.072,a),ring(.261,k*.072,b),ring(.244,k*.067,b));
          if(j%4===0)rod(silver,ring(.037,k*.049,a-.3),ring(.26,k*.036,a),.006,5);
        }
      }
      rod(ink,[0,0,-.105],[0,0,.105],.061,16);
      rod(silver2,[0,0,.055],[0,0,.084],.123,24);
      rod(silver,[0,0,.087],[0,0,.114],.036,12);
      for(let i=0;i<10;i++){
        const a=TAU*i/10;rod(ink,ring(.097,.083,a),ring(.097,.085,a),.012,6);
      }
    });
    model(hub,({rod,box})=>{
      for(const side of [-1,1]){
        const z=side*.112;
        if(i){
          rod(silver,[0,0,z],[-.254,.59,z],.028);
          rod('#ffad25',[-.124,.27,z],[-.32,.755,z],.043);
          box(ivory,-.069,.14,z,.083,.35,.096,.38);
          box(lime,-.077,.175,z,.087,.12,.1,.38);
        }else{
          rod(silver2,[0,0,z],[.71,.095,z],.045);
          rod(ink,[0,0,z],[.69,.03,z],.017);
        }
      }
    });
    return {hub,wheel};
  });
  model(frame,({box,ball,rod,plate})=>{
    // Off-road chassis, long mudguards, rear shock, engine and exhaust.
    plate(lime,[[-1.03,.69],[-.41,.6],[.05,.6],[.21,.43],[-.47,.45]],.23);
    plate(ink,[[-.85,.66],[-.46,.587],[.032,.564],[.29,.667],[-.12,.68],[-.75,.738]],.249);
    plate(lime,[[.02,.573],[.32,.73],[.49,.66],[.285,.362],[-.018,.45]],.32);
    plate(matte,[[-.14,.515],[.32,.49],[.16,.09],[-.192,.085]],.231);
    plate(lime,[[.44,.55],[.771,.604],[1.176,.599],[1.165,.523],[.876,.54],[.47,.487]],.197);
    plate(ink,[[-.207,.06],[.16,.06],[.31,.214],[.24,.017],[-.13,.018]],.23);
    plate(ivory,[[.485,.573],[.528,.823],[.658,.82],[.692,.586]],.283);
    ball(matte,.02,.176,0,.168,.14,.157);
    for(let i=0;i<6;i++)box(silver2,.115,.301+i*.029,0,.192,.015,.257,-.18);
    rod('#9a492b',[.19,.373,0],[.276,.206,.105],.039);
    rod(matte,[.276,.206,.105],[-.47,.361,.108],.035);
    rod(silver2,[-.32,.316,.115],[-.832,.573,.116],.063);
    rod(ink,[-.75,.54,.116],[-.858,.594,.116],.049);
    rod('#f67828',[-.367,.055,0],[-.174,.456,0],.045);
    for(let i=0;i<9;i++)rod(ink,[-.361+i*.019,.069+i*.04,0],[-.35+i*.019,.085+i*.04,0],.054);
    for(const k of [-1,1]){
      const z=.145*k;
      rod(ink,[.37,.532,z],[.158,.084,z],.031);
      rod(silver,[-.459,.506,z],[.075,.096,z],.022);
      rod(silver2,[0,.091,z],[.386,.637,z],.029);
      rod(matte,[.013,.208,z],[.013,.208,z+k*.041],.084);
      rod(silver2,[-.098,.154,z],[-.098,.154,z+k*.154],.022);
      rod(ink,[.469,.744,0],[.433,.895,k*.385],.017);
      rod(rubber,[.433,.895,k*.264],[.433,.895,k*.422],.024);
      box(lime,.501,.904,k*.34,.045,.087,.203,.17);
      plate(ivory,[[-.755,.615],[-.313,.568],[-.254,.435],[-.526,.421]],.038,z);
      plate(ink,[[.027,.537],[.352,.691],[.273,.54],[.108,.465]],.033,k*.158);
      box(green,.245,.457,k*.165,.16,.043,.018,.51);
    }
    box(lime,.447,.853,0,.075,.089,.33);
  });
  const frontNumber=mesh(frame,new T.PlaneGeometry(.253,.216),numberPlate,.69,.7,0);
  frontNumber.rotation.y=PI/2;frontNumber.rotation.z=.13;
  const sideNumber=mesh(frame,new T.PlaneGeometry(.187,.134),numberPlate,-.49,.502,.17);
  sideNumber.rotation.z=-.09;
  // The torso pivots above the seat. Elbows and knees follow the rider's lean.
  model(frame,({rod,ball,box})=>{
    for(const k of [-1,1]){
      rod(ink,[-.226,.732,.127*k],[.092,.489,.196*k],.107);
      rod('#424a53',[-.201,.755,.17*k],[.085,.54,.224*k],.079);
      ball(ink,.077,.495,.197*k,.113,.11,.093);
      rod(ivory,[.068,.46,.213*k],[-.131,.235,.226*k],.076);
      box(ink,-.044,.22,.23*k,.286,.113,.144,-.12);
      box(lime,.038,.436,.23*k,.152,.078,.153,-.64);
      box(matte,-.063,.325,.226*k,.175,.032,.16,-.64);
    }
  });
  rider.position.set(-.219,.717,0);
  const head=group(rider,.202,.633,0);
  model(rider,({ball,rod,box})=>{
    ball(ink,0,0,0,.194,.143,.19);
    rod(ink,[0,.03,0],[.142,.422,0],.15,12);
    ball(lime,.144,.372,0,.167,.225,.23,-.346);
    ball(matte,.004,.342,0,.101,.214,.178,.31);
    box(ivory,.007,.247,0,.29,.088,.383,.29);
    box(lime,.001,.152,0,.298,.04,.326,.28);
    rod(ink,[.167,.457,0],[.209,.642,0],.107);
    for(const k of [-1,1]){
      ball(ivory,.151,.437,.207*k,.126,.116,.104);
      rod(ink,[.156,.435,.228*k],[.334,.218,.32*k],.084);
      ball(lime,.33,.23,.324*k,.097,.088,.095);
      rod(lime,[.326,.218,.32*k],[.559,.188,.351*k],.068);
      rod(ink,[.452,.195,.343*k],[.483,.194,.349*k],.078);
    }
  });
  const gloves=[];
  for(const k of [-1,1]){
    const arm=group(frame);
    model(arm,({rod})=>rod(ink,[0,0,0],[0,1,0],.053));
    gloves.push(arm);
    model(frame,({ball})=>ball(ink,.434,.897,k*.34,.069,.066,.065));
  }
  model(head,({box,ball,plate})=>{
    ball(ink,0,0,0,.209,.219,.208);
    ball(lime,-.019,.037,0,.209,.207,.211);
    ball('#101920',.087,.015,0,.17,.124,.219);
    ball('#ff8a12',.152,.03,0,.119,.076,.211);
    ball('#ffda49',.217,.049,0,.056,.027,.184);
    plate(lime,[[-.02,.178],[.136,.213],[.368,.144],[.324,.125],[.112,.139]],.359);
    plate(lime,[[.051,-.077],[.266,-.044],[.304,-.135],[.173,-.199],[.031,-.144]],.314);
    for(const k of [-1,1]){
      box(ivory,-.086,.009,.193*k,.199,.044,.033,.088);
      box(ink,.22,-.113,.158*k,.12,.04,.009,.17);
      box(ivory,.032,.159,.161*k,.093,.047,.069,-.25);
    }
  });
  const shadow=mesh(scene,new T.PlaneGeometry(2.85,1.23),basic({transparent:true,depthWrite:false,
    map:texture(128,64,(ctx,w,h)=>{
      ctx.scale(w/2,h/2);const g=ctx.createRadialGradient(1,1,0,1,1,1);
      g.addColorStop(0,'#201521e8');g.addColorStop(.61,'#25122c8c');g.addColorStop(1,'#29181900');
      ctx.fillStyle=g;ctx.fillRect(0,0,2,2);
    })}));
  let seed;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pick=a=>a[Math.floor(rand()*a.length)];
  let sections=[],flags=[];
  function dispose(parent,keepShared=false){
    const objects=new Set();
    parent.traverse(o=>{
      if(o.geometry)objects.add(o.geometry);
      if(o.material&&(!keepShared||(o.material!==lit&&o.material!==flat))){
        objects.add(o.material);if(o.material.map)objects.add(o.material.map);
      }
    });
    for(const o of objects)o.dispose();
    parent.clear();
  }
  function landscape(){
    dispose(sky,true);dispose(world,true);sections=[];flags=[];seed=1801+index*923;
    const {height,wet,len}=track;
    scene.fog=new T.Fog(trail.haze,13,72);scene.background=new T.Color(trail.sky[1]);
    const gradient=texture(8,512,ctx=>{
      const g=ctx.createLinearGradient(0,0,0,512);
      g.addColorStop(0,trail.sky[0]);g.addColorStop(.15,trail.sky[0]);
      g.addColorStop(.58,trail.sky[1]);ctx.fillStyle=g;ctx.fillRect(0,0,8,512);
    });
    mesh(sky,new T.CylinderGeometry(170,170,225,64,1,true),basic({map:gradient,fog:false}));
    const backdrop=basic({vertexColors:true,fog:false});
    model(sky,({tri,quad,ball})=>{
      ball('#fff7c0',28,24,-134,10,10,10);
      for(let k=0;k<30;k++){
        const x=rand()*260-185,y=rand()*45+16;
        for(let i=0;i<4;i++)ball(index===2?'#facaba':'#fff8df',x+i*4,y+rand()*1.5,-118,6+rand()*7,1+rand()*2,4);
      }
      for(let row=0;row<2;row++){
        const z=-88+23*row;
        for(let i=-14;i<10;i++){
          const x=i*14+rand()*4,h=5+rand()*18+(1-row)*10;
          const cap=index===1?5:1;
          const v=[x-cap,h,z],w=[x+cap,h+.4,z],foot=[x-5,-31,z-11];
          quad(trail.hills[row],v,[x-27,-31,z],foot,w);
          tri(index===0?['#81b0a5','#689e8d'][row]:index===1?['#f09a55','#da7847'][row]:['#be8596','#8a5a80'][row],w,foot,[x+24,-31,z]);
          if(index===1)quad('#ffbe72',v,w,[x+cap+1,h-1,z-1],[x-cap-1,h-1,z-1]);
        }
      }
    },backdrop);

    const banner=new Map();
    function label(parent,x,y,z,text,bg){
      if(!banner.has(text))banner.set(text,basic({map:texture(512,138,ctx=>{
        ctx.fillStyle=bg;ctx.fillRect(0,0,512,138);ctx.fillStyle=ivory;
        ctx.textAlign='center';ctx.font='italic 900 92px Impact, Arial, sans-serif';ctx.fillText(text,256,107,447);
      })}));
      mesh(parent,new T.PlaneGeometry(2.5,.675),banner.get(text),x,y,z);
    }
    const groundColors=[
      ['#956136','#aa693c','#a86136','#985c34','#a3623a'],
      ['#cc703d','#b95c32','#ca6636','#c86331','#c26338'],
      ['#834d38','#885039','#7e4937','#84513f','#7c4938']
    ][index];
    for(let start=-24;start<len+36;start+=24){
      const section=group(world);sections.push({start,section});
      // Hand-painted bands along the trail, including paired wheel ruts.
      model(section,({quad,tri,box})=>{
        const strip=(x0,x1,z0,z1,l,r,col)=>{
          quad(col,[x0,height(x0)+l,z0],[x1,height(x1)+l,z0],[x1,height(x1)+r,z1],[x0,height(x0)+r,z1]);
        };
        for(let j=0;j<48;j++){
          const x=start+j*.5,n=x+.5,puddle=wet(x+.25),h=height(x);
          strip(x,n,-2.03,2.03,-.004,-.004,puddle?trail.mud:pick(groundColors));
          for(const k of [-1,1]){
            strip(x,n,k*2.01,k*2.56,.002,-.21,pick([trail.soil,'#74462c','#6a3926']));
            strip(x,n,k*2.55,k*4.7,-.21,-.62,trail.grass);
            strip(x,n,k*4.68,k*7,-.62,-1.7,trail.grass);
            strip(x,n,k*7,k*7,-1.7,-25,'#643d2d');
            const rut=k*.49+sin(x*1.68)*.028;
            strip(x,n,rut-.1,rut+.1,.009,.009,puddle?'#3c241e':'#713b23');
            strip(x,n,rut+.11,rut+.143,.01,.01,puddle?'#855035':'#c78650');
            if(j%2===0){
              const z=k*(1.58+rand()*.44);
              tri(trail.grass,[x,h+.014,z],[n,height(n)+.014,z],[x,h+.014,z+.5*k]);
            }
            for(let p=0;p<5;p++){
              const u=x+rand()*.44,v=k*(.07+rand()*1.89),l=.036+rand()*.2;
              const a=height(u)+.013,d=height(u+l)+.013;
              quad(puddle?pick(['#42241d','#93603c','#7c432c']):pick(['#69351f','#683622','#c7864d','#8f4827']),
                [u,a,v],[u+l,d,v+.017],[u+l*.85,d,v+.047],[u,a,v+.02]);
            }
          }
          if(puddle){
            const z=rand()*2.6-1.3;
            strip(x,n,z,z+.024,.032,.032,index===2?'#e09486':'#e5b570');
          }
          if(j%3===0){
            const z=(rand()<.5?1:-1)*(2.3+rand()*.81);
            for(let i=0;i<8;i++){
              const x0=x+rand()*.4,z0=z+rand()*.38,y0=height(x0)-.32;
              tri(pick([trail.grass,index===2?'#78ab7d':'#b5d747','#63832b']),[x0,y0,z0],[x0+.12,y0,z0],[x0+rand()*.35,y0+.3+rand()*.35,z0+.04]);
            }
          }
        }
        // Long layered banks support the trail and close the foreground.
        for(let j=0;j<12;j++){
          const x=start+j*2,d=x+2;
          const base=t=>height(t)-1.6;
          quad(trail.grass,[x,base(x),-6.92],[d,base(d),-6.92],[d,-3,-19],[x,-3,-19]);
          quad(trail.hills[1],[x,-3,-19],[d,-3,-19],[d,-8,-48],[x,-8,-48]);
        }
        function tree(x,y,z,h,col){
          const r=h*.185;
          box('#624234',x,y+h*.3,z,.084*h,.68*h,.064*h);
          const shades=[col,index===1?'#863f2b':index===2?'#14344e':'#214e42',col,index===1?'#eb7829':index===2?'#285073':'#337653'];
          for(let ring=0;ring<3;ring++){
            const w=r*(1.32-ring*.26),v=y+(.13+ring*.202)*h,peak=[x,v+h*.481,z];
            const side=i=>[x+cos(i*TAU/6)*w,v+sin(i*4)*w*.07,z+sin(i*TAU/6)*w];
            for(let i=0;i<6;i++)tri(shades[i%4],peak,side(i),side(i+1));
          }
        }
        function stone(x,y,z,r){
          const cap=[x-.14*r,y+r*.82,z],base=i=>[x+cos(i*TAU/6)*r,y-r*.31,z+sin(i*TAU/6)*r*.73];
          const ring=i=>[x+cos(i*TAU/6)*r*.8,y+r*(.44+.21*sin(i*3)),z+sin(i*TAU/6)*r*.57];
          for(let i=0;i<6;i++){
            quad(i%2?'#725652':'#917061',base(i),base(i+1),ring(i+1),ring(i));
            tri(i%2?'#c89572':'#b59576',ring(i),ring(i+1),cap);
          }
        }
        for(let i=0;i<12;i++){
          const x=start+rand()*24,z=-11-rand()*23;
          tree(x,-6,z,6+rand()*15,pick(trail.trees));
        }
        for(let j=0;j<24;j++){
          const x=start+j+rand(),h=height(x);
          if(j%3===0)tree(x,h-1.74,-5.5-rand()*1.6,3.8+rand()*6.7,pick(trail.trees));
          if(j%2===0)stone(x,h-.34,-3.2-rand()*.76,.32+rand()*.85);
          stone(x,h-.14,1.93+rand()*.43,.09+rand()*.27);
          if(j%8===0&&x>3){
            const a=start+j;
            for(let i=0;i<3;i++){
              const u=a+i*1.68;box('#6c3c26',u,height(u)+.22,-2.5,.13,1.22,.13);
              box('#fff5b1',u,height(u)+.81,-2.5,.16,.13,.16);
              if(i<2)for(const y of [.23,.54]){
                const l=height(u),r=height(u+1.68);
                box(y>.3?'#dc9353':'#b9793f',u+.84,(l+r)/2+y,-2.382,hypot(1.71,r-l),.145,.074,atan((r-l)/1.68));
              }
            }
          }
        }
      },flat);
      const gates=[...trail.gates,len];
      for(const [i,x] of gates.entries()){
        if(x<start||x>=start+24)continue;
        const pole=group(section,x,height(x),-1.75);
        model(pole,({box})=>{
          box(ink,0,1.62,0,.085,3.24,.088);
          for(let j=0;j<6;j++)box(ivory,0,.19+j*.37,0,.092,.17,.092);
          if(x===len){
            for(let j=0;j<6;j++)for(let k=0;k<4;k++)box((j+k)%2?ink:ivory,.128+j*.23,3.13-k*.23,0,.23,.23,.048);
          }
        });
        if(x<len){
          const obj=mesh(pole,new T.PlaneGeometry(1.35,.76),basic({color:orange}),.69,2.81,0);
          flags.push(obj);
        }
        label(pole,0,1.83,.09,x===len?'FINISH':'CP 0'+(i+1),'#23222a');
      }
      for(const [x,y,slope] of trail.profile)if(slope&&x>=start&&x<start+24){
        model(section,({box})=>box(ink,x-1,y-.02,-2,.095,1.93,.096));
        label(section,x-1,y+1,-2,'JUMP','#db5218');
      }
    }
    // The wet part of each rut reflects the sky over a darker bed of soil.
    const glaze=new T.MeshPhongMaterial({color:'#bd8350',specular:0xffdcab,shininess:8,side:T.DoubleSide,transparent:true,opacity:.36});
    model(world,({quad})=>{
      for(const [a,d] of trail.pools)for(let x=a;x<d;x+=.5){
        const v=(u,k)=>[u,height(u)+.024,k*(1.74+sin(u*2.6)*.15)];
        quad(ivory,v(x,1),v(x,-1),v(x+.5,-1),v(x+.5,1));
      }
    },glaze);
  }
  // Re-use a small pool of clods, with gravity and one bounce.
  const clods=new T.InstancedMesh(cube,basic({color:'#fff'}),96);
  clods.frustumCulled=false;scene.add(clods);
  const chunks=Array.from({length:96},()=>({active:false})),dummy=new T.Group();
  let cursor=0,sprayDelay=0;
  function spray(n,wet=true){
    for(let j=0;j<n;j++){
      const k=cursor++%chunks.length,p=chunks[k],x=b.x-half*cos(b.a);
      Object.assign(p,{active:true,x,y:track.height(x)+.09,z:(rand()-.5)*.2,
        vx:-1-rand()*7,vy:(wet?6.8:3.2)*rand()+1,vz:rand()*3-1.5,
        size:(wet?.055:.03)+rand()*(wet?.111:.055),age:0,bounced:false});
      clods.setColorAt(k,new T.Color(wet?pick([trail.mud,'#633520','#995533']):pick([trail.soil,'#ca8541'])));
    }
    if(clods.instanceColor)clods.instanceColor.needsUpdate=true;
  }
  function dirt(dt){
    sprayDelay-=dt;
    if(state==='ride'&&!b.fall&&b.grounded&&b.vx>1&&sprayDelay<0){
      spray(b.wet?5:1,b.wet);sprayDelay=b.wet?.022:.07;
    }
    chunks.forEach((p,i)=>{
      if(p.active){
        p.age+=dt;p.x+=p.vx*dt;p.z+=p.vz*dt;p.vy-=15*dt;p.y+=p.vy*dt;
        const floor=track.height(p.x);
        if(p.y<floor){
          if(p.bounced)p.active=false;
          p.y=floor+.03;p.vy*=-.31;p.bounced=true;
        }
        if(p.age>.92)p.active=false;
        dummy.scale.setScalar(p.size*min(1,(1-p.age)*2));
        dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(5*p.age,8*p.age,i+p.age*6);
      }
      if(!p.active)dummy.scale.setScalar(0);
      dummy.updateMatrix();clods.setMatrixAt(i,dummy.matrix);
    });
    clods.instanceMatrix.needsUpdate=true;
  }

  // Engine and trail effects use a single audio context per visit.
  let sound=get('sound')!=='off',audio,engine,lowpass,engineGain,grit,gritGain,thud;
  function startAudio(){
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!sound||!Context)return;
    try{
      if(!audio){
        audio=new Context();
        engine=audio.createOscillator();engine.type='sawtooth';
        engineGain=audio.createGain();engineGain.gain.value=0;
        lowpass=audio.createBiquadFilter();lowpass.type='lowpass';
        engine.connect(lowpass);lowpass.connect(engineGain);engineGain.connect(audio.destination);engine.start();
        const buf=audio.createBuffer(1,24000,24000),samples=buf.getChannelData(0);
        for(let i=0;i<samples.length;i++)samples[i]=.69*(samples[i-1]||0)+.31*(Math.random()*2-1);
        grit=audio.createBufferSource();grit.buffer=buf;grit.loop=true;
        gritGain=audio.createGain();gritGain.gain.value=0;grit.connect(gritGain);gritGain.connect(audio.destination);grit.start();
      }
      if(audio.state!=='running')audio.resume().catch(()=>{});
    }catch(error){console.warn('Bike audio unavailable',error)}
  }
  function soundFrame(){
    if(!gritGain)return;
    const rolling=sound&&state==='ride',t=audio.currentTime;
    const rev=41+min(b.vx,22)*3.2+34*b.power+(b.grounded?0:33*b.power)+sin(now*39)*2.5;
    engine.frequency.setTargetAtTime(rev,t,.042);
    lowpass.frequency.setTargetAtTime(rev*4.5,t,.05);
    engineGain.gain.setTargetAtTime(rolling&&!b.fall?.063+.065*b.power:0,t,.03);
    const wet=b.wet&&b.grounded?b.vx*.023:b.vx*.0025;
    gritGain.gain.setTargetAtTime(rolling?max(wet,thud||0):0,t,.02);
  }
  function soundButton(){
    const el=q('.mr-audio');
    el.setAttribute('aria-label',sound?'Mute sound':'Enable sound');el.innerHTML=icon(sound?icons.sound:icons.mute);
  }

  const keymap={ArrowUp:'gas',KeyW:'gas',Space:'gas',ArrowDown:'brake',KeyS:'brake',ArrowLeft:'back',KeyA:'back',ArrowRight:'front',KeyD:'front'};
  const held=new Map(),input={};
  function controls(){
    for(const el of buttons){
      const key=el.dataset.key;
      input[key]=Array.from(held.values()).includes(key);
      el.classList.toggle('held',input[key]);
    }
  }
  function mode(next){
    state=next;
    if(next!=='ride'){held.clear();controls()}
    q('.mr-home').hidden=state!=='menu';
    hud.hidden=!['ride','ready'].includes(state);q('.mr-pause').hidden=hud.hidden;
    panel.hidden=state==='menu'||!hud.hidden;
    q('.mr-help').hidden=state!=='menu';shell.classList.toggle('on-trail',!hud.hidden);
    soundFrame();
  }
  function flash(text,seconds=1){
    message.textContent=text;notice=seconds;
  }
  const best=()=>Number(get('best-'+index))||0;
  const adjusted=()=>max(0,b.time-2*b.flips);
  function dialog(next,tag,title,body,action){
    mode(next);q('.mr-panel .mr-stamp').textContent=tag;
    q('.mr-panel h3').textContent=title;q('.mr-copy').innerHTML=body;
    q('.mr-again').hidden=next==='help';q('.mr-exit').hidden=next==='help';
    q('.mr-resume').textContent=action;q('.mr-resume').focus({preventScroll:true});
  }
  function event(type,value,turns){
    if(type==='splash'){spray(18);thud=.42}
    if(type==='flag'){flags[value-1].material.color.set(lime);flash('Checkpoint 0'+value,.78)}
    if(type==='land'){
      spray(9,b.wet);thud=min(.54,value*.33);
      if(turns)flash((turns>1?turns+'× ':'')+'Flip!  −'+(2*turns)+' s',1.4);
      else if(value>.63)flash(value.toFixed(1)+' s airtime',.82);
    }
    if(type==='crash'){spray(29);thud=.59;flash('Wipeout!  +2 s',1.15)}
    if(type==='reset'){cameraReset();flash('Ease off on jumps',1.6)}
    if(type==='finish'){
      const score=adjusted(),record=!best()||score<best();
      if(record)save('best-'+index,score);
      const medal=score<=trail.gold?'Gold':score<=trail.gold*1.25?'Silver':'Bronze';
      dialog('finish',trail.name+'  /  '+medal,fmt(score),
        '<p>'+(record?'New trail record!':'Best ride  '+fmt(best()))+'</p>'+
        '<p>'+b.flips+' flips &nbsp; · &nbsp; '+b.crashes+' crashes &nbsp; · &nbsp; '+b.airBest.toFixed(1)+' s best air</p>',
        index<2?'Next trail':'Ride again');
    }
  }
  function cameraReset(){
    camX=b.x;camY=b.y;zoom=0;
    chunks.forEach(p=>p.active=false);thud=0;
  }
  function reset(){
    sim=ride(trail,event);b=sim.bike;cameraReset();rideTime=notice=0;
    flags.forEach(f=>f.material.color.set(orange));
    message.textContent='';
  }
  function select(n){
    if(!trail||n!==index){
      index=n;trail=trails[n];track=course(trail);landscape();save('trail',n);
      tabs.forEach((t,i)=>t.setAttribute('aria-pressed',i===n));
      dots.forEach((m,i)=>m.style.left=trail.gates[i]/track.len*100+'%');
    }
    reset();mode('menu');
    q('.mr-record').textContent=track.len+' m  /  '+(best()?'Best '+fmt(best()):'Gold '+fmt(trail.gold));
  }
  function start(){
    startAudio();reset();mode('ready');
    message.textContent='Hold Gas or ↑ to ride';
  }
  function pause(){
    if(!hud.hidden)dialog('pause',trail.name,'Paused',
      '<p>Hold ↑ or W to accelerate and ↓ or S to brake. Lean with ← / → or A / D.</p><p>Release the gas in midair to level out.</p>','Resume');
    else if(state==='pause'){
      startAudio();mode(rideTime?'ride':'ready');
    }
  }
  function press(key,id){
    if(hud.hidden)return;
    if(key==='gas'&&state==='ready'){mode('ride');message.textContent=''}
    if(sound&&audio?.state!=='running')startAudio();
    held.set(id,key);controls();
  }
  for(const el of buttons){
    el.onpointerdown=e=>{
      if(e.button!==0)return;
      e.preventDefault();el.setPointerCapture(e.pointerId);press(el.dataset.key,e.pointerId);
    };
    el.onlostpointercapture=el.onpointerup=el.onpointercancel=e=>{held.delete(e.pointerId);controls()};
    el.oncontextmenu=e=>e.preventDefault();
  }
  document.addEventListener('keydown',e=>{
    if(e.metaKey||e.altKey||e.ctrlKey)return;
    if(e.code==='KeyP'&&!e.repeat){pause();return}
    if(e.code==='KeyR'&&!e.repeat&&!['menu','help'].includes(state)){start();return}
    const key=keymap[e.code];
    if(!key)return;
    if(state==='menu'&&key==='gas'&&e.code!=='Space'&&!e.repeat)start();
    if(hud.hidden)return;
    e.preventDefault();if(!e.repeat)press(key,e.code);
  },{signal});
  document.addEventListener('keyup',e=>{held.delete(e.code);controls()},{signal});
  window.addEventListener('blur',()=>{if(!hud.hidden)pause()},{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&!hud.hidden)pause()},{signal});
  tabs.forEach((tab,i)=>tab.onclick=()=>select(i));
  q('.mr-go').onclick=q('.mr-again').onclick=start;
  q('.mr-pause').onclick=pause;
  q('.mr-help').onclick=()=>dialog('help','Dirt bike trials','How to ride',
    '<p>Hold Gas (↑ or W) to ride. Brake with ↓ or S. Use ← / → or A / D to lean back and forward.</p>'+
    '<p>Mud slows you down. Ease off the gas in the air and land with both wheels on the slope. A flip saves 2 seconds. A crash adds 2 seconds and returns you to the last flag.</p>'+
    '<p>P pauses · R restarts · Escape closes</p>','Back');
  q('.mr-exit').onclick=()=>select(index);
  q('.mr-resume').onclick=()=>{
    if(state==='pause')pause();
    else if(state==='help')mode('menu');
    else{if(index<2)select(index+1);start()}
  };
  q('.mr-audio').onclick=()=>{
    sound=!sound;save('sound',sound?'on':'off');soundButton();if(sound&&!hud.hidden)startAudio();soundFrame();
  };
  const ui={speed:q('.mr-speed strong'),time:q('.mr-timing strong'),name:q('.mr-timing span'),progress:q('.mr-line b'),
    remaining:q('.mr-distance span:last-child'),flags:q('.mr-distance span:first-child')};
  function drawHud(dt){
    ui.speed.textContent=Math.round(b.vx*3.6);
    ui.time.textContent=fmt(adjusted());ui.name.textContent=trail.name;
    ui.remaining.textContent=Math.ceil(max(track.len-b.x,0))+' m';
    ui.flags.textContent=b.gate+' / 3 flags';
    ui.progress.style.width=clamp(100*b.x/track.len,0,100)+'%';
    dots.forEach((d,i)=>d.classList.toggle('passed',b.gate>i));
    if(state==='ready')return;
    notice=max(0,notice-dt);
    if(!notice)message.textContent=b.air>.38?'Air  '+b.air.toFixed(1)+' s':b.vx<.15?'Hold Gas or ↑ to ride':'';
  }
  let width,height,ratio,portrait;
  function resize(){
    width=max(1,shell.clientWidth);height=max(1,shell.clientHeight);ratio=width/height;portrait=ratio<.94;
    renderer.setPixelRatio(min(devicePixelRatio||1,1.9,Math.sqrt(2150000/(width*height))));
    renderer.setSize(width,height,false);
  }
  const yAxis=vec(0,1,0);
  function draw(dt){
    const home=state==='menu'||state==='help',p=b.x,y=b.y;
    const lean=input.back?-1:input.front?1:0;
    const crash=b.fall>0?1-b.fall/1.05:0;
    rig.position.set(p,y,0);rig.rotation.z=b.a;
    frame.position.y=-.32*(b.contact[0]+b.contact[1])+(home?.009*sin(now*3):0);
    wheels.forEach(({hub,wheel},i)=>{
      hub.position.y=b.contact[i]*.79;
      wheel.rotation.z=b.spin;
    });
    rider.rotation.z=approach(rider.rotation.z,crash?-.9*crash:-lean*.41-.13*b.power+(b.air?.13:0),9,dt);
    head.rotation.z=-rider.rotation.z*.34;
    for(const [i,arm] of gloves.entries()){
      const k=i?1:-1,a=vec(.534,.196,k*.348).applyAxisAngle(vec(0,0,1),rider.rotation.z).add(rider.position);
      const v=vec(.434,.897,k*.34).sub(a);
      arm.position.copy(a);arm.scale.y=v.length();arm.quaternion.setFromUnitVectors(yAxis,v.normalize());
    }
    shadow.position.set(p,track.height(p)+.053,0);
    shadow.rotation.set(-PI/2,0,atan(track.slope(p)),'ZXY');
    shadow.material.opacity=clamp(1-.18*(y-.36-track.height(p)),.12,.94);
    if(home){
      const a=.57+(reduced?0:.17*sin(now*.55));
      const r=portrait?max(4.6,2.85/ratio):max(height<430?4.15:3.73,4.93/ratio);
      camera.fov=portrait?54:43;
      camera.position.set(cos(a)*.08+r*sin(a),1.29+(reduced?0:.13*sin(now*.45)),r*cos(a));
      camera.lookAt(.03,.98,0);
      camera.setViewOffset(width,height,portrait?0:-width*.175,portrait?-height*.002:height*(height<430?.085:.06),width,height);
    }else{
      const speed=b.vx/20;
      zoom=approach(zoom,speed,4,dt);
      camX=approach(camX,p,11,dt);
      const ground=track.height(p),ahead=track.height(p+min(6,1+b.vx*.21));
      camY=approach(camY,y*.57+ground*.23+ahead*.2,7.5,dt);
      const r=(portrait?max(7.6,6.6/ratio):6.1)+zoom*(portrait?5.1:3.7);
      camera.clearViewOffset();camera.aspect=ratio;camera.fov=portrait?55:49;
      camera.position.set(camX-r*.177,camY+1.28+r*.246,r);
      camera.lookAt(camX+r*(portrait?.082:.175)+zoom*.45,camY+1.04,0);
    }
    sky.position.copy(camera.position);sky.position.y=3;
    for(const {start,section} of sections)section.visible=start+24>p-55&&start<p+84;
    camera.updateProjectionMatrix();dirt(dt);
    if(!hud.hidden)drawHud(dt);
    renderer.render(scene,camera);
  }
  soundButton();select(index);resize();draw(0);
  const observer=new ResizeObserver(()=>{resize();draw(0)});observer.observe(shell);
  let last=performance.now(),frameId,acc=0;
  function animate(stamp){
    frameId=requestAnimationFrame(animate);
    if(document.hidden||!panel.hidden){last=stamp;return}
    if(state==='menu'&&stamp-last<33)return;
    const dt=clamp((stamp-last)*.001,0,.1);
    last=stamp;now+=dt;
    if(state==='ride'){
      rideTime+=dt;acc+=dt;
      while(acc>=1/120){sim.step(1/120,input);acc-=1/120}
      thud=max(0,thud-2.3*dt);
    }
    draw(dt);soundFrame();
  }
  frameId=requestAnimationFrame(animate);
  return ()=>{
    cancelAnimationFrame(frameId);observer.disconnect();
    if(audio)audio.close().catch(()=>{});
    clods.dispose();dispose(scene);forms.forEach(f=>f.dispose());
    renderer.dispose();renderer.forceContextLoss();
  };
});
