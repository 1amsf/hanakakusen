/* 鼻の角栓除去：毛穴パック（2026-12-03 アップデート。ご意見箱・X の「毛穴パックで一気に取りたい」から。作者と決めたこと：道具の4つ目・何枚でも・乾くまで約6秒待つ・半分くらいが根元までとれる）
   1枚のパック（鼻用の、まんなかが細く両はしが広い形）。置き方（パックの中の座標）：原点＝まんなか、X＝横（鼻の左右）、Y＝たて、+Z＝肌の外向き。肌につく面（のりの面）は −Z。
   形の段：
   - attach(k)：肌にそった形（k＝0）。k＞0 は上から下りてくるとちゅう（平らに近く、浮いている）
   - peel(f,sg,al,R)：はがしているとちゅう。f＝はがれ目（X）、sg＝はがれ目の進む向き（+1／−1）。はがれた所は、はがれ目から半径 R で丸まり、角度 al で起きあがる
   - show(m,from)：裏返して見せる形（ゆるく反った板）へ、from（はがし終えた形）から m でうつる
   - setLen(L)：長さ（X の幅）をかえる（指でのばして貼る。2026-12-03 作者の希望：眉毛サロンのストリップのように、自分でのばして貼る）
   - setDry(t)：貼ってからの秒。ぬれた灰色がしみこみ、毛穴の所に点が浮き、ふちから内へ白くかわいていく（作者の希望：待っているあいだの変化が分かるように）
   文字は出さない。実在の商品の名前・形・絵は写していない */
