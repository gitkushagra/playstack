// Apex Moto. Track coordinates are metres along the centreline and metres to its right.
gameModules.set('apex-moto', (root, signal) => {
  const T=window.THREE, PI=Math.PI, TAU=PI*2;
  const {sin,cos,abs,min,max}=Math, clamp=(v,lo,hi)=>min(hi,max(lo,v));
  const damp=(a,b,k,t)=>a+(b-a)*(1-Math.exp(-k*t));
  const length=2800, lanes=[-3.7,0,3.7], accent='#ff4826';
  const paints=[['Vermilion',accent],['Glacier','#23dafe'],['Volt','#d7fe36'],['Orchid','#aa74ff']];
  const read=key=>{try{return localStorage.getItem('apex-'+key)}catch{}};
  const save=(key,value)=>{try{localStorage.setItem('apex-'+key,value)}catch{}};
  let colorIndex=paints[read('paint')]?Number(read('paint')):0, best=Number(read('best'))||0;
  let sound=read('sound')!=='off';
  const svg=d=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path fill="currentColor" d="'+d+'"/></svg>';
  const flag=svg('M3 3h2v18H3zM6 3h5v4H6zm5 4h5v4h-5zm5-4h5v4h-5zM6 11h5v4H6zm10 0h5v4h-5z');
  const play=svg('M6 3v18l14-9z'), pause=svg('M5 4h5v16H5zm9 0h5v16h-5z');
  const speaker=on=>svg('M2 9h4l6-5v16l-6-5H2z '+(on?'M14 7q6 5 0 10v-3q2-2 0-4zM17 3q11 9 0 18v-3q7-6 0-12z':'M15 8l3 3 3-3 1 1-3 3 3 3-1 1-3-3-3 3-1-1 3-3-3-3z'));
  const pad=(id,label,d,key)=>'<button data-drive="'+id+'" aria-label="'+label+'">'+svg(d)+'<span>'+key+'</span></button>';
  root.innerHTML=`
    <div class="moto">
      <canvas aria-label="Apex Moto 3D motorcycle race"></canvas>
      <div class="am-shade"></div><div class="am-flash"></div>
      <div class="am-tools">
        <button class="am-help" aria-label="How to race">?</button>
        <button class="am-audio"></button><button class="am-pause" aria-label="Pause race" hidden>${pause}</button>
      </div>
      <div class="am-menu">
        <div class="am-brand"><div class="am-tag"><i></i> Alpine sprint</div>
          <h3>APEX<br><span>MOTO</span></h3>
          <div class="am-info">2.8 KM <b>/</b> 6 RIDERS</div>
        </div>
        <div class="am-grid">
          <div class="am-paint"><div class="am-label">Bike color</div>
          <div>${paints.map(([name,paint])=>'<button aria-label="'+name+'" style="--swatch:'+paint+'"></button>').join('')}</div></div>
          <div class="am-launch"><p></p><button class="am-action am-start">${flag} Start race</button></div>
        </div>
      </div>
      <div class="am-hud" hidden>
        <div class="am-rank"><strong>6</strong> / 6</div>
        <div class="am-course">
          <div><span class="am-time">0:00.00</span><span class="am-left">2.80 km</span></div>
          <div class="am-progress"><i></i>${'<b></b>'.repeat(6)}</div>
        </div>
        <div class="am-meter"><div><strong>0</strong> KM/H</div><div class="am-energy"><i></i></div><span>BOOST</span></div>
        <div class="am-message" role="status"></div>
        <div class="am-count" aria-live="polite"></div>
        <div class="am-controls">
          <div>${pad('left','Steer left','M15 3L5 12l10 9h6l-10-9 10-9z','A')}${pad('right','Steer right','M9 3l10 9-10 9H3l10-9L3 3z','D')}</div>
          <div>${pad('brake','Brake','M4 4h16v4H4zm0 6h16v4H4zm0 6h16v4H4z','Brake')}${pad('boost','Boost','M11 1h9l-6 8h6L6 23l4-10H4z','Boost')}</div>
        </div>
      </div>
      <div class="am-cover" hidden>
        <div class="am-board"><div class="am-tag"></div><h3></h3><div class="am-copy"></div>
          <div class="am-options"><button class="am-action am-continue"></button><button class="am-alt am-again">Restart</button><button class="am-alt am-grid-return">Garage</button></div>
        </div>
      </div>
    </div>`;
  const q=s=>root.querySelector(s), all=s=>[...root.querySelectorAll(s)];
  const wrap=q('.moto'), menu=q('.am-menu'), hud=q('.am-hud'), cover=q('.am-cover');
  const canvas=q('canvas'), count=q('.am-count'), msg=q('.am-message'), dots=all('.am-progress b');
  const format=t=>{
    const cs=Math.round(t*100);
    return Math.floor(cs/6000)+':'+(cs%6000/100).toFixed(2).padStart(5,'0');
  };
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})}
  catch{
    wrap.innerHTML='<div class="am-cover"><div class="am-board"><h3>WebGL 2 needed</h3><p>Enable hardware acceleration or try a browser that supports WebGL 2.</p></div></div>';
    return;
  }
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(55,1,.055,1450);
  scene.background=new T.Color('#97dcff');
  scene.fog=new T.Fog('#c1e9ff',55,355);
  const vector=(...v)=>new T.Vector3(...v);
  const group=(parent,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g};
  const light=new T.DirectionalLight(0xfff3d9,2.05);
  light.position.set(-6,9,-4);
  const edge=new T.DirectionalLight(0xc6e8ff,1.55);
  edge.position.set(4,3,5);
  scene.add(light,edge,new T.HemisphereLight(0xfffcf5,0x9faacc,1.6));
  const mesh=(parent,geometry,material,x=0,y=0,z=0)=>{
    const obj=new T.Mesh(geometry,material);obj.position.set(x,y,z);parent.add(obj);return obj;
  };
  function texture(w,h,draw){
    const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return map;
  }
  const basic=opts=>new T.MeshBasicMaterial({side:T.DoubleSide,...opts});
  const shadowMaterial=basic({transparent:true,depthWrite:false,map:texture(96,192,(ctx,w,h)=>{
    ctx.scale(w/2,h/2);const g=ctx.createRadialGradient(1,1,0,1,1,1);
    for(const [r,color] of [[0,'#061122e8'],[.49,'#071324ac'],[.8,'#0c193943'],[1,'#07132400']])g.addColorStop(r,color);
    ctx.fillStyle=g;ctx.fillRect(0,0,2,2);
  })});
  const faceMat=basic({vertexColors:true});
  // Combine static scenery by track section to limit draw calls.
  function batch(parent,material=faceMat){
    const positions=[], colors=[], palette=new Map();
    function triangle(a,b,c,hex){
      if(!palette.has(hex))palette.set(hex,new T.Color(hex));
      const {r,g,b:blue}=palette.get(hex);
      positions.push(...a,...b,...c);colors.push(r,g,blue,r,g,blue,r,g,blue);
    }
    function quad(a,b,c,d,col){triangle(a,b,c,col);triangle(a,c,d,col)}
    function finish(){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      return mesh(parent,g,material);
    }
    return {triangle,quad,finish};
  }
  let seed=171;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const sky=group(scene);
  const far=batch(sky,basic({vertexColors:true,fog:false}));
  // A distant, faceted snowy skyline surrounds the whole course.
  const polar=(angle,y,r)=>[sin(angle)*r,y,-cos(angle)*r];
  for(let row=0;row<2;row++){
    const n=46+row*16,r=850-row*220;
    for(let i=0;i<n;i++){
      const a=TAU*(i+.25*row)/n,w=TAU/n,h=(row?55:115)+random()*(row?108:198);
      const tip=polar(a,h,r),foot=polar(a+.012,-70,r-116);
      const l=polar(a-2.6*w,-65,r+12),right=polar(a+2.5*w,-65,r+18);
      const interp=(v,t)=>v.map((x,j)=>tip[j]+(x-tip[j])*t);
      const leftSnow=interp(l,.22+random()*.25),middle=interp(foot,.21+random()*.14),rightSnow=interp(right,.25+random()*.22);
      far.quad(foot,l,leftSnow,middle,row?'#548da6':'#a3cbe4');
      far.quad(foot,right,rightSnow,middle,row?'#437897':'#779ec7');
      far.triangle(tip,leftSnow,middle,row&&h<126?'#639bac':'#f5ffff');
      far.triangle(tip,rightSnow,middle,row&&h<126?'#437897':'#cce7f7');
      far.triangle(foot,interp(l,.75),leftSnow,row?'#6098a7':'#abd6eb');
    }
  }
  far.finish();
  const dome=texture(2048,768,(ctx,w,h)=>{
    const grad=ctx.createLinearGradient(0,0,0,h);
    grad.addColorStop(0,'#0975d3');grad.addColorStop(.22,'#2aa7fa');grad.addColorStop(.48,'#a4e7ff');grad.addColorStop(.59,'#fff5df');
    ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
    for(let i=0;i<46;i++){
      const x=random()*w,y=135+random()*223;
      ctx.fillStyle='#ffffffad';
      ctx.beginPath();ctx.moveTo(x-45,y);ctx.lineTo(x+random()*170,y-5);ctx.lineTo(x+32,y-9);ctx.lineTo(x+4,y-6);ctx.fill();
    }
  });
  const skyShell=mesh(sky,new T.CylinderGeometry(978,978,2020,96,1,true),basic({map:dome,fog:false}));
  skyShell.position.y=133;
  const ground=mesh(scene,new T.PlaneGeometry(2000,1800),basic({color:'#28adcf'}));
  ground.rotation.x=-PI/2;

  // Integrate the heading so a metre of race progress remains a metre on a bend.
  const nodes=[];
  let cx=0,cz=0;
  for(let s=-100;s<=length+445;s++){
    const t=clamp((s-38)/92,0,1), a=t*(.56*sin(s/108)+.39*sin(s/54-.75)+.22*sin(s/175));
    const y=8+t*(3.6*sin(s/88)+1.75*sin(s/37)+.9*cos(s/160));
    nodes.push({x:cx,z:cz,y,a});cx+=sin(a);cz-=cos(a);
  }
  function at(s){
    const n=clamp(s+100,0,nodes.length-2),i=Math.floor(n),f=n-i,b=nodes[i],e=nodes[i+1];
    return {x:b.x+(e.x-b.x)*f,z:b.z+(e.z-b.z)*f,y:b.y+(e.y-b.y)*f,a:b.a+(e.a-b.a)*f,slope:e.y-b.y};
  }
  function point(p,x,y=0,z=0){return [p.x+x*cos(p.a)+z*sin(p.a),p.y+y,p.z+x*sin(p.a)-z*cos(p.a)]}
  function world(s,x,y){return point(at(s),x,y)}
  const sections=[], bridges=[[480,660],[1500,1740],[2280,2460]];
  const inBridge=s=>bridges.some(([a,b])=>s>=a&&s<b);
  const boosts=[];
  for(let i=0;i<17;i++)boosts.push({s:112+i*159,x:lanes[[1,0,2,1,2,0,1][i%7]],used:false});
  const boardMat=new Map();
  function board(p,s,x,y,w,h,title,bg,fg){
    const key=title+bg;
    if(!boardMat.has(key)){
      const tex=texture(1024,144,(ctx,width,height)=>{
        ctx.fillStyle=bg;ctx.fillRect(0,0,width,height);
        ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='italic 1000 113px Arial, sans-serif';
        ctx.fillText(title,width/2,height/2+6,720);
        for(const end of [0,1])for(let i=0;i<4;i++)for(let j=0;j<4;j++)if((i+j)%2===0)ctx.fillRect(end*880+i*36,j*36,36,36);
      });
      boardMat.set(key,basic({map:tex}));
    }
    const t=at(s);
    mesh(p,new T.PlaneGeometry(w,h),boardMat.get(key),...point(t,x,y)).rotation.y=-t.a;
  }
  for(let start=-96;start<length+312;start+=84){
    const section=group(scene), {triangle,quad,finish}=batch(section);
    sections.push({start,section});
    function post(p,x,y,w,h,d,color,shade){
      const a=point(p,x-w/2,y,-d/2),b=point(p,x+w/2,y,-d/2);
      const c=point(p,x+w/2,y,d/2),e=point(p,x-w/2,y,d/2);
      const up=v=>[v[0],v[1]+h,v[2]];
      quad(a,b,up(b),up(a),color);quad(c,e,up(e),up(c),color);
      quad(a,e,up(e),up(a),shade);quad(b,c,up(c),up(b),shade);
      quad(up(a),up(b),up(c),up(e),color);
    }
    function pine(p,x,y,h){
      const [a,b,c]=point(p,x,y),w=h*.16;
      post(p,x,y-.6,w*.22,h*.4,w*.24,'#503c37','#654940');
      for(let i=0;i<3;i++){
        const r=w*(1.35-.28*i),l=b+h*(.15+.21*i),peak=[a,l+h*.48,c];
        const ring=Array.from({length:5},(_,j)=>[a+r*cos(j*TAU/5),l,c+r*sin(j*TAU/5)]);
        for(let j=0;j<5;j++)triangle(ring[j],ring[(j+1)%5],peak,['#267252','#18504c','#175a53','#328661','#49a460'][j]);
      }
    }
    for(let s=start;s<start+84;s+=2){
      const p=at(s),n=at(s+2),bridge=inBridge(s),even=s%4===0;
      function ribbon(x1,x2,y,color,h=y){
        quad(point(p,x1,y),point(p,x2,h),point(n,x2,h),point(n,x1,y),color);
      }
      ribbon(-6.6,6.6,0,even?'#484f60':'#495061');
      for(const k of [-1,1]){
        ribbon(k*6.18,k*6.34,.014,'#fbf8f3');
        ribbon(k*6.5,k*7.24,.01,even?'#fff9f7':'#ff442b',.053);
        ribbon(k*7.24,k*8.5,.05,bridge?'#667585':'#94c455');
        if(s%10===0)ribbon(k*1.88,k*2.0,.012,'#dde5ea');
        ribbon(k*8.12,k*8.12,.23,bridge?'#d73314':'#a7b7c0',.57);
        ribbon(k*8.12,k*8.12,.56,bridge?'#ff6230':'#e0ecf4',.64);
        if(s%4===0)post(p,k*8.26,-.06,.14,.85,.16,'#707982','#495868');
        if(bridge){
          ribbon(k*8.5,k*8.5,.01,'#354255',-1.5);
          const u=((s%60)+60)%60,v=u<=30?u:60-u;
          const v2=u<30?v+2:v-2;
          const arch=d=>1+11*sin(d*PI/60);
          quad(point(p,k*9,arch(v)),point(p,k*9,arch(v)+.72),point(n,k*9,arch(v2)+.72),point(n,k*9,arch(v2)),'#ff4d25');
          if(s%6===0)post(p,k*9,0,.18,arch(v),.22,'#cf381f','#982619');
          if(s%60===30)post(p,k*9,-14,.85,27,.9,'#ff5625','#bf2818');
        }else{
          const heightAt=d=>k===1?1:max(clamp((60-d)/40,0,1),clamp((d-2590)/40,0,1),clamp((-sin(d/147)-.44)*4,0,1));
          const cliff=heightAt(s)>.8;
          const rock=d=>-3.7+heightAt(d)*(5.35+sin(d/24)*1.6);
          const ridge=d=>-16+heightAt(d)*(23+4*cos(d/13)+8*(1+sin(d/65)));
          quad(point(p,k*8.46,.03),point(p,k*18,rock(s)),point(n,k*18,rock(s+2)),point(n,k*8.46,.03),'#83ba51');
          quad(point(p,k*18,rock(s)),point(p,k*40,ridge(s)),point(n,k*40,ridge(s+2)),point(n,k*18,rock(s+2)),'#559961');
          quad(point(p,k*40,ridge(s)),point(p,k*48,-17),point(n,k*48,-17),point(n,k*40,ridge(s+2)),'#527c6a');
          // Close both banks where the roadway leaves the shore.
          for(const d of [s,s+2])if(inBridge(d-2)!==inBridge(d)){
            const bank=at(d);
            for(const [a,b,ya,yb] of [[0,8.46,0,.03],[8.46,18,.03,rock(d)],[18,40,rock(d),ridge(d)],[40,48,ridge(d),-17]]){
              quad(point(bank,k*a,ya),point(bank,k*b,yb),point(bank,k*b,-17),point(bank,k*a,-17),'#52766a');
            }
          }
          if(s%6===0 && (cliff||random()>.8)){
            const x=10+random()*7;
            pine(p,k*x,rock(s)*(x-8.46)/9.54,3.5+random()*7);
            if(cliff){
              const pos=21+random()*5;
              pine(p,k*pos,rock(s)+(ridge(s)-rock(s))*(pos-18)/22,9+random()*10);
            }
          }
          if(s%42===0){
            post(p,k*9,0,.08,4.8,.08,'#fff','#44576c');
            quad(point(p,k*9,.98),point(p,k*10,1.32),point(p,k*10,4.92),point(p,k*9,4.78),s%84?'#ff4b1c':'#0d3756');
            for(let i=0;i<3;i++)quad(point(p,k*9.15,2+i*.4,-.01),point(p,k*9.84,2.3+i*.4,-.01),point(p,k*9.84,2.52+i*.4,-.01),point(p,k*9.15,2.22+i*.4,-.01),'#fff');
          }
        }
      }
      if(bridge&&s%60===30)post(p,0,11.8,18,.65,.8,'#de4021','#8c2c15');
      if(s===length||s===32||s===940||s===1880){
        const end=s===length, text=end?'FINISH':s===32?'APEX MOTO':s===940?'HIGH PASS':'LAKE RUN';
        for(let k of [-1,1])post(p,k*7.62,0,.64,6.5,.8,'#173857','#092441');
        post(p,0,4.65,16,1.9,.58,'#163250','#11304c');
        board(section,s-.32,0,5.6,15.85,1.84,text,end?accent:'#102a42','#fff');
        if(end||s===32)for(let i=0;i<26;i++)for(let j=0;j<3;j++)
          quad(...[[0,0],[1,0],[1,1],[0,1]].map(([dx,dz])=>point(p,(i+dx)*.5-6.5,.026,(j+dz)*.5)),(i+j)%2?'#f3f5f8':'#172037');
      }
      if(s%50===0 && abs(at(s+12).a-p.a)>.095){
        const k=Math.sign(at(s+12).a-p.a);
        post(p,-k*7.95,.55,.12,1.7,.1,'#556379','#162136');
        for(let j=0;j<3;j++){
          const x=-k*7.95+j*k*.57;
          for(const m of [-1,1])quad(point(p,x,1.85),point(p,x-k*.28,1.85+m*.47),point(p,x-k*.02,1.85+m*.47),point(p,x+k*.26,1.85),'#ffcf20');
        }
      }
    }
    for(const {x,s} of boosts.filter(b=>b.s>=start&&b.s<start+84)){
      const pt=(d,l,h)=>world(s+d,x+l,h);
      for(let j=0;j<6;j++){
        const d=j*2;
        quad(pt(d,-1.44,.04),pt(d,1.44,.04),pt(d+2,1.44,.04),pt(d+2,-1.44,.04),'#009ac1');
        for(const k of [-1,1]){
          quad(pt(d,k*1.44,.06),pt(d,k*1.29,.06),pt(d+2,k*1.29,.06),pt(d+2,k*1.44,.06),'#8affff');
          quad(pt(d,k*1.06,.06),pt(d+.73,0,.06),pt(d+1.41,0,.06),pt(d+.68,k*1.06,.06),'#ccffff');
        }
      }
    }
    finish();
  }
  // Build the motorcycle in local coordinates. The wheel hubs sit on the X axis.
  const black='#101727',tire='#10131b',alloy='#9aaab9',white='#fafaf5',paint='paint';
  const metal=new T.MeshPhongMaterial({vertexColors:true,shininess:31,specular:0x282931,side:T.DoubleSide});
  const enamel=new T.MeshPhongMaterial({color:accent,shininess:44,specular:0x665353,side:T.DoubleSide});
  function assembly(build){
    const parent=new T.Group(), stock=[[],[]];
    function part(geo,hex,x=0,y=0,z=0,rx=0,ry=0,rz=0){
      const shape=new T.Mesh(geo,metal);
      shape.position.set(x,y,z);shape.rotation.set(rx,ry,rz);shape.updateMatrix();
      const g=geo.index?geo.toNonIndexed():geo;g.applyMatrix4(shape.matrix);
      stock[Number(hex===paint)].push([g,hex]);
    }
    const box=(hex,x,y,z,w,h,d,...a)=>part(new T.BoxGeometry(w,h,d),hex,x,y,z,...a);
    const oval=(hex,x,y,z,w,h,d,angle=0)=>part(new T.SphereGeometry(1,18,12).scale(w,h,d),hex,x,y,z,angle);
    function rod(hex,a,b,r,R=r,segments=12){
      const dir=vector(...b).sub(vector(...a));
      const g=new T.CylinderGeometry(R,r,dir.length(),segments);
      const ob=new T.Group();ob.quaternion.setFromUnitVectors(vector(0,1,0),dir.normalize());ob.updateMatrix();
      g.applyMatrix4(ob.matrix);part(g,hex,...a.map((x,i)=>(x+b[i])/2));
    }
    function shell(col,rows){
      // Each station defines depth, underside, top, and half width of the fairing.
      const pts=[],rings=rows.map(([z,lo,hi,w])=>[[w*.62,lo,z],[w,lo+(hi-lo)*.32,z],[w*.86,lo+(hi-lo)*.82,z],[w*.46,hi,z],[-w*.46,hi,z],[-w*.86,lo+(hi-lo)*.82,z],[-w,lo+(hi-lo)*.32,z],[-w*.62,lo,z]]);
      for(let i=1;i<rings.length;i++)for(let j=0;j<8;j++){
        const a=rings[i-1],b=rings[i],k=(j+1)%8;
        pts.push(...a[j],...a[k],...b[j],...b[j],...a[k],...b[k]);
      }
      for(const ring of [rings[0],rings.at(-1).slice().reverse()])for(let i=1;i<7;i++)pts.push(...ring[0],...ring[i+1],...ring[i]);
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.computeVertexNormals();part(geo,col);
    }
    build({part,rod,box,oval,shell});
    stock.forEach((set,dyed)=>{
      if(!set.length)return;
      const pos=[],normal=[],colors=[];
      for(const [geo,hex] of set){
        pos.push(...geo.attributes.position.array);normal.push(...geo.attributes.normal.array);
        if(!dyed){const c=new T.Color(hex);for(let i=0;i<geo.attributes.position.count;i++)colors.push(c.r,c.g,c.b)}
        geo.dispose();
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));
      if(!dyed)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      mesh(parent,g,dyed?enamel:metal);
    });
    return parent;
  }
  function wheel(width){
    return assembly(({part,rod,box})=>{
      const N=40,points=[],indices=[];
      const profile=[[-.8,.228],[-1,.268],[-.93,.303],[-.55,.326],[0,.333],[.55,.326],[.93,.303],[1,.268],[.8,.228],[-.8,.228]];
      profile.forEach(([x,r],i)=>{
        for(let j=0;j<N;j++){
          points.push(x*width,sin(j*TAU/N)*r,cos(j*TAU/N)*r);
          const a=i*N+j,b=i*N+(j+1)%N;
          if(i)indices.push(a-N,a,b,b,b-N,a-N);
        }
      });
      const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
      geo.setIndex(indices);geo.computeVertexNormals();part(geo,tire);
      const axle=(c,x,r,w)=>rod(c,[x-w*.5,0,0],[x+w*.5,0,0],r,r,32);
      axle('#172232',0,.24,width*1.5);
      for(const k of [-1,1]){
        const x=width*.77*k;
        axle(paint,x,.233,.012);axle('#202535',x+k*.008,.217,.012);
        axle('#666e79',x+.014*k,.146,.014);
        axle('#172335',x+.023*k,.106,.016);
        for(let i=0;i<10;i++){
          const a=TAU*i/10;
          box(alloy,x+.032*k,sin(a)*.131,cos(a)*.131,.01,.018,.024,-a);
          if(i%2===0)box('#41485a',x+.018*k,sin(a)*.16,cos(a)*.16,.028,.033,.108,-a+.3);
        }
      }
      axle(alloy,0,.049,.29);
    });
  }
  const frontWheel=wheel(.078),rearWheel=wheel(.111);
  const chassis=assembly(({box,oval,rod,shell})=>{
    shell(black,[[-.62,.41,.77,.11],[-.36,.18,.91,.245],[.2,.17,.77,.224],[.49,.52,.74,.12]]);
    shell(paint,[[-.69,.55,.86,.175],[-.4,.22,.95,.279],[-.1,.16,.81,.264],[.28,.18,.34,.212]]);
    shell(paint,[[-.97,.77,.875,.078],[-.77,.67,.99,.254],[-.55,.626,1.01,.283],[-.28,.65,.96,.223]]);
    shell('#162942',[[-.964,.894,.906,.054],[-.76,.94,1.093,.173],[-.55,.978,1.155,.19]]);
    shell(paint,[[-.44,.86,1.021,.148],[-.2,.67,1.073,.244],[.016,.7,.96,.197],[.155,.72,.842,.116]]);
    shell(black,[[.01,.732,.824,.185],[.32,.673,.85,.175],[.5,.75,.94,.126],[.79,.922,.952,.077]]);
    shell(paint,[[.18,.645,.756,.14],[.43,.68,.89,.216],[.75,.797,.971,.16],[.917,.9,.951,.093]]);
    shell('#ff152c',[[.755,.805,.82,.131],[.93,.864,.929,.119]]);
    box('#ffb5a4',0,.899,.935,.18,.017,.012);
    shell(paint,[[-.983,.548,.591,.084],[-.82,.618,.693,.11],[-.64,.66,.698,.113],[-.487,.564,.589,.085]]);
    rod(black,[-.39,.937,-.417],[.39,.937,-.417],.027);
    for(const k of [-1,1]){
      rod('#343d4a',[k*.126,.34,.74],[k*.166,.41,.015],.053,.07);
      rod('#adb5bf',[k*.142,.334,.73],[k*.19,.51,.12],.024);
      rod(alloy,[k*.114,.326,-.73],[k*.145,.727,-.55],.03);
      rod('#f8a52d',[k*.142,.53,-.647],[k*.181,.963,-.431],.043);
      rod(black,[k*.17,.944,-.704],[k*.385,1.074,-.63],.014);
      oval(black,k*.393,1.088,-.64,.079,.041,.045);
      oval('#9ccee2',k*.395,1.09,-.61,.066,.029,.021);
      box(black,k*.16,.84,-.89,.235,.101,.05,.14,k*-.53,-k*.21);
      box('#cdfaff',k*.163,.853,-.917,.194,.043,.024,.12,-k*.53,-k*.21);
      box(white,k*.257,.627,-.383,.032,.136,.446,-.39,k*-.05);
      box(black,k*.262,.519,-.365,.036,.045,.332,-.39,k*-.05);
      box('#191f2a',k*.263,.707,-.528,.044,.093,.23,.31);
      rod('#525765',[k*.132,.221,-.131],[k*.238,.274,.45],.038,.049);
      rod('#192335',[k*.238,.274,.35],[k*.249,.491,.81],.058,.086);
      rod('#a9baca',[k*.247,.464,.75],[k*.249,.513,.848],.091,.073);
      rod('#080d17',[k*.248,.515,.84],[k*.249,.522,.865],.055);
      oval('#333c50',k*.19,.435,.024,.076,.145,.145);
      box('#c9d4e5',k*.217,.837,.468,.018,.064,.19,.27,k*-.15);
      rod('#434c57',[k*.159,.37,.207],[k*.335,.371,.207],.021);
      // Tucked knees, articulated legs and racing boots.
      rod(black,[k*.122,.867,.21],[k*.295,.655,-.078],.127,.108);
      rod(paint,[k*.154,.875,.2],[k*.316,.695,-.054],.104,.094);
      rod('#232a39',[k*.297,.644,-.073],[k*.25,.437,.24],.102,.069);
      oval(white,k*.319,.638,-.069,.085,.105,.098);
      oval('#212732',k*.37,.625,-.084,.045,.069,.076);
      oval(black,k*.272,.405,.166,.074,.079,.171,.22);
      oval(paint,k*.274,.437,.26,.068,.071,.065);
    }
  });
  const rider=assembly(({oval,rod,box})=>{
    oval(black,0,.901,.203,.236,.14,.18);
    oval('#192335',0,1.085,.057,.248,.207,.401,.572);
    oval(paint,0,1.16,.065,.235,.162,.335,.57);
    oval(white,0,1.228,.055,.174,.092,.28,.57);
    for(const k of [-1,1]){
      oval(paint,k*.22,1.214,-.122,.122,.128,.137);
      rod(black,[k*.239,1.206,-.128],[k*.375,.997,-.017],.104,.074);
      oval(white,k*.274,1.203,-.128,.093,.1,.11);
      rod(paint,[k*.374,1.002,-.031],[k*.337,.972,-.374],.084,.061);
      rod(white,[k*.35,.988,-.216],[k*.347,.977,-.283],.075);
      oval(black,k*.342,.949,-.416,.07,.071,.084);
      box('#191d2a',k*.074,1.295,.137,.046,.028,.2,.573);
    }
    oval(black,0,1.321,-.234,.119,.155,.135);
    oval(paint,0,1.442,-.304,.187,.203,.222,.14);
    oval(white,0,1.465,-.311,.182,.186,.205,.19);
    oval('#0a172a',0,1.46,-.399,.192,.126,.163,.1);
    oval('#195177',0,1.49,-.423,.186,.077,.143,.1);
    oval('#82dcf7',0,1.532,-.474,.135,.018,.079,.16);
    oval(paint,0,1.382,-.425,.159,.084,.139);
    oval(black,0,1.361,-.539,.073,.028,.024);
    oval(paint,0,1.527,-.282,.067,.13,.217,.07);
    for(const k of [-1,1])oval(black,k*.173,1.451,-.338,.023,.043,.045);
  });
  function makeBike(paintColor){
    const base=group(scene), lean=group(base), suit=enamel.clone();
    suit.color.set(paintColor);
    function add(model,y=0,z=0){
      const g=model.clone();g.position.set(0,y,z);
      g.traverse(m=>{if(m.material===enamel)m.material=suit});
      lean.add(g);return g;
    }
    add(chassis);
    const top=add(rider),wheels=[add(frontWheel,.333,-.73),add(rearWheel,.333,.73)];
    const shadow=mesh(base,new T.PlaneGeometry(1.34,2.75),shadowMaterial,0,.023,0);
    shadow.rotation.x=-PI/2;
    const fire=group(lean);
    for(const sign of [-1,1]){
      const jet=mesh(fire,new T.CylinderGeometry(.005,.058,.49,9),basic({color:'#79faff'}),sign*.25,.556,1.1);
      jet.rotation.x=1.41;
    }
    return {base,lean,suit,top,wheels,fire};
  }
  const bikes=[paints[colorIndex][1],'#f8c92d','#1d8fff','#45eb92','#b06aff','#ff416e'].map(makeBike);
  const keys=new Set(),touches=new Map();
  const held=id=>keys.has(id)||[...touches.values()].includes(id);
  let state='garage',prior,clock=0,elapsed=0,countdown=0,riders,me;
  let charge=1,boosting=false,draft=false,impact=0,notice=0,kick=0,zoom=0,steer=0,lockout=false;
  let audio,engine,mix,filter,nitroBuffer,nitro;
  // Preload in the garage. The start gesture unlocks the audio context.
  const nitroBytes=fetch('./assets/apex/nitro.wav',{signal}).then(response=>{
    if(!response.ok)throw Error('Nitro sound unavailable');
    return response.arrayBuffer();
  }).catch(error=>{if(!signal.aborted)console.warn(error)});
  function audioOn(){
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!sound||!Context)return;
    try{
      if(!audio){
        audio=new Context();
        mix=audio.createGain();mix.gain.value=0;mix.connect(audio.destination);
        filter=audio.createBiquadFilter();filter.type='lowpass';filter.Q.value=1;filter.connect(mix);
        engine=audio.createOscillator();engine.type='sawtooth';engine.connect(filter);engine.start();
        nitroBytes.then(async bytes=>{
          if(bytes&&!signal.aborted)nitroBuffer=await audio.decodeAudioData(bytes);
        }).catch(error=>{if(!signal.aborted)console.warn('Nitro audio unavailable',error)});
      }
      audio.resume().catch(()=>{});
    }catch(error){console.warn('Apex Moto audio unavailable',error)}
  }
  function nitroSound(active,t){
    if(active&&boosting&&nitroBuffer){
      if(!nitro){
        const source=audio.createBufferSource(),volume=audio.createGain();
        // Play the ignition once. Only the crossfaded high-rev section loops.
        source.buffer=nitroBuffer;source.loop=true;source.loopStart=1.6;
        volume.gain.value=.58;
        source.connect(volume);volume.connect(audio.destination);
        source.onended=()=>{source.disconnect();volume.disconnect()};
        source.start(t);nitro={source,volume};
      }
      nitro.source.playbackRate.setTargetAtTime(.94+me.v*.0026,t,.08);
    }else if(nitro){
      const {source,volume}=nitro;
      source.playbackRate.setTargetAtTime(.72,t,.046);
      volume.gain.setTargetAtTime(0,t,active?.032:.006);
      source.stop(t+(active?.18:.04));nitro=null;
    }
  }
  function engineSound(){
    if(!audio||!engine)return;
    const t=audio.currentTime,active=sound&&state==='race';
    nitroSound(active,t);
    const rev=34+me.v*1.3+(me.v%13)*3.6+(boosting?24:0);
    engine.frequency.setTargetAtTime(rev+sin(clock*40)*1.1,t,.045);
    filter.frequency.setTargetAtTime(rev*(boosting?6:4.1),t,.045);
    mix.gain.setTargetAtTime(active?(nitro?.035:.081):0,t,.035);
  }
  function chirp(freq,duration){
    if(!audio||!sound)return;
    const source=audio.createOscillator(), volume=audio.createGain(), t=audio.currentTime;
    source.frequency.value=freq;volume.gain.setValueAtTime(.095,t);
    volume.gain.exponentialRampToValueAtTime(.0001,t+duration);
    source.connect(volume);volume.connect(audio.destination);source.start(t);source.stop(t+duration);
  }
  const buttons=all('[data-drive]');
  const pressKeys=new Set();
  function clearKeys(){
    touches.clear();keys.clear();pressKeys.clear();buttons.forEach(b=>b.classList.remove('down'));
  }
  function showMode(next){
    clearKeys();state=next;
    const racing=next==='count'||next==='race';
    menu.hidden=next!=='garage';hud.hidden=!racing;cover.hidden=racing||next==='garage';
    q('.am-pause').hidden=!racing;q('.am-help').hidden=!cover.hidden;
    wrap.classList.toggle('racing',racing);
    if(!racing){boosting=false;wrap.classList.remove('turbo','hit')}
    engineSound();
  }
  function ready(){
    elapsed=zoom=steer=kick=impact=notice=0;charge=1;boosting=draft=lockout=false;
    msg.textContent='';count.textContent='';
    riders=bikes.map((bike,i)=>({bike,i,s:i*5,x:[0,-3.7,3.7,0,-3.7,3.7][i],v:0,lateral:0,roll:0}));
    me=riders[0];boosts.forEach(p=>p.used=false);
  }
  function garage(){
    ready();showMode('garage');
    q('.am-launch p').textContent=best?'Personal best   '+format(best):'';
  }
  function start(){
    ready();audioOn();countdown=3;showMode('count');count.textContent='3';chirp(515,.2);
  }
  function overlay(mode,tag,title,body){
    showMode(mode);q('.am-board .am-tag').textContent=tag;
    q('.am-board h3').textContent=title;q('.am-copy').innerHTML=body;
    const cont=q('.am-continue');
    cont.innerHTML=mode==='finish'?flag+' Race again':prior==='garage'?'Back':play+' Resume';
    q('.am-again').hidden=mode==='finish'||prior==='garage';
    q('.am-grid-return').hidden=prior==='garage'&&mode!=='finish';
    cont.focus({preventScroll:true});
  }
  function help(){
    prior=state;
    overlay('help','Alpine sprint','How to race',
      '<p>The throttle is automatic. Steer with <b>A / D</b> or the arrow keys. Hold <b>Space</b> or <b>↓</b> to brake into bends.</p>'+
      '<p>Hold <b>Shift</b> or <b>↑</b> for boost. Follow a rival closely or ride over blue strips to recharge.</p>'+
      '<p>On touchscreens, hold the controls. <b>P</b> pauses and <b>R</b> restarts.</p>');
  }
  function pauseRace(){
    if(state==='race'||state==='count'){
      prior=state;overlay('pause','Alpine sprint','Paused','<p>'+format(elapsed)+' &nbsp; / &nbsp; '+((length-me.s)/1000).toFixed(2)+' km to go</p>');
    }
  }
  function resume(){
    if(state==='finish')start();
    else {showMode(prior);if(prior!=='garage')audioOn()}
  }
  const rank=()=>1+riders.slice(1).filter(r=>r.s>me.s).length;
  function finishRace(){
    const place=rank(),record=!best||elapsed<best;
    if(record){best=elapsed;save('best',best)}
    overlay('finish',place===1?'Race won':'Finish line',['','1st place','2nd place','3rd place','4th place','5th place','6th place'][place],
      '<p>Race time &nbsp; <b>'+format(elapsed)+'</b></p><p>'+(record?'New personal best!':'Personal best &nbsp; '+format(best))+'</p>');
  }
  function updatePaint(){
    bikes[0].suit.color.set(paints[colorIndex][1]);
    all('.am-paint button').forEach((el,i)=>el.setAttribute('aria-pressed',i===colorIndex));
  }
  function updateAudio(){
    const btn=q('.am-audio');btn.innerHTML=speaker(sound);
    btn.setAttribute('aria-label',sound?'Mute sound':'Enable sound');
  }
  all('.am-paint button').forEach((el,i)=>el.onclick=()=>{colorIndex=i;save('paint',i);updatePaint()});
  q('.am-start').onclick=q('.am-again').onclick=start;
  q('.am-grid-return').onclick=garage;q('.am-pause').onclick=pauseRace;
  q('.am-help').onclick=help;q('.am-continue').onclick=resume;
  q('.am-audio').onclick=()=>{
    sound=!sound;save('sound',sound?'on':'off');if(sound)audioOn();engineSound();updateAudio();
  };
  const bindings={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'brake',ArrowDown:'brake',KeyS:'brake',ShiftLeft:'boost',ShiftRight:'boost',ArrowUp:'boost',KeyW:'boost'};
  function handleKey(e){
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.type==='keydown'&&!e.repeat){
      if(e.code==='KeyP'){if(state==='pause')resume();else pauseRace();return}
      if(e.code==='KeyR'&&state!=='garage'&&state!=='help'){start();return}
      if(e.code==='Enter'&&state==='garage'&&!e.target.closest?.('.am-menu button,.am-tools button')){e.preventDefault();start();return}
    }
    if(!bindings[e.code]||!['count','race'].includes(state))return;
    e.preventDefault();
    if(e.type==='keydown')pressKeys.add(e.code);else pressKeys.delete(e.code);
    keys.clear();pressKeys.forEach(k=>keys.add(bindings[k]));
  }
  window.addEventListener('keydown',handleKey,{signal});
  window.addEventListener('keyup',handleKey,{signal});
  window.addEventListener('blur',pauseRace,{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseRace()},{signal});
  for(const el of buttons){
    el.onpointerdown=e=>{
      e.preventDefault();el.setPointerCapture(e.pointerId);touches.set(e.pointerId,el.dataset.drive);
    };
    el.onpointerup=el.onlostpointercapture=el.onpointercancel=e=>touches.delete(e.pointerId);
    el.oncontextmenu=e=>e.preventDefault();
  }
  function announce(text,duration=1){
    msg.textContent=text;notice=duration;
  }
  function step(dt){
    if(state==='count'){
      const prev=Math.ceil(countdown);countdown-=dt;
      if(Math.ceil(countdown)!==prev){
        count.textContent=countdown<=0?'GO!':Math.ceil(countdown);
        chirp(countdown<=0?940:515,countdown<=0?.43:.18);
      }
      if(countdown<=0)state='race';
      return;
    }
    if(state!=='race')return;
    elapsed+=dt;if(elapsed>.68)count.textContent='';
    impact=max(0,impact-dt);notice=max(0,notice-dt);kick=max(0,kick-dt);
    const brake=held('brake'),turn=Number(held('right'))-Number(held('left'));
    steer=damp(steer,turn,10,dt);
    const curve=(at(me.s+6).a-at(me.s-2).a)/8;
    const grip=clamp(me.v/48,0,1.55),bend=curve*grip*grip;
    draft=riders.slice(1).some(r=>r.s-me.s>2&&r.s-me.s<18&&abs(r.x-me.x)<1.16);
    if(!held('boost')||charge>.24)lockout=false;
    if(charge<=0)lockout=true;
    boosting=!brake&&!impact&&(kick>0||(!lockout&&held('boost')&&charge>0));
    charge=clamp(charge+dt*((draft?.36:.03)-(boosting&&kick<=0?.315:0)),0,1);
    const off=abs(me.x)>6.21;
    const desired=brake?13:off?32:boosting?79:59.8-min(9,abs(bend)*380);
    me.v+=clamp(desired-me.v,-dt*(brake?38:off?22:13),dt*(boosting?22:13.8-me.v*.134));
    const slip=bend*243;
    me.lateral=damp(me.lateral,steer*(5.7+min(4,me.v*.077))-slip,7,dt);
    me.x+=me.lateral*dt;
    if(abs(me.x)>7.13){
      me.x=Math.sign(me.x)*7.12;me.lateral=-Math.sign(me.x)*3.65;
      if(!impact){me.v*=.64;impact=.52;announce('Guardrail!',.65)}
    }
    me.roll=damp(me.roll,clamp(-steer*.53-bend*22,-.9,.9),9,dt);
    me.s+=me.v*dt;
    for(const pad of boosts){
      if(!pad.used&&me.s>=pad.s&&me.s<=pad.s+12&&abs(me.x-pad.x)<1.47){
        pad.used=true;charge=min(1,charge+.44);kick=.84;announce('Boost strip',.72);
      }
    }
    for(const r of riders.slice(1)){
      const i=r.i,curve=(at(r.s+8).a-at(r.s).a)/8;
      const local=sin(r.s/68+i*42);
      const target=53.5+i*2.15+local*1.8-abs(curve)*298+clamp((me.s-r.s)*.036,-2.2,2.1);
      r.v+=clamp(target-r.v,-14*dt,(12.3+i*.33-r.v*.112)*dt);
      const goal=clamp([0,-3.5,3.5,0,-3.5,3.6][i]+local*1.07+curve*77,-5.3,5.3);
      let avoidance=0;
      for(const other of riders){
        const gap=other.s-r.s,side=r.x-other.x;
        if(other!==r&&gap>0&&gap<5&&abs(side)<1.25){
          avoidance+=(side>=0?1:-1)*2.7;
          r.v=min(r.v,other.v+gap*.5);
        }
      }
      r.lateral=damp(r.lateral,clamp((goal-r.x)*1.1+avoidance,-4,4),4,dt);
      r.x=clamp(r.x+r.lateral*dt,-5.85,5.85);r.s+=r.v*dt;
      r.roll=damp(r.roll,clamp(-curve*34-r.lateral*.12,-.79,.79),8,dt);
      if(abs(r.s-me.s)<1.83 && abs(r.x-me.x)<.86 && !impact){
        const dir=me.x>=r.x?1:-1;
        me.x=clamp(r.x+dir*.94,-7,7);me.lateral=dir*4;
        if(me.s<r.s)me.v*=.78;
        impact=.42;announce('Contact',.62);
      }
    }
    if(me.s>=length){elapsed-=(me.s-length)/me.v;me.s=length;finishRace()}
  }
  const ui={rank:q('.am-rank strong'),time:q('.am-time'),left:q('.am-left'),progress:q('.am-progress i'),energy:q('.am-energy i'),speed:q('.am-meter strong')};
  function drawHud(){
    ui.rank.textContent=rank();ui.time.textContent=format(elapsed);
    ui.left.textContent=((length-me.s)/1000).toFixed(2)+' km';
    ui.progress.style.width=(me.s/length*100)+'%';
    riders.forEach((r,i)=>dots[i].style.left=clamp(r.s/length*100,0,100)+'%');
    ui.speed.textContent=Math.round(me.v*3.6);ui.energy.style.width=charge*100+'%';
    if(!notice)msg.textContent=draft?'Slipstream':boosting?'Boost':abs(me.x)>6.21?'Off track':'';
    buttons.forEach(el=>el.classList.toggle('down',held(el.dataset.drive)));
    wrap.classList.toggle('hit',impact>.18);wrap.classList.toggle('turbo',boosting);
  }
  let ratio=1,width,height;
  function resize(){
    width=max(1,wrap.clientWidth);height=max(1,wrap.clientHeight);ratio=width/height;
    renderer.setPixelRatio(min(devicePixelRatio||1,1.8,Math.sqrt(2300000/(width*height))));
    renderer.setSize(width,height,false);camera.aspect=ratio;camera.updateProjectionMatrix();
  }
  function render(dt){
    const intro=state==='garage'||(state==='help'&&prior==='garage'),portrait=ratio<.93;
    const p=at(me.s);
    for(const {section,start} of sections)section.visible=start+84>me.s-58&&start<me.s+370;
    for(const r of riders){
      const {base,lean,top,wheels,fire}=r.bike,place=at(r.s);
      base.visible=r===me||(!intro&&r.s-me.s>-5&&r.s-me.s<202);
      if(!base.visible)continue;
      base.position.set(...point(place,r.x,.016));
      base.rotation.set(Math.atan(place.slope),-place.a-Math.atan2(r.lateral,max(r.v,17)),0,'YXZ');
      lean.rotation.z=r.roll;top.position.x=r.roll*-.12;
      top.rotation.x=boosting&&r===me?-.06:0;
      top.position.y=sin(clock*4+r.i)*.003;
      for(const w of wheels)w.rotation.x=-r.s/.333;
      fire.visible=boosting&&r===me;fire.scale.z=1+.09*sin(clock*83);
    }
    if(intro){
      const a=.64+(reduced?0:.19*sin(clock*.48));
      const d=portrait?max(height<651?4.85:4,2.33/ratio):max(3.18,4.6/ratio);
      camera.fov=portrait?52:40;
      camera.position.set(-d*cos(a),p.y+1.12+(reduced?0:.09*sin(clock*.65)),p.z-d*sin(a));
      camera.lookAt(0,p.y+.82,p.z);
      camera.setViewOffset(width,height,portrait?0:-width*.185,portrait?-height*.034:-height*.016,width,height);
    }else{
      camera.clearViewOffset();camera.aspect=ratio;
      zoom=damp(zoom,boosting?1:0,5,dt);
      camera.fov=(portrait?69:56)+me.v*.048+(reduced?0:zoom*6);
      const dist=portrait?5.68:4.78;
      const rear=point(p,me.x*.94-me.lateral*.036,(portrait?3:2.36)-dist*p.slope,-dist);
      camera.position.set(...rear);
      const yaw=p.a+(at(me.s+18).a-p.a)*.32;
      camera.rotation.set(Math.atan(p.slope)-(portrait?.18:.157),-yaw,reduced?0:-me.roll*.046,'YXZ');
    }
    camera.updateProjectionMatrix();sky.position.copy(camera.position);
    ground.position.set(p.x,0,p.z);
    renderer.render(scene,camera);
    if(!hud.hidden)drawHud();
  }
  const observer=new ResizeObserver(()=>{resize();render(0)});
  updatePaint();updateAudio();garage();resize();render(0);observer.observe(wrap);
  let last=performance.now(),frame,remainder=0;
  function animate(now){
    frame=requestAnimationFrame(animate);
    if(!cover.hidden||document.hidden){last=now;return}
    if(state==='garage'&&now-last<32)return;
    const dt=clamp((now-last)/1000,0,.1);last=now;clock+=dt;
    remainder+=dt;
    while(remainder>=1/90){step(1/90);remainder-=1/90}
    render(dt);engineSound();
  }
  frame=requestAnimationFrame(animate);
  return ()=>{
    cancelAnimationFrame(frame);observer.disconnect();clearKeys();
    if(audio)audio.close().catch(()=>{});
    const resources=new Set([enamel]);
    scene.traverse(o=>{
      if(o.geometry)resources.add(o.geometry);
      if(o.material){resources.add(o.material);if(o.material.map)resources.add(o.material.map)}
    });
    resources.forEach(r=>r.dispose());renderer.dispose();renderer.forceContextLoss();
  };
});