export function createPack(THREE,o={}){
  let W=o.W||.045;
  const W0=o.W||.045,H=o.H||.022,DRY=o.dry||6,NX=o.NX||46,NY=o.NY||23,NV=NX*NY;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,k)=>a+(b-a)*k,ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
  /* 形：両はし（小鼻にかかる所）が広く、まんなか（鼻すじ・鼻先）が細い。はしは丸い。u・v は −1〜1 */
  const topE=u=>1-.34*Math.pow(Math.cos(Math.PI*u/2),2),botE=u=>-1+.36*Math.pow(Math.cos(Math.PI*u/2),2),endE=u=>{const a=Math.abs(u);return a<.76?1:Math.sqrt(Math.max(0,1-((a-.76)/.24)**2));};
  /* m＝ふちから内側へのゆとり（m） */
  function inside(X,Y,m=0){const u=X/(W/2-m),v=Y/(H/2-m);if(Math.abs(u)>=1)return false;const e=endE(u);return v<Math.min(topE(u),e)&&v>Math.max(botE(u),-e);}

  const geo=new THREE.PlaneGeometry(W0,H,NX-1,NY-1),pa=geo.attributes.position,X0=new Float32Array(NV),Y0=new Float32Array(NV),XB=new Float32Array(NV);
  for(let i=0;i<NV;i++){XB[i]=X0[i]=pa.getX(i);Y0[i]=pa.getY(i);}
  const hD=new Float32Array(NV),P=new Float32Array(NV*3),F0=new Float32Array(NV*3);   /* hD＝肌にそった高さ、P＝いまの形、F0＝はがし終えた形（見せる形へうつるときのもと） */

  /* --- 絵：白い不織布（細い繊維）に、小さな穴（通気の穴）の並び。ふちは切りぬいた形（透明な所は描かない alphaTest） --- */
  const CW=640,CH=Math.round(640*H/W0),base=document.createElement('canvas'),cv=document.createElement('canvas'),bump=document.createElement('canvas'),dirt=document.createElement('canvas');
  for(const c of [base,cv,bump,dirt]){c.width=CW;c.height=CH;}
  const toPx=(X,Y)=>[(X/W+.5)*CW,(.5-Y/H)*CH];
  {const g=base.getContext('2d'),b=bump.getContext('2d');let s=23;const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647;};
    g.fillStyle='#f5f2ec';g.fillRect(0,0,CW,CH);b.fillStyle='#808080';b.fillRect(0,0,CW,CH);
    for(let i=0;i<3400;i++){const x=rnd()*CW,y=rnd()*CH,a=rnd()*Math.PI,l=5+rnd()*16,c=rnd();g.strokeStyle=c<.55?`rgba(255,255,255,${.3+rnd()*.35})`:`rgba(210,204,194,${.1+rnd()*.18})`;g.lineWidth=.5+rnd()*.6;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+Math.cos(a+.5)*l*.5,y+Math.sin(a+.5)*l*.5,x+Math.cos(a)*l,y+Math.sin(a)*l);g.stroke();
      b.strokeStyle=`rgba(${c<.55?190:70},${c<.55?190:70},${c<.55?190:70},.22)`;b.lineWidth=1;b.beginPath();b.moveTo(x,y);b.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);b.stroke();}
    /* 小さな穴：ななめにずらした並び */
    const PX=CW/52;for(let j=0;j<CH/PX+1;j++)for(let i=0;i<CW/PX+1;i++){const x=i*PX+(j%2?PX/2:0),y=j*PX*.9;g.fillStyle='rgba(170,162,150,.28)';g.beginPath();g.arc(x,y,1.25,0,7);g.fill();
      const gr=b.createRadialGradient(x,y,0,x,y,2.6);gr.addColorStop(0,'rgba(20,20,20,.7)');gr.addColorStop(1,'rgba(20,20,20,0)');b.fillStyle=gr;b.fillRect(x-3,y-3,6,6);}
    /* 形に切りぬく（外は透明）。ふちは少しだけ濃く（切り口） */
    const path=new Path2D();const N=160;
    for(let k=0;k<=N;k++){const u=-1+2*k/N,v=Math.min(topE(u),endE(u));const [x,y]=toPx(u*W/2,v*H/2);k?path.lineTo(x,y):path.moveTo(x,y);}
    for(let k=N;k>=0;k--){const u=-1+2*k/N,v=Math.max(botE(u),-endE(u));const [x,y]=toPx(u*W/2,v*H/2);path.lineTo(x,y);}path.closePath();
    g.globalCompositeOperation='destination-in';g.fillStyle='#000';g.fill(path);g.globalCompositeOperation='source-over';
    g.strokeStyle='rgba(190,182,170,.55)';g.lineWidth=2.2;g.stroke(path);}
  /* おもて（外がわ）は白いまま。うら（のりの面）には、ついた角栓の皮脂のあとが残る。毛穴の板（肌の上に貼る絵）より手前に描く */
  const top=document.createElement('canvas');top.width=CW;top.height=CH;top.getContext('2d').drawImage(base,0,0);
  const texT=new THREE.CanvasTexture(top);texT.colorSpace=THREE.SRGBColorSpace;texT.anisotropy=4;
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const btex=new THREE.CanvasTexture(bump);
  const PO={polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-10};
  /* ぬれ・かわき：小さな絵（GW×GH）。ぬれた所の色の濃さと、つや（roughness の G） */
  const GW=128,GH=Math.round(128*H/W0),wetC=document.createElement('canvas'),rgC=document.createElement('canvas'),tmp=document.createElement('canvas'),dots=document.createElement('canvas');
  wetC.width=rgC.width=GW;wetC.height=rgC.height=GH;tmp.width=dots.width=CW;tmp.height=dots.height=CH;
  const wetD=wetC.getContext('2d').createImageData(GW,GH),rgD=rgC.getContext('2d').createImageData(GW,GH),ord=new Float32Array(GW*GH);
  const rgTex=new THREE.CanvasTexture(rgC);
  const mat=new THREE.MeshStandardMaterial(Object.assign({alphaTest:.5,map:texT,roughnessMap:rgTex,bumpMap:btex,bumpScale:1.1,roughness:1,metalness:0,side:THREE.FrontSide,envMapIntensity:.9},PO));
  const matB=new THREE.MeshStandardMaterial(Object.assign({alphaTest:.5,map:tex,bumpMap:btex,bumpScale:.6,roughness:.5,metalness:0,side:THREE.BackSide,envMapIntensity:1.1,color:new THREE.Color(.97,.95,.9)},PO));   /* のりの面：少しつやがあって、ほんのり黄みがかる */
  const mesh=new THREE.Mesh(geo,mat),meshB=new THREE.Mesh(geo,matB);for(const m of [mesh,meshB]){m.frustumCulled=false;m.renderOrder=3;}
  function compose(){const g=cv.getContext('2d');g.globalCompositeOperation='copy';g.drawImage(base,0,0);g.globalCompositeOperation='source-over';g.save();g.globalCompositeOperation='multiply';g.drawImage(dirt,0,0);g.restore();g.globalCompositeOperation='destination-in';g.drawImage(base,0,0);g.globalCompositeOperation='source-over';tex.needsUpdate=true;}
  /* 皮脂のあと：角栓がついた所に、うすい黄ばみ */
  function spot(X,Y,r){const g=dirt.getContext('2d'),[x,y]=toPx(X,Y),pr=Math.max(1.5,r/W*CW),R=pr*4+3,gr=g.createRadialGradient(x,y,0,x,y,R);gr.addColorStop(0,'rgba(214,186,128,.42)');gr.addColorStop(.6,'rgba(228,208,165,.16)');gr.addColorStop(1,'rgba(236,222,190,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,R,0,7);g.fill();}
  /* ぬれている（貼ったばかり）〜かわいた。ぬれているほど、少し暗く・つやがある */
  function setWet(w){mat.envMapIntensity=lerp(.85,1.35,w);mat.bumpScale=lerp(1.2,.5,w);}
  /* かわく順：ふちに近いほど先に。少しむらをつける（貼るたびに変わる） */
  let seed=7;
  function field(){let s=(seed=(seed*48271)%2147483647);const rnd=()=>{s=(s*16807)%2147483647;return s/2147483647;};const ph=[0,1,2,3,4,5].map(()=>rnd()*6.28),fr=[0,1,2].map(()=>.7+rnd()*.8);let dm=1e-6;
    for(let j=0;j<GH;j++)for(let i=0;i<GW;i++){const k=j*GW+i,X=((i+.5)/GW-.5)*W,Y=(.5-(j+.5)/GH)*H;if(!inside(X,Y)){ord[k]=-1;continue;}let m=0;while(m<H/2&&inside(X,Y,m+.00025))m+=.00025;ord[k]=m;if(m>dm)dm=m;}
    for(let j=0;j<GH;j++)for(let i=0;i<GW;i++){const k=j*GW+i;if(ord[k]<0)continue;const u=i/GW,v=j/GH,nz=.5+.25*Math.sin(u*9*fr[0]+ph[0]+Math.sin(v*7+ph[1]))+.25*Math.sin(v*11*fr[1]+ph[2]+u*5*fr[2]+Math.sin(u*13+ph[3]));ord[k]=clamp(Math.pow(ord[k]/dm,.8)*.78+nz*.26,0,1);}}
  /* 毛穴の所の点（しみこんで、浮いて見える）。list＝[[X,Y,r]...] */
  function soak(list){const g=dots.getContext('2d');g.clearRect(0,0,CW,CH);for(const q of list){const [x,y]=toPx(q[0],q[1]),r=clamp(q[2]/W*CW*1.6,1.6,4.2),gr=g.createRadialGradient(x,y,0,x,y,r*1.9);gr.addColorStop(0,'rgba(120,104,72,.75)');gr.addColorStop(.5,'rgba(140,124,92,.4)');gr.addColorStop(1,'rgba(150,136,110,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,r*1.9,0,7);g.fill();}}
  let lastP=-9,lastA=-9;
  function setDry(t){const a=ss(.15,1.3,t),p=clamp((t-1.2)/(DRY-1.6),0,1)*1.14-.06;if(Math.abs(p-lastP)<.004&&Math.abs(a-lastA)<.01)return;lastP=p;lastA=a;
    const wd=wetD.data,rd=rgD.data;let sw=0,n=0;
    for(let k=0;k<GW*GH;k++){const o=ord[k],w=o<0?0:ss(p-.05,p+.05,o),q=k*4;wd[q]=118;wd[q+1]=110;wd[q+2]=98;wd[q+3]=w*255;const r=Math.round(lerp(.86,.3,w)*255);rd[q]=rd[q+1]=rd[q+2]=r;rd[q+3]=255;if(o>=0){sw+=w;n++;}}
    wetC.getContext('2d').putImageData(wetD,0,0);rgC.getContext('2d').putImageData(rgD,0,0);rgTex.needsUpdate=true;
    const g=top.getContext('2d');g.globalCompositeOperation='copy';g.drawImage(base,0,0);g.globalCompositeOperation='source-atop';g.imageSmoothingEnabled=true;g.globalAlpha=.44;g.drawImage(wetC,0,0,CW,CH);g.globalAlpha=1;
    if(a>.01){const h=tmp.getContext('2d');h.globalCompositeOperation='copy';h.drawImage(dots,0,0);h.globalCompositeOperation='destination-in';h.drawImage(wetC,0,0,CW,CH);h.globalCompositeOperation='source-over';g.globalAlpha=a;g.drawImage(tmp,0,0);g.globalAlpha=1;}
    g.globalCompositeOperation='source-over';texT.needsUpdate=true;setWet(n?sw/n:0);T.wet=n?sw/n:0;}

  const g=new THREE.Group();g.add(mesh,meshB);g.visible=false;
  function commit(){for(let i=0;i<NV;i++)pa.setXYZ(i,P[i*3],P[i*3+1],P[i*3+2]);pa.needsUpdate=true;geo.computeVertexNormals();}
  /* 肌にそった高さを入れる。hAt(X,Y)＝その場所の肌の高さ（なければ null）。とれない所は、となりから埋める。gap＝肌とのすきま */
  function drape(hAt,gap=.00025,dep=null){const ok=new Uint8Array(NV);let hmax=-1e9;
    for(let i=0;i<NV;i++){const h=hAt(X0[i],Y0[i]);if(h!==null){hD[i]=h;ok[i]=1;if(h>hmax)hmax=h;}}
    if(hmax<-1e8)hmax=0;
    for(let pass=0;pass<80;pass++){let left=0;for(let y=0;y<NY;y++)for(let x=0;x<NX;x++){const i=y*NX+x;if(ok[i])continue;let s=0,n=0;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=NX||yy>=NY)continue;const j=yy*NX+xx;if(ok[j]===1){s+=hD[j];n++;}}if(n){hD[i]=s/n-.0004;ok[i]=2;}else left++;}
      for(let i=0;i<NV;i++)if(ok[i]===2)ok[i]=1;if(!left)break;}
    for(let i=0;i<NV;i++){if(!ok[i])hD[i]=hmax;const ax=Math.abs(X0[i]);hD[i]=Math.max(hD[i],hmax-(dep?dep(X0[i],Y0[i]):lerp(.006,.014,ss(.008*W/W0,.016*W/W0,ax))))+gap;}   /* 鼻の下（鼻の穴のほう）へたれさがらない。まんなか（鼻先の下）は、とくに浅く。dep(X,Y)＝その場所で、いちばん高い所からどこまで下がってよいか（貼る向きが自由になったので、main.js が場所で決める） */
    /* となりより大きく落ちこむ所（小鼻のつけ根のみぞなど）は、少しだけ橋わたし（パックはみぞの底までは入らない） */
    const t=hD.slice();for(let y=0;y<NY;y++)for(let x=0;x<NX;x++){let m=-1e9;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const xx=x+i,yy=y+j;if(xx>=0&&yy>=0&&xx<NX&&yy<NY)m=Math.max(m,t[yy*NX+xx]);}const k=y*NX+x;hD[k]=Math.max(t[k],m-.0007);}
    T.hmax=hmax+gap;return T;}
  /* 列ごとの肌の高さ（X の場所で） */
  function hRow(X,row){const fx=clamp((X/W+.5)*(NX-1),0,NX-1.001),ix=fx|0,u=fx-ix,a=row*NX+ix;return lerp(hD[a],hD[a+1],u);}
  const T={g,mesh,W,H,inside,setWet,setDry,soak,spot,drape,wet:0,
    setLen(L){W=L;T.W=L;for(let i=0;i<NV;i++)X0[i]=XB[i]*L/W0;lastP=-9;return T;},
    field(){field();lastP=-9;return T;},
    attach(k=0){for(let i=0;i<NV;i++){P[i*3]=X0[i];P[i*3+1]=Y0[i];P[i*3+2]=lerp(hD[i],T.hmax,k*k)+.008*k*k;}commit();return T;},
    peel(f,sg,al,R){for(let y=0;y<NY;y++){const hf=hRow(f,y);for(let x=0;x<NX;x++){const i=y*NX+x,X=X0[i],a=sg>0?f-X:X-f;let px=X,pz=hD[i];
        if(a>0){const ar=R*al;let dx,dz;if(a<ar){const ph=a/R;dx=R*Math.sin(ph);dz=R*(1-Math.cos(ph));}else{dx=R*Math.sin(al)+(a-ar)*Math.cos(al);dz=R*(1-Math.cos(al))+(a-ar)*Math.sin(al);}
          const bl=ss(0,.004,a);px=lerp(X,f-sg*dx,bl);pz=lerp(hD[i],hf+dz,bl)+dz*(1-bl);}
        P[i*3]=px;P[i*3+1]=Y0[i];P[i*3+2]=pz;}}commit();return T;},
    /* はがし終えた形をおぼえる（見せる形へうつるときのもと） */
    keep(){F0.set(P);return T;},
    /* 見せる形は、ページをめくったように左右が入れかわった板（のりの面が +Z）。はがし終えた形（めくれた形）から、そのままつながる */
    show(m){for(let i=0;i<NV;i++){const u=X0[i]/(W/2),v=Y0[i]/(H/2),z=-(.004*u*u+.0011*v*v+.0003*Math.sin(u*5.1+v*2.3));P[i*3]=lerp(F0[i*3],-X0[i],m);P[i*3+1]=lerp(F0[i*3+1],Y0[i],m);P[i*3+2]=lerp(F0[i*3+2],z,m);}commit();return T;},
    /* いまの形の上の点と向き（パックの中の座標）。outP・outN に入れる */
    sample(X,Y,outP,outN){const fx=clamp((X/W+.5)*(NX-1),0,NX-1.001),fy=clamp((.5-Y/H)*(NY-1),0,NY-1.001),ix=fx|0,iy=fy|0,ux=fx-ix,uy=fy-iy,a=iy*NX+ix,na=geo.attributes.normal.array;
      const w=[(1-ux)*(1-uy),ux*(1-uy),(1-ux)*uy,ux*uy],id=[a,a+1,a+NX,a+NX+1];let px=0,py=0,pz=0,nx=0,ny=0,nz=0;
      for(let k=0;k<4;k++){const j=id[k]*3;px+=P[j]*w[k];py+=P[j+1]*w[k];pz+=P[j+2]*w[k];nx+=na[j]*w[k];ny+=na[j+1]*w[k];nz+=na[j+2]*w[k];}
      outP.set(px,py,pz);if(outN){outN.set(nx,ny,nz);if(outN.lengthSq()<1e-12)outN.set(0,0,1);outN.normalize();}return outP;},
    hmax:0,
    /* 肌の高さを知らない平らな形（貼る前、指でのばしているあいだの見本） */
    flat(){hD.fill(0);T.hmax=0;return T;},
    clear(){const d=dirt.getContext('2d');d.fillStyle='#fff';d.fillRect(0,0,CW,CH);compose();},
    mark(list){for(const q of list)spot(q[0],q[1],q[2]);compose();}};
  for(let i=0;i<NV;i++)hD[i]=0;field();T.attach(0);T.clear();setDry(99);
  return T;
}
