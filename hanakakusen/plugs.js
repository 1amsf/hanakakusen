/* 角栓除去（技術試作1、2026-12-03）：毛穴ごとの角栓の実体
   - 置き場所：共通の頭の網の上（三角形の番号 tri と、その中の位置 u・v）。形をつまみで動かしても、同じ肌の点についていく。展開図の上の場所 uv も持つ（あとでオイル・パックの絵をのせるとき用）
   - 角栓：1本ずつ、根元が細く頭が太い管（12角形 × 10段＋丸い頭）。毛穴の中にある分は出口の輪にたたんであり、押し出されると中身（e＝外に出た割合）がのびる
   - 毛穴：肌のすぐ上に貼る小さな板（穴の暗さ・ふちの盛り上がり・赤み）。掛け算でのせるので、肌の光と影はそのまま残る
   - 肌が沈む・弾む（skin.js の press）と同じ式で、角栓の根元と毛穴の板も動かす（PRESS_GL。main.js が肌の式に入れる輪の形の沈みと同じもの）
   数字（太さ・長さ・色・硬さ）は、作者の参考動画（2026-12-03）と調べたものから Claude が決めた下書き */

/* 肌の沈みの式（skin.js の PRESS_N と同じ。uPrK＞0 のときは、プッシャーの輪の形：輪の下が沈み、輪のまんなかが少しふくらむ） */
export const PRM='5.5';
export const PRESS_PARS='uniform vec4 uPrC,uPrD;uniform float uPrK;';
export const pressGL=(p,n,soft)=>`vec3 prOff=vec3(0.);float prF=0.;if(uPrC.w>0.&&${soft}>0.){vec3 dq=${p}-uPrC.xyz;float R2=uPrC.w*uPrC.w,r2=dot(dq,dq)/R2;if(r2<9.){prF=(exp(-r2)-uPrK*exp(-r2*${PRM}))*${soft};prOff=-${n}*uPrD.w*prF+uPrD.xyz*prF;}}`;

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,k)=>a+(b-a)*k,ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
/* 肌を焼く式（skin.js の G）と同じ、ぼんやりした丸 */
const G=r=>r<.3?lerp(1,.72,r/.3):r<.6?lerp(.72,.27,(r-.3)/.3):r<.85?lerp(.27,.05,(r-.6)/.25):r<1?lerp(.05,0,(r-.85)/.15):0;

/* 鼻のどこか（もとの形の点 x,y → 鼻すじ・鼻先の重み、小鼻の重み）。skin.js の「鼻の黒ずみ」と同じ場所 */
/* 鼻の三角形ぜんぶ（鼻すじの上 〜 小鼻のいちばん下。両わきは、鼻とほおのさかい目の少し外まで）。上へ行くほど、まばら。
   2026-12-03 作者の感想：鼻すじ・鼻先・小鼻だけだと「逆さのT字」に見えた。本物は、鼻のわきや、小鼻と鼻すじの際にもある */
export function noseTri(x,y,dax=0){const t=clamp((-.004-y)/.04,0,1),hw=lerp(.0066,.0262+dax,Math.pow(t,1.15)),ax=Math.abs(x);
  return (1-ss(hw-.0035,hw+.0012,ax))*ss(-.002,-.012,y)*ss(-.0495,-.0455,y)*lerp(.4,1,ss(.12,.6,t));}   /* 下は小鼻のつけ根まで（鼻の下・上くちびるには置かない） */
export function noseW(x,y,dax=0){const b=Math.max(G(Math.hypot(x/.0098,(y+.031)/.021)),G(Math.hypot(x/.012,(y+.0405)/.009))),a=G(Math.hypot((Math.abs(x)-.0165-dax)/.0088,(y+.0405)/.0082));return [b,a];}

/* 小鼻の横（2026-12-04、作者の判断：毛穴の範囲を小鼻の横まで広げる）：小鼻のふち（ほおとの溝）から外へ、ほおのはじまりまで。
   鼻の毛穴の並び（placePores の1回目）はそのまま、2回目でここにだけ足す（区分 cheek）。鼻よりまばらで、細く短い角栓 */
export function cheekW(x,y,dax=0){const e=Math.hypot((Math.abs(x)-.0285-dax)/.0088,(y+.0435)/.0098);return (1-ss(.5,1,e))*ss(-.033,-.037,y);}

/* ===== ほかの人の鼻（2026-12-04、枝 hanakakusen-people。ご意見箱の「ほかの人・ほかの鼻」「角栓の種類」から） =====
   部長は {}（何も変えない。毛穴の番号・場所・角栓は前の版と同じ）。
   fit＝鼻の形の合わせ：noseTri・noseW・cheekW は部長・新卒の鼻の高さで作ってある。先輩は鼻の下半分が短い（鼻先 −36.5mm は同じ、鼻の穴 −44.7mm・鼻の下 −48mm。部長は −47.8・−51.4）ので、
        y0 より下を k 倍にのばしてから式に入れる（横幅は、肌と同じ dax＝小鼻の幅の差で合っている。3人の鼻とほおの溝は 部長 21.5・新卒 18.5・先輩 17.5mm）
   n・cheek＝毛穴の数（部長を1として）、zw＝区分ごとの置きやすさ、r・L・hard＝太さ・長さ・かたさの倍、ox＝黒い頭をのこす割合、big＝大物（片側の本数）
   mix＝角栓の種類（markKinds。毛穴を置く乱数とは別の乱数でえらぶ）：soft＝白くてやわらかい・長い／hair＝毛まじり（区分ごとの割合）、tip＝毛先が毛穴からのぞく長さの倍（0＝のぞかない）、
        keep＝1 なら毛まじりにしても角栓の太さ・色・黒い頭を変えない、bigSoft＝大物を「太くて長い白」にする、after＝大物のあとから白いのが出てくる割合 */

/* ===== 顔の面の上の点（平面の (x,y) → 3D）。涙の出る所（目のふち）を出すのに使う（2026-12-09） ===== */
export function faceSurface(T,pos){const I=T.index,BC=.003,fb=new Map();
  for(let t=0;t<I.length;t+=3){const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3;
    const ux2=pos[b]-pos[a],uy2=pos[b+1]-pos[a+1],uz2=pos[b+2]-pos[a+2],vx2=pos[c]-pos[a],vy2=pos[c+1]-pos[a+1],vz2=pos[c+2]-pos[a+2];
    const nx2=uy2*vz2-uz2*vy2,ny2=uz2*vx2-ux2*vz2,nz2=ux2*vy2-uy2*vx2,A2=Math.hypot(nx2,ny2,nz2)/2;if(A2<1e-10)continue;
    if(nz2/(2*A2)<.2)continue;
    const e={t,ax:pos[a],ay:pos[a+1],bx:pos[b],by:pos[b+1],cx:pos[c],cy:pos[c+1],z:(pos[a+2]+pos[b+2]+pos[c+2])/3};
    const x0=Math.min(e.ax,e.bx,e.cx),x1=Math.max(e.ax,e.bx,e.cx),y0=Math.min(e.ay,e.by,e.cy),y1=Math.max(e.ay,e.by,e.cy);
    for(let gx=Math.floor(x0/BC);gx<=Math.floor(x1/BC);gx++)for(let gy=Math.floor(y0/BC);gy<=Math.floor(y1/BC);gy++){const kk=gx+','+gy;if(!fb.has(kk))fb.set(kk,[]);fb.get(kk).push(e);}}
  return (px,py)=>{const l=fb.get(Math.floor(px/BC)+','+Math.floor(py/BC));if(!l)return null;let best=null;
    for(const e of l){const d=(e.by-e.cy)*(e.ax-e.cx)+(e.cx-e.bx)*(e.ay-e.cy);if(Math.abs(d)<1e-12)continue;
      const l1=((e.by-e.cy)*(px-e.cx)+(e.cx-e.bx)*(py-e.cy))/d,l2=((e.cy-e.ay)*(px-e.cx)+(e.ax-e.cx)*(py-e.cy))/d,l3=1-l1-l2;
      if(l1<0||l2<0||l3<0)continue;if(!best||e.z>best.z)best={e,l1,l2,l3};}
    if(!best)return null;const e=best.e,t=e.t;
    return {x:pos[I[t]*3]*best.l1+pos[I[t+1]*3]*best.l2+pos[I[t+2]*3]*best.l3,
            y:pos[I[t]*3+1]*best.l1+pos[I[t+1]*3+1]*best.l2+pos[I[t+2]*3+1]*best.l3,
            z:pos[I[t]*3+2]*best.l1+pos[I[t+1]*3+2]*best.l2+pos[I[t+2]*3+2]*best.l3};};
}

export const NOSES={
  boss:{face:{cheek:26,eye:14,chin:10,jaw:12}},
  shin:{n:.7,cheek:.6,hard:.72,ox:.3,big:1,face:{cheek:30,eye:22,chin:14,jaw:12},
    hairX:2,mix:{soft:{ala:.5,tip:.55,side:.42,bridge:.32,cheek:.3},hair:{ala:.1,tip:.08,side:.05,bridge:.03,cheek:.06},tip:1,bigSoft:1,after:1}},
  senpai:{fit:{y0:-.03,k:1.22},n:.34,cheek:.3,zw:{ala:1,tip:.62,side:.22,bridge:.1},r:.74,L:.7,hard:.9,ox:.22,big:0,face:{cheek:12,eye:6,chin:5,jaw:6},
    mix:{soft:{ala:.3,tip:.3,side:.2,bridge:.2,cheek:.2},sL:.55,sR:.82}},
  /* 専務（2026-12-08）：部長の頭につまみをかけた形（鼻が大きい）。部長より多く・太く・長く・かたく・黒い頭が多く・色がくすむ。大物は片側3本。
     oxUp＝黒くない頭を黒くする割合、dirt＝色のくすみ（0〜1）。どちらも tune の中だけ（部長・新卒・先輩は通らない）。数字は Claude の下書き */
  senmu:{n:1.15,n150:1.0,hairX:2.5,cheek:1.6,face:{cheek:34,eye:18,chin:14,jaw:16},zw:{ala:1,tip:1,side:1,bridge:.9},r:1.14,L:1.2,hard:1.12,oxUp:.4,dirt:.38,big:3,
    mix:{hair:{ala:.09,tip:.07,side:.05,bridge:.03,cheek:.05},keep:1,tip:.5,after:1},
    /* 新しい種類（2026-12-08、段階2）：long＝すごく長い（2〜3cm）、hard＝硬くてゴリゴリ、deep＝深く埋まっている。markNew がえらぶ（区分ごとの割合、longMax＝長いのの本数の上限） */
    nk:{long:{ala:.06,tip:.04},longMax:4,hard:{ala:.12,tip:.12,side:.1,bridge:.08,cheek:.06},deep:{ala:.09,tip:.09,side:.08,bridge:.05,cheek:.05}}},
  /* 社長（2026-12-09、追加）：専務より上の人。鼻はいちばん大きく・角栓はいちばん多い。ニキビ（ほお・あご・おでこ）も多い */
  shacho:{n:1.45,n150:1.05,hairX:3,cheek:2,zw:{ala:1,tip:1,side:1,bridge:1},r:1.24,L:1.3,hard:1.2,oxUp:.5,dirt:.5,big:4,face:{cheek:44,eye:26,chin:18,jaw:20},
    mix:{hair:{ala:.11,tip:.09,side:.06,bridge:.04,cheek:.06},keep:1,tip:.6,after:1,bigSoft:0},
    nk:{long:{ala:.07,tip:.05},longMax:5,hard:{ala:.13,tip:.13,side:.11,bridge:.09,cheek:.07},deep:{ala:.1,tip:.1,side:.09,bridge:.06,cheek:.06}}}};
/* 部長にも新しい種類を少しまぜる案（作者が見て決める。#mix を付けたときだけ）：毛まじりを少し（押す前の見た目は変えない）、大物のあとから白いのが出る */
export const BOSS_MIX={hair:{ala:.07,tip:.06,side:.03},keep:1,tip:0,after:1,fix:420,hairX:2,
  /* 部長にも新しい種類を少し（2026-12-08）：硬いのだけ。keep＝押す前の見た目を変えない。
     長い角栓は、外に出ている長さを同じにしても、頭の曲がり方が全体の長さで変わり、押す前の絵が数画素ちがった。埋まった角栓は影が出る。なので部長には入れない */
  nk:{hard:{ala:.04,tip:.04,side:.03},keep:1}};   /* fix＝毛まじりの数を、密度で増やさない（毛穴がこの数より多いときは割合を下げる。密度50で約13本のまま） */
const fitY=f=>f?(y=>y<f.y0?f.y0+(y-f.y0)*f.k:y):null;
/* 人ごとの角栓のちがい（部長では呼ばない） */
function tune(p,F,rnd){p.r*=F.r||1;p.L*=F.L||1;p.hard=clamp(p.hard*(F.hard||1),.04,.95);
  if(F.ox!=null&&p.ox>.4&&rnd()>F.ox){p.ox=rnd(0,.2);p.e0=rnd(.00004,.00012)/p.L;}
  if(F.r||F.L)p.e0=Math.min(p.e0*(1/(F.L||1)),.2);
  if(F.oxUp&&p.ox<=.4&&rnd()<F.oxUp){p.ox=rnd(.5,.95);p.e0=rnd(.00001,.00004)/p.L;}   /* 専務：黒い頭をふやす */
  if(F.dirt){const k=F.dirt*rnd(.35,1);p.col=[p.col[0]*(1-.18*k),p.col[1]*(1-.3*k),p.col[2]*(1-.5*k)];}}   /* 専務：色を黄土色の側へくすませる */

/* ===== ニキビ（2026-12-09、追加）=====
   肌の焼き（common/head/skin.js の troubleCanvas）が描く「赤くふくらんだ所＋白い先」と、同じ場所・同じ大きさで置く 3D のニキビ（白い膿の頭）。
   焼きの乱数（0xAC4E）と Z・at() をそのまま写してあるので、絵の赤いふくらみの真ん中に、押すと膿が出る頭がのる。
   場所のつまみ＝acneZ（0 顔ぜんぶ・1 おでこ・2 ほお・3 あご）、大きさ＝acneS。どちらも skin.js と同じ意味 */
const ACNE_Z=[[.038,-.0348,.014,.013,2.4],[.036,-.0522,.010,.007,1.2],[.050,-.0180,.008,.007,1.0]];   /* ニキビの出る所。既定のカメラ（鼻のアップ）に入る範囲に置く（2026-12-09） */   /* skin.js の troubleCanvas と同じ表 */
const ACNE_ZK=[null,[3,0,0,0,0,1.2],[0,0,1,2,1,0],[0,2.5,2.5,0,0,0]];
export function acneSpots(K){const k=K||{},n=Math.max(0,Math.round(k.acne||0));if(!n)return [];
  const ZK=ACNE_ZK[k.acneZ|0],Z=ACNE_Z.map((z,i)=>ZK?[z[0],z[1],z[2],z[3],ZK[i]]:z),ZW=Z.reduce((a,z)=>a+z[4],0),SZ=k.acneS||1;
  let sd=0xAC4E;const rr=(a,b)=>{sd=(sd*1664525+1013904223)>>>0;const r=sd/4294967296;return a===undefined?r:a+(b-a)*r;};
  const at=()=>{let w=rr()*ZW,z=Z.find(q=>q[4]>0);for(const q of Z){if(q[4]<=0)continue;if((w-=q[4])<=0){z=q;break;}}const sg=z[0]===0?1:rr()<.5?-1:1,a=rr()*Math.PI*2,kk=Math.sqrt(rr());return [(z[0]+Math.cos(a)*z[2]*kk)*sg,z[1]+Math.sin(a)*z[3]*kk];};
  const out=[];
  for(let i=0;i<n;i++){const [x,y]=at(),big=rr();
    const r1=rr(.0016,.0028)*(.8+.5*big)*SZ;rr(.45,.75);
    const r2=rr(.0008,.0013)*(.8+.4*big)*SZ;rr(.45,.8);
    let r3=0;if(rr()<.35){r3=rr(.00028,.0004)*SZ;rr(.6,.9);}
    out.push({x,y,r:Math.max(r1,.0016*SZ),head:r3||r2*.9,big});}
  for(let i=0;i<Math.round(n*.6);i++){at();rr(.0012,.002)*SZ;rr(.18,.3);}   /* 治りかけ（平らな赤いあと）＝焼きと同じ乱数の進み方 */
  return out;}
/* 顔のどこに黒ずみ・白い角栓を足すか（2026-12-09、追加。ニキビの出やすい所＝ほお・あご・おでこ）。xy は顔の正面の平面（m）、rx・ry は広がり */
export const FACE_ZONES=[
  {z:'cheek',x:.038,y:-.032,rx:.014,ry:.013},
  {z:'jaw',  x:.036,y:-.050,rx:.010,ry:.007},
  {z:'eye',  x:.050,y:-.018,rx:.008,ry:.007}];

/* ===== 毛穴を置く（決まった乱数。同じ人なら、いつも同じ場所） ===== */
/* dens（技術試作5、作者の希望で「毛穴の密度」のつまみ）：0.5＝今までと同じ並び（360個）。小さいほどまばら、大きいほど毛穴どうしの間をつめて数をふやす（いちばんで約2倍） */
export function placePores(T,pos,nrm,{dax=0,nostril=null,seed=0x4B414B,max=360,dens=.5,cheek=70,nose=null,mix=null,tn=null,acne=null,base=null,yk=1}={}){
  const F=nose&&Object.keys(nose).length?nose:null,fy=fitY(F&&F.fit);if(F){const nn=F.n150!=null&&dens>.5?(F.n||1)+(F.n150-(F.n||1))*Math.min(1,(dens-.5)):(F.n||1),cr=nn/(F.n||1);max=Math.round(max*nn);cheek=cheek*(F.cheek==null?1:F.cheek)*cr;}   /* n150：密度150のときの数（専務は重くなりすぎないように、密度50より上で数をへらしていく） */   /* 部長（F＝null）は、下の式・乱数の使い方が前の版と同じ */
  const DF=dens<.5?lerp(1.55,1,dens*2):dens<=1?lerp(1,.72,(dens-.5)*2):lerp(.72,.6,Math.min(1,(dens-1)*2));   /* 2026-12-04：上限を 1.5（つまみ 150）に。1〜1.5 は毛穴どうしの間を .72→.6 にゆっくりつめる */if(DF!==1)max=Math.round(max/(DF*DF));const ITS=DF<1?60000:20000;
  let sd=seed>>>0;const rnd=(a,b)=>{sd=(sd*1664525+1013904223)>>>0;const r=sd/4294967296;return a===undefined?r:a+(b-a)*r;};
  const I=T.index,tris=[],cum=[];let area=0;
  for(let t=0;t<I.length;t+=3){const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3,cx=(pos[a]+pos[b]+pos[c])/3,cy=(pos[a+1]+pos[b+1]+pos[c+1])/3,cz=(pos[a+2]+pos[b+2]+pos[c+2])/3;
    if(cz<.058||Math.abs(cx)>.034||cy>.0||cy<-.056)continue;const cm=fy?fy(cy):cy,[wb,wa]=noseW(cx,cm,dax),wt=Math.max(Math.min(1,wb+wa),noseTri(cx,cm,dax));if(wt<.06)continue;
    const ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2],vx=pos[c]-pos[a],vy=pos[c+1]-pos[a+1],vz=pos[c+2]-pos[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,A=Math.hypot(nx,ny,nz)/2;if(A<1e-12)continue;
    if(ny/(2*A)<-.72)continue;   /* 鼻の下の面（鼻の穴のまわり・鼻柱）には置かない */
    area+=A*wt;tris.push(t);cum.push(area);}
  const pores=[],cell=.0012,grid=new Map(),key=(x,y,z)=>Math.floor(x/cell)+','+Math.floor(y/cell)+','+Math.floor(z/cell);
  const near=(x,y,z,d)=>{const cx=Math.floor(x/cell),cy=Math.floor(y/cell),cz=Math.floor(z/cell),R=Math.ceil(d/cell);for(let i=-R;i<=R;i++)for(let j=-R;j<=R;j++)for(let k=-R;k<=R;k++){const l=grid.get((cx+i)+','+(cy+j)+','+(cz+k));if(l)for(const q of l)if(Math.hypot(q.x-x,q.y-y,q.z-z)<d)return true;}return false;};
  for(let it=0;it<ITS&&pores.length<max;it++){
    /* 面積と鼻の重みに合わせて三角形をえらぶ */
    const r=rnd()*area;let lo=0,hi=cum.length-1;while(lo<hi){const m=(lo+hi)>>1;if(cum[m]<r)lo=m+1;else hi=m;}
    const t=tris[lo];let u=rnd(),v=rnd();if(u+v>1){u=1-u;v=1-v;}const w=1-u-v,a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3;
    const x=pos[a]*w+pos[b]*u+pos[c]*v,y=pos[a+1]*w+pos[b+1]*u+pos[c+1]*v,z=pos[a+2]*w+pos[b+2]*u+pos[c+2]*v;
    const ym=fy?fy(y):y,[wb,wa]=noseW(x,ym,dax),ww=Math.max(Math.min(1,wb+wa),noseTri(x,ym,dax));if(rnd()>Math.pow(ww,.7))continue;
    if(nostril){const e=Math.hypot((Math.abs(x)-nostril.c[0])/(nostril.r[0]*1.5),(y-nostril.c[1])/(nostril.r[1]*1.6),(z-nostril.c[2])/(nostril.r[2]*1.5));if(e<1)continue;}
    /* 区分：小鼻／鼻先／鼻すじ（まんなかの峰）／鼻のわき（峰と小鼻・ほおのあいだ） */
    const zone=wa>.12&&wa>wb*.85?'ala':(ym<-.0335&&Math.abs(x)<.0125?'tip':(Math.abs(x)<.0062?'bridge':'side'));if(F&&F.zw&&rnd()>(F.zw[zone]==null?1:F.zw[zone]))continue;
    const dmin=zone==='bridge'?lerp(.0024,.00165,ww):zone==='side'?lerp(.0021,.00142,ww):lerp(.0019,.00128,ww);if(near(x,y,z,dmin*DF))continue;
    const k=key(x,y,z);if(!grid.has(k))grid.set(k,[]);
    /* 1本ずつのちがい。小鼻＝太く長く、先が黒いものが多い／鼻先＝中くらい、白〜黄色／鼻すじ＝細く短く、やわらかい */
    const big=rnd(),Z=zone==='ala'?{r:[.0002,.0004],L:[.0022,.0046],ox:.58,hd:[.4,.95]}:zone==='tip'?{r:[.00017,.00034],L:[.0016,.0037],ox:.42,hd:[.2,.85]}:zone==='side'?{r:[.00014,.00029],L:[.0011,.003],ox:.3,hd:[.12,.7]}:{r:[.00012,.00023],L:[.0009,.0024],ox:.15,hd:[.08,.6]};
    const hard=rnd(Z.hd[0],Z.hd[1]),ox=rnd()<Z.ox?rnd(.45,1):rnd(0,.22),yel=rnd();
    const p={i:pores.length,tri:t,u,v,x,y,z,zone,w:ww,
      r:lerp(Z.r[0],Z.r[1],big*big*big*.7+big*.3),L:lerp(Z.L[0],Z.L[1],rnd())*(.75+.5*big),hard,ox,
      /* 色：白っぽいクリーム 〜 黄色 〜 少し緑がかった黄色（参考動画で、鼻から出た角栓は黄緑がかったクリーム色だった） */
      col:[lerp(.95,.9,yel),lerp(.9,.8,yel)+rnd(-.02,.02),lerp(.76,.5,yel)+rnd(-.04,.04)],
      e0:0,seed:rnd(),kap:rnd(240,760),ang:rnd(-2.4,2.4),weak:(1-hard)*rnd()>.42?rnd(.38,.78):0};
    p.e0=(ox>.4?rnd(.00001,.00004):rnd(.00004,.00012))/p.L;   /* はじめから外に出ている長さ：黒い頭は肌とほぼ同じ高さ、白い頭は少し盛り上がる */
    if(F)tune(p,F,rnd);
    grid.get(k).push(p);pores.push(p);}
  /* 2回目：小鼻の横。三角形のえらび方・置き方は1回目と同じ。鼻の毛穴と近すぎる所には置かない（同じ grid） */
  if(cheek>0){const cmax=pores.length+Math.round(cheek/(DF*DF)),ct=[],cc=[];let ca=0;
    for(let t=0;t<I.length;t+=3){const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3,cx=(pos[a]+pos[b]+pos[c])/3,cy=(pos[a+1]+pos[b+1]+pos[c+1])/3,cz=(pos[a+2]+pos[b+2]+pos[c+2])/3;
      if(cz<.058||Math.abs(cx)>.042||cy>-.03||cy<-.056)continue;const wt=cheekW(cx,fy?fy(cy):cy,dax);if(wt<.06)continue;
      const ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2],vx=pos[c]-pos[a],vy=pos[c+1]-pos[a+1],vz=pos[c+2]-pos[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,A=Math.hypot(nx,ny,nz)/2;if(A<1e-12)continue;
      if(ny/(2*A)<-.72)continue;ca+=A*wt;ct.push(t);cc.push(ca);}
    for(let it=0;it<ITS&&ct.length&&pores.length<cmax;it++){
      const r=rnd()*ca;let lo=0,hi=cc.length-1;while(lo<hi){const m=(lo+hi)>>1;if(cc[m]<r)lo=m+1;else hi=m;}
      const t=ct[lo];let u=rnd(),v=rnd();if(u+v>1){u=1-u;v=1-v;}const w=1-u-v,a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3;
      const x=pos[a]*w+pos[b]*u+pos[c]*v,y=pos[a+1]*w+pos[b+1]*u+pos[c+1]*v,z=pos[a+2]*w+pos[b+2]*u+pos[c+2]*v;
      const ww=cheekW(x,fy?fy(y):y,dax);if(rnd()>Math.pow(ww,.7))continue;
      if(near(x,y,z,lerp(.0027,.0019,ww)*DF))continue;
      const k=key(x,y,z);if(!grid.has(k))grid.set(k,[]);
      const big=rnd(),hard=rnd(.1,.62),ox=rnd()<.34?rnd(.45,1):rnd(0,.22),yel=rnd();
      const p={i:pores.length,tri:t,u,v,x,y,z,zone:'cheek',w:ww,
        r:lerp(.00012,.00025,big*big*big*.7+big*.3),L:lerp(.0008,.0023,rnd())*(.75+.5*big),hard,ox,
        col:[lerp(.95,.9,yel),lerp(.9,.8,yel)+rnd(-.02,.02),lerp(.76,.5,yel)+rnd(-.04,.04)],
        e0:0,seed:rnd(),kap:rnd(240,760),ang:rnd(-2.4,2.4),weak:(1-hard)*rnd()>.42?rnd(.38,.78):0};
      p.e0=(ox>.4?rnd(.00001,.00004):rnd(.00004,.00012))/p.L;
      if(F)tune(p,F,rnd);
      grid.get(k).push(p);pores.push(p);}}
  /* ===== ほお・あご・おでこ（2026-12-09、追加。作者の希望「もっと多くの所に粉刺・黒ずみ」）=====
     鼻と同じ「顔の正面の平面の場所」で決めて、顔の面（正面を向いた三角形）にのせる。surf(x,y)＝その平面の点の下にある、いちばん手前の面 */
  const BP=pos;   /* 肌の絵（しみ・ニキビ）は、いまの形の position で引かれる（skin.js の q=vec2(vP.x,vP.y<0?vP.y/uYK:vP.y)） */
  const BC=.003,fb=new Map(),fb2=new Map();
  for(let t=0;t<I.length;t+=3){const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3;
    const ux2=BP[b]-BP[a],uy2=BP[b+1]-BP[a+1],uz2=BP[b+2]-BP[a+2],vx2=BP[c]-BP[a],vy2=BP[c+1]-BP[a+1],vz2=BP[c+2]-BP[a+2];
    const nx2=uy2*vz2-uz2*vy2,ny2=uz2*vx2-ux2*vz2,nz2=ux2*vy2-uy2*vx2,A2=Math.hypot(nx2,ny2,nz2)/2;if(A2<1e-10)continue;
    const nz=nz2/(2*A2),zc=(BP[a+2]+BP[b+2]+BP[c+2])/3;
    const front=nz>=.30&&zc>=.02,loose=nz>=.02&&zc>=-.01;   /* ゆるい方＝ほおの横・あごの下の、ななめを向いた面（ニキビは、そこにも出る） */
    if(!front&&!loose)continue;
    const e={t,ax:BP[a],ay:BP[a+1],bx:BP[b],by:BP[b+1],cx:BP[c],cy:BP[c+1],z:zc};
    const x0=Math.min(e.ax,e.bx,e.cx),x1=Math.max(e.ax,e.bx,e.cx),y0=Math.min(e.ay,e.by,e.cy),y1=Math.max(e.ay,e.by,e.cy);
    for(let gx=Math.floor(x0/BC);gx<=Math.floor(x1/BC);gx++)for(let gy=Math.floor(y0/BC);gy<=Math.floor(y1/BC);gy++){const kk=gx+','+gy;
      if(front){if(!fb.has(kk))fb.set(kk,[]);fb.get(kk).push(e);}
      if(!loose)continue;if(!fb2.has(kk))fb2.set(kk,[]);fb2.get(kk).push(e);}}
  const pick=(map,px,py)=>{const l=map.get(Math.floor(px/BC)+','+Math.floor(py/BC));if(!l)return null;let best=null;
    for(const e of l){const d=(e.by-e.cy)*(e.ax-e.cx)+(e.cx-e.bx)*(e.ay-e.cy);if(Math.abs(d)<1e-12)continue;
      const l1=((e.by-e.cy)*(px-e.cx)+(e.cx-e.bx)*(py-e.cy))/d,l2=((e.cy-e.ay)*(px-e.cx)+(e.ax-e.cx)*(py-e.cy))/d,l3=1-l1-l2;
      if(l1<0||l2<0||l3<0)continue;if(!best||e.z>best.z)best={e,l1,l2,l3};}
    return best;};
  const surf=(px,py,loose)=>loose?(pick(fb2,px,py)||pick(fb,px,py)):pick(fb,px,py);   /* ニキビ（loose）は、ななめを向いた面にも置く */
  const at2=(sx,sy,loose)=>{let h=surf(sx,sy,loose);if(!h){const R=[.0006,.0012,.0018,.0025,.0032,.0042];   /* 面が無いときは、近くの面をさがす（焼いた赤いふくらみの中におさまる） */
      for(const rr2 of R){for(let i=0;i<8&&!h;i++){const a=i*Math.PI/4;h=surf(sx+Math.cos(a)*rr2,sy+Math.sin(a)*rr2,loose);}if(h)break;}}
    if(!h)return null;const t=h.e.t,a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3,l1=h.l1,l2=h.l2,l3=h.l3;
    return {t,u:l2,v:l3,x:pos[a]*l1+pos[b]*l2+pos[c]*l3,y:pos[a+1]*l1+pos[b+1]*l2+pos[c+1]*l3,z:pos[a+2]*l1+pos[b+2]*l2+pos[c+2]*l3};};
  const lipZone=(x,y)=>Math.abs(x)<.030&&y>-.086&&y<-.070;   /* くちびる・鼻の下には置かない */
  const mk=(g2,zone,r0,L0,hard0,ox0,col0,barn)=>{const p={i:pores.length,tri:g2.t,u:g2.u,v:g2.v,x:g2.x,y:g2.y,z:g2.z,zone,w:1,r:r0,L:L0,hard:hard0,ox:ox0,col:col0,e0:0,seed:rnd(),kap:rnd(240,760),ang:rnd(-2.4,2.4),weak:0};
    if(barn)p.acne=1;p.e0=barn?rnd(.09,.14):((ox0>.4?rnd(.00001,.00004):rnd(.00004,.00012))/p.L);   /* ニキビの e0 は「長さの割合」（そのまま）。ほかの角栓は m で決めて割る */
    const kk=key(p.x,p.y,p.z);if(!grid.has(kk))grid.set(kk,[]);grid.get(kk).push(p);pores.push(p);return p;};
  /* ニキビ（白い膿の頭）：肌に焼いた赤いふくらみと同じ場所 */
  if(acne&&acne.length){for(const sp of acne){const ay=sp.y<0?sp.y*yk:sp.y;const g2=at2(sp.x,ay,true);if(!g2)continue;   /* 肌の絵は、顔の下半分を yk 倍に縮めた所（skin.js の q.y）で描かれる */
      const q=mk(g2,'acne',clamp(sp.r*.45,.00034,.00068),clamp(sp.r*.45,.00034,.00068)*3.2,.12,0,[1,.94,.55],1);   /* 2026-12-09：形は角栓（粉刺）と同じ細長い管＋丸い頭。色だけ黄色（膿） */if(q)q.ar=sp.r;   /* 2026-12-09：膿の粒が押し出されて見えるように、長さをもたせる */}}
  const FP=(F&&F.face)||(nose&&nose.face)||null;
  if(FP){const sc=dens<.5?lerp(1.35,1,dens*2):lerp(1,.82,Math.min(1,(dens-.5)*2));
    for(const Z of FACE_ZONES){const N0=Math.round((FP[Z.z]||0)*sc),dmin=lerp(.0024,.0015,1);let made=0;
      for(let it=0;it<N0*16&&made<N0;it++){const sg=rnd()<.5?-1:1,aa=rnd()*Math.PI*2,qq=Math.sqrt(rnd());
        const sx=(Z.x+Math.cos(aa)*Z.rx*qq)*sg,sy=Z.y+Math.sin(aa)*Z.ry*qq;
        if(lipZone(sx,sy))continue;const g2=at2(sx,sy);if(!g2)continue;
        if(nostril){const ee=Math.hypot((Math.abs(g2.x)-nostril.c[0])/(nostril.r[0]*1.5),(g2.y-nostril.c[1])/(nostril.r[1]*1.6),(g2.z-nostril.c[2])/(nostril.r[2]*1.5));if(ee<1)continue;}
        if(near(g2.x,g2.y,g2.z,dmin*DF))continue;
        const big=rnd(),yel=rnd(),zr=Z.z;
        const rr0=lerp(.00011,.00022,big*big*.7+big*.3),LL=lerp(.0008,.0021,rnd())*(.75+.5*big);
        const hd=rnd(.15,.55),ox=rnd()<.3?rnd(.45,1):rnd(0,.2);
        const p=mk(g2,zr,rr0,LL,hd,ox,[lerp(.95,.9,yel),lerp(.9,.8,yel)+rnd(-.02,.02),lerp(.76,.5,yel)+rnd(-.04,.04)],0);
        if(F)tune(p,F,rnd);made++;}}}
  markBig(pores,F&&F.big!=null?F.big:2,seed===0x4B414B?0xB16B16:((seed^0x9E3779B9)>>>0));
  const mx=mix||(F&&F.mix);if(mx)markKinds(pores,mx,((seed^0x51ED270B)>>>0)||1);
  let nk=(F&&F.nk)||(mix&&mix.nk);if(tn&&tnOn(tn.nk))nk=nkScale(nk,tn.nk/.5);if(nk)markNew(pores,nk,((seed^0x6EE71A2B)>>>0)||1);
  {const hm=mx||{keep:1,tip:.6},hx=(F&&F.hairX!=null)?F.hairX:mix&&mix.hairX!=null?mix.hairX:1,v=tn&&tn.hair!=null?tn.hair:.5;if(hx!==1||Math.abs(v-.5)>.004)hairPass(pores,hm,hx,v,((seed^0x7A11B0C3)>>>0)||1);}
  if(tn)tuneAll(pores,tn,((seed^0x2B3C4D5E)>>>0)||1);   /* 新しい種類は、さらに別の乱数で（今までの種類・大物・毛穴の番号と場所は変えない） */
  return pores;
}
/* ===== 角栓の種類（2026-12-04、ご意見箱「白っぽいのがにゅっと」「毛がついてくる」「長いのが最後に白い膿のようににゅるにゅる」「ぶりぶり」から） =====
   毛穴を置く乱数とは別の乱数でえらぶ（毛穴の番号と場所は変えない）。
   soft＝白くてやわらかい：細くて長い（4.5〜9mm）、黒い頭はほとんどない、弱い力でにゅるっと出る、途中で折れない、出てくると弧をえがいてたれる
   hair＝毛まじり：角栓の中をうぶ毛が通っている。毛は角栓より長く、角栓が抜けると、根元の白いふくろ（毛根）ごと抜けてくる
   after＝あとから出る白：大物が抜けたあと、同じ毛穴から白くてやわらかいのが、もう1本出てくる */
const softSpec=(rnd,zone,thick)=>{const zl=zone==='ala'||zone==='tip'?1:.72,L=thick?rnd(.0105,.0145):rnd(.0045,.0092)*zl;
  return {kind:'soft',r:thick?rnd(.00036,.00048):rnd(.00013,.00027),L,hard:rnd(.03,.18),ox:rnd()<.1?rnd(.25,.42):rnd(0,.08),weak:0,kap:rnd(1.7,2.8)/L,col:[.97,.95,.9],e0:rnd(.00005,.00013)/L,seed:rnd()};};
export function markKinds(pores,mix,kseed){let sd=kseed>>>0;const rnd=(a=0,b=1)=>{sd=(sd*1664525+1013904223)>>>0;return a+(b-a)*sd/4294967296;};
  const hk=mix.fix?Math.min(1,mix.fix/pores.length):1;
  for(const p of pores){
    if(p.acne)continue;
    if(p.big){if(mix.bigSoft){const big=p.big;Object.assign(p,softSpec(rnd,p.zone,true));p.big=big;}   /* 太くて長い白（ぶりぶり）。大物の印はのこす（プッシャー・パックで重い） */
      if(mix.after&&rnd()<mix.after){const a=softSpec(rnd,p.zone,false);a.L=rnd(.006,.0105);a.kap=rnd(1.7,2.8)/a.L;a.r=clamp(p.r*rnd(.5,.65),.00016,.00032);a.e0=.00008/a.L;p.after=a;}continue;}
    const zs=mix.soft&&mix.soft[p.zone]||0,zh=(mix.hair&&mix.hair[p.zone]||0)*hk,u=rnd();
    if(u<zs){Object.assign(p,softSpec(rnd,p.zone,false));if(mix.sL||mix.sR){p.L*=mix.sL||1;p.r*=mix.sR||1;p.kap/=mix.sL||1;p.e0/=mix.sL||1;}}   /* sL・sR＝白い角栓の長さ・太さの倍（先輩は短く細く） */
    else if(u<zs+zh)hairSpec(p,mix,rnd);}
  return pores;}
function hairSpec(p,mix,rnd){p.kind='hair';const tp=mix.tip==null?1:mix.tip,n=rnd()<.4?2:1;p.hair=[];
  for(let j=0;j<n;j++)p.hair.push({a:rnd(0,6.283),tip:rnd(.0014,.0032)*tp*(j?.6:1),tail:rnd(.0014,.003)*(j?.7:1),r:rnd(.000045,.00006),o:rnd(.1,.4),dark:rnd()});   /* 太さは本物のうぶ毛の2倍ほど（スマホの1画素＝約0.13mm で見えるように） */
  if(!mix.keep){p.hard=Math.max(p.hard,rnd(.45,.7));p.ox=Math.max(p.ox,rnd(.5,.9));p.r=Math.max(p.r,.00022);p.weak=0;p.e0=rnd(.00001,.00004)/p.L;}}
/* 毛まじりをふやす（2026-12-08 夜、作者の「毛まじりは人気なので、もっとふやしていい。調整でもいじれると面白い」から）。
   markKinds で決まった毛まじりはそのまま、別の乱数で、ふつうの毛穴を毛まじりに足す（hx＝区分ごとに、いまの数の何倍にするか。調整の「毛まじり」v で 0〜）。
   v＝0 で毛まじりなし、.5 で hx 倍（標準）、1 で hx×2.5 倍＋HAIR_ADD（毛まじりのないお客さまにも出る） */
const HAIR_ADD={ala:.08,tip:.07,side:.05,bridge:.03,cheek:.05};
function hairPass(pores,mix,hx,v,ts){let sd=ts>>>0;const rnd=(a=0,b=1)=>{sd=(sd*1664525+1013904223)>>>0;return a+(b-a)*sd/4294967296;};
  if(v<.004){for(const p of pores)if(p.kind==='hair'){p.kind=null;p.hair=null;}return;}
  const m=v<=.5?hx*v/.5:hx*(1+(v-.5)/.5*1.5),add=v>.5?(v-.5)/.5:0,Z={};
  for(const p of pores){if(p.acne)continue;const z=Z[p.zone]||(Z[p.zone]={n:0,h:0,c:[]});z.n++;if(p.kind==='hair')z.h++;else if(!p.kind&&!p.big&&!p.after)z.c.push(p);}
  for(const k in Z){const z=Z[k],want=Math.min(z.h+z.c.length,Math.round(z.h*m+z.n*(HAIR_ADD[k]||0)*add));
    if(want<z.h){let d=z.h-want;for(const p of pores)if(d>0&&p.zone===k&&p.kind==='hair'&&rnd()<.5+.5*(d/z.h)){p.kind=null;p.hair=null;d--;}continue;}
    let d=want-z.h;const c=z.c;for(let i=c.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[c[i],c[j]]=[c[j],c[i]];}
    for(let i=0;i<d&&i<c.length;i++)hairSpec(c[i],mix,rnd);}}
/* ===== 新しい角栓の種類（2026-12-08、段階2。ご意見箱「もっと長く・硬く・ほじらないと抜けない」から） =====
   long＝すごく長い：2〜3cm。大物の延長（big も立てる＝ピンセット・ヘラ・吸引器・パックで大物あつかい）。弱い所が2つあり、速く出すと途中で折れる
   hard＝硬くてゴリゴリ：q.lo（ゆるみ 0〜1）が1になるまで動かない。押す・引く・ヘラを往復させるたびに 1/3 ずつゆるむ（1回の当てで lim まで）。ゆるむたびにゴリッ（gori）
   deep＝深く埋まっている：q.dp（埋まり 1〜0）。皮膚の下に黒っぽい影（毛穴の板の jF）。押しつづけると dp が減り、0 で頭が出てくる（emerge）。はなすと少しずつ沈みもどる
   keep＝押す前の見た目を変えない（部長用）：外に出ている長さ（e0×L）・太さ・色・黒い頭はそのまま */
const DEEP_K=.75,DEEP_BACK=.3,HARD_STEP=.34,HARD_K=1.3,HS_DEEP=.022,HS_HARD=.02;
/* 「調整」の角栓のつまみ（2026-12-08、段階3）。tn＝{dirt 黒さ, len 長さ, hrd 硬さ, nk 新しい種類の量}、どれも .5＝そのお客さまの標準（何もしない＝乱数も使わない） */
const tnOn=v=>v!=null&&Math.abs(v-.5)>.004;
const NK_ADD={long:{ala:.03,tip:.02},longMax:2,hard:{ala:.06,tip:.06,side:.05,bridge:.04,cheek:.03},deep:{ala:.05,tip:.05,side:.04,bridge:.03,cheek:.03}};
function nkScale(nk,s){const o={keep:nk&&nk.keep,longMax:0};for(const k of ['long','hard','deep']){o[k]={};for(const z of ['ala','tip','side','bridge','cheek'])o[k][z]=(nk&&nk[k]&&nk[k][z]||0)*s+(s>1?NK_ADD[k][z]||0:0)*(s-1);}
  o.longMax=Math.round((nk&&nk.long?(nk.longMax==null?4:nk.longMax):0)*s+(s>1?NK_ADD.longMax*(s-1):0));return o;}
function tuneAll(pores,tn,ts){let sd=ts>>>0;const rnd=(a=0,b=1)=>{sd=(sd*1664525+1013904223)>>>0;return a+(b-a)*sd/4294967296;};
  const L2=tnOn(tn.len)?Math.pow(2,(tn.len-.5)*2):1,H2=tnOn(tn.hrd)?Math.pow(2,(tn.hrd-.5)*2):1,D=tnOn(tn.dirt)?(tn.dirt-.5)*2:0;if(L2===1&&H2===1&&!D)return;
  for(const p of pores){if(L2!==1)p.L*=L2;if(H2!==1)p.hard=clamp(p.hard*H2,.04,.95);
    if(D>0){if(p.ox<=.4&&rnd()<D*.6){p.ox=rnd(.5,.95);p.e0=Math.min(p.e0,rnd(.00001,.00004)/p.L);}const k=D*.45;p.col=[p.col[0]*(1-.15*k),p.col[1]*(1-.3*k),p.col[2]*(1-.5*k)];}
    else if(D<0){if(p.ox>.4&&rnd()<-D*.75)p.ox=rnd(0,.2);const w=-D*.3;p.col=p.col.map(c=>c+(1-c)*w);}}}
let DEEPM=1;   /* 埋まり具合のつまみ：大きいほど、頭が出てくるまで長く押す */
export function markNew(pores,nk,kseed){let sd=kseed>>>0;const rnd=(a=0,b=1)=>{sd=(sd*1664525+1013904223)>>>0;return a+(b-a)*sd/4294967296;};
  let nl=0;const lm=nk.longMax==null?99:nk.longMax;
  for(const p of pores){if(p.acne||p.kind||p.big||p.after)continue;const u=rnd(),zl=nk.long&&nk.long[p.zone]||0,zh=nk.hard&&nk.hard[p.zone]||0,zd=nk.deep&&nk.deep[p.zone]||0;
    if(u<zl&&nl<lm&&p.w>.45){nl++;const out=p.e0*p.L,L=rnd(.02,.03);p.kind='long';p.big=1;p.weak=rnd(.28,.5);p.weak2=rnd(.6,.82);p.hard=Math.max(p.hard,rnd(.48,.62));
      if(nk.keep){p.L=L;p.e0=out/L;}else{p.r=clamp(p.r*1.6,.00036,.0006);p.L=L;p.kap=rnd(85,130);p.ox=rnd(.6,.9);p.e0=rnd(.00006,.0001)/L;p.col=[.92,.8,rnd(.46,.55)];}}
    else if(u<zl+zh){p.kind='hard';p.hard=Math.max(p.hard,rnd(.6,.8));p.weak=0;if(!nk.keep){p.r*=1.15;p.ox=rnd(.55,.95);p.col=[p.col[0]*.86,p.col[1]*.8,p.col[2]*.74];}}
    else if(u<zl+zh+zd){p.kind='deep';p.ox=rnd(.6,.95);p.r=Math.max(p.r,rnd(.00022,.00034));p.e0=rnd(.00001,.00003)/p.L;}}
  return pores;}
/* 大物（2026-12-03 アップデート、ご意見箱の「もっと大きいのをほじくりたい」から）：小鼻に、ほかの数倍長くて太い角栓を数本だけ。
   上の乱数とは別の乱数でえらぶ（毛穴の番号と場所は変えない）。左右の小鼻から2本ずつ、5mm 以上はなす。
   プッシャーだと途中で折れやすく（弱い所がある）、ピンセットでゆっくり引くと根元まで抜ける */
export function markBig(pores,per=2,bseed=0xB16B16){let sd=bseed>>>0;const rnd=(a=0,b=1)=>{sd=(sd*1664525+1013904223)>>>0;return a+(b-a)*sd/4294967296;};
  const got=[];for(const side of [-1,1]){const l=pores.filter(p=>p.zone==='ala'&&Math.sign(p.x)===side&&p.w>.5).sort((a,b)=>b.r-a.r).slice(0,14);let n=0;
    for(let tries=0;tries<60&&n<per&&l.length;tries++){const p=l[Math.floor(rnd()*l.length)];if(p.big||got.some(o=>Math.hypot(o.x-p.x,o.y-p.y,o.z-p.z)<.005))continue;
      p.big=1;p.r=clamp(p.r*1.75,.00046,.00068);p.L=rnd(.0098,.0138);p.hard=rnd(.56,.72);p.ox=rnd(.7,.9);p.weak=rnd(.3,.52);p.kap=rnd(120,190);p.e0=rnd(.00007,.0001)/p.L;
      p.col=[.94,.84,rnd(.52,.6)];got.push(p);n++;}}
  return got;}

/* ===== 角栓と毛穴の見た目と、押し出しの決まり ===== */
export function createPlugs(THREE,{T,pores,U,light}){
  const N=pores.length,M=N*2+8,I=T.index,V3=THREE.Vector3;
  /* 白くてやわらかい角栓（soft）は長くてくねるので、段の多い管で別にまとめて描く（B1）。毛まじりの毛は細い管（BH）。数は、その種類の本数ぶんだけ */
  const NS=pores.reduce((a,p)=>a+(p.kind==='soft'?1:0)+(p.after?1:0),0),NH=pores.reduce((a,p)=>a+(p.hair?p.hair.length:0),0),M1=NS?NS*3+8:0,MH=NH?NH+4:0;
  /* 見た目の強さ（main.js のつまみ）：x＝太さ、y＝長さ、z＝色の濃さ（先の黒さ・黄色さ）、w＝皮脂（つや） */
  const LOOK={value:new THREE.Vector4(1,1,1,1)};
  /* 技術試作4（作者の感想：もうちょっと色があってもいい。自分で調整できるつまみを）：x＝色のつき方（あめ色へ）、y＝透けにくさ */
  const TINT={value:new THREE.Vector2(.4,.35)};

  /* --- 角栓の管（1本ぶんの形。y＝根元 0 〜 頭 1、x・z＝まわりの向き、uv＝丸い頭の（すぼまり, のび）） --- */
  const CAP=3;
  function tube(SEG,RING){const pv=[],puv=[],pi=[];
  for(let j=0;j<=RING+CAP;j++){const cap=j>RING,ph=cap?(j-RING)/CAP*Math.PI/2*.94:0,s=cap?1:j/RING;for(let k=0;k<SEG;k++){const a=k/SEG*Math.PI*2;pv.push(Math.cos(a),s,Math.sin(a));puv.push(Math.cos(ph),Math.sin(ph));}}
  pv.push(0,1,0);puv.push(0,1);const top=(RING+CAP+1)*SEG;
  /* 面の向き：下の式（PLUG_CORE）は、まわりの向きが左右逆になる置き方なので、三角形の頂点の順をそれに合わせる（外側がおもて）。
     技術試作1は順が逆で、外側の面がうら＝描かれず、向こう側の壁の内側だけが見えていた（頭の丸みが見えず、色もくすんでいた）。2026-12-03 に直した */
  for(let j=0;j<RING+CAP;j++)for(let k=0;k<SEG;k++){const a=j*SEG+k,b=j*SEG+(k+1)%SEG,c=a+SEG,d=b+SEG;pi.push(a,b,c,b,d,c);}
  for(let k=0;k<SEG;k++)pi.push((RING+CAP)*SEG+k,(RING+CAP)*SEG+(k+1)%SEG,top);
  const pg=new THREE.InstancedBufferGeometry();pg.setAttribute('position',new THREE.Float32BufferAttribute(pv,3));pg.setAttribute('uv',new THREE.Float32BufferAttribute(puv,2));pg.setIndex(pi);return {pg,nt:pi.length/3};}
  /* 1まとまりぶんの、角栓ごとの数字（iK＝種類：x＝白くてやわらかい 0／1。iH＝毛：まわりの向き・毛先の長さ・根元より下の長さ・太さ） */
  function batch(M,geo,hair){const B={M,n:0,pg:geo.pg,nt:geo.nt,at:{}};
    for(const [k,n] of [['iP',3],['iN',3],['iT',3],['iC',3],['iA',4],['iB',4],['iK',3]].concat(hair?[['iH',4]]:[])){B[k]=new Float32Array(M*n);B.at[k]=new THREE.InstancedBufferAttribute(B[k],n);B.at[k].setUsage(THREE.DynamicDrawUsage);B.pg.setAttribute(k,B.at[k]);}
    B.pg.instanceCount=0;return B;}
  const B0=batch(M,tube(12,10)),B1=M1?batch(M1,tube(10,24)):null;
  /* 1本ぶんの形の式（角栓と、そのかげで同じもの）。出てくるもの：pl＝根元からのずれ、pring・ptg＝面の向きのもと、pH＝根元からの長さ、pn＝肌の外向き */
  const PLUG_ATTR='attribute vec3 iP,iN,iT,iC;attribute vec4 iA,iB;attribute vec3 iK;'+PRESS_PARS+'uniform vec4 uLook;';
  const plugCore=(S='position.y')=>`
      float pS=${S},pR0=iA.x*uLook.x,pL=iA.y*uLook.y,pE=iA.z,pPh=iA.w,pFree=step(.001,pPh),pPf=max(pPh,0.);   /* ph＜0（ピンセットで引いている）：毛穴の中にいるまま、外に出た分だけ |ph| の向きにかたむける */
      vec3 pn=normalize(iN),pt=normalize(iT-pn*dot(iT,pn)),pb=cross(pn,pt);
      float pSe=mix(max(pS,1.-pE),pS,pFree);   /* 毛穴の中の分は、出口の輪にたたむ */
      float pProf=(.6+.4*pow(pSe,.6))*smoothstep(-.03,.16,pSe)*(1.+.11*sin(pSe*pL*4300.+iB.x*40.)+.06*sin(pSe*pL*9700.+iB.x*91.));
      float pH=mix(max((pS-(1.-pE))*pL,0.),pS*pL,pFree);
      /* 白くてやわらかい角栓（iK.x）：毛穴を出たところで少しふくらみ（しぼり出したクリームのように）、ところどころ太い・細い。ふつうの角栓（iK.x＝0）は前と同じ */
      pProf*=1.+iK.x*(.2*smoothstep(0.,.0005,pH)+.2*sin(pSe*pL*2300.+iB.x*23.)*smoothstep(.02,.12,pSe));
      float pa=sin(abs(pPh)*1.5708),pc=cos(abs(pPh)*1.5708);
      vec3 d0=normalize(pc*pn+pa*pt),cA=normalize(pc*pt-pa*pn),cc=normalize(mix(cA,pb*(iB.x<.5?-1.:1.),pPf));
      float pk=iB.w*mix(pE*pE*.55,1.,pPf)+.5,pang=pk*pH;
      vec3 pctr=d0*(sin(pang)/pk)+cc*((1.-cos(pang))/pk),ptg=cos(pang)*d0+sin(pang)*cc,pn1=-sin(pang)*d0+cos(pang)*cc,pn2=cross(d0,cc);
      vec3 pring=position.x*pn1+position.z*pn2;float prad=pR0*pProf;
      pctr+=pn2*(sin(pH/pL*5.3+iB.x*17.)*pR0*(.35+.75*pPf)*smoothstep(0.,.3,pH/pL));   /* くねり */
      pctr+=(pn2*(sin(pH*1150.+iB.x*31.)*1.1+sin(pH*2900.+iB.x*77.)*.4)+pn1*(sin(pH*830.+iB.x*11.)*.9+sin(pH*2300.+iB.x*53.)*.3))*(min(pR0,.00021)*iK.x*smoothstep(0.,.0016,pH));   /* やわらかい角栓は、ゆるくうねる（太いものも、うねりの幅は細いものと同じ。波は2つ重ねて、そろいすぎないように） */
      /* まだ毛穴の中にいるあいだは、頭を少し沈めておく（丸い頭のてっぺんだけが、毛穴からのぞく。横から見て、びょうのように飛び出さない）。出てくるにつれて、もどす */
      float pIn=(1.-pFree)*(1.-smoothstep(.04,.3,pE)),pDm=mix(.42,.13,pIn),pSink=prad*.07*pIn;   /* 毛穴の中にいるあいだは、頭の丸みも低く */
      vec3 pl=pctr+pring*prad*uv.x+ptg*(uv.y*prad*pDm)+pn*(pPf*pR0*.85+.00002-pSink)+pt*(pPf*(pR0*2.2+.00022));   /* 抜けたものは、毛穴から少しはなれてねる */
`,PLUG_CORE=plugCore();
  /* 技術試作3（2026-12-03、作者の感想：粘土っぽい・砂っぽい。油なので、透けているほうがいい）：半透明にした。まんなかは下の肌が透け、ふち（厚く見える所）ほど色がこく、つやは強い。色の種類もへらした */
  const pm=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.2,metalness:0,envMapIntensity:1.5,transparent:true,depthWrite:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4});   /* 頭が肌の面とほぼ同じ高さなので、肌に負けて消えないように、ほんの少し手前に */
  pm.onBeforeCompile=sh=>{sh.uniforms.uPrC=U.uPrC;sh.uniforms.uPrD=U.uPrD;sh.uniforms.uPrK=U.uPrK;sh.uniforms.uLook=LOOK;sh.uniforms.uTint=TINT;
    sh.vertexShader=sh.vertexShader.replace('#include <common>',`#include <common>
      ${PLUG_ATTR}uniform vec2 uTint;varying vec3 vPgC;varying float vPgG,vPgA,vPgI,vPgS,vPgZ;`)
      .replace('#include <beginnormal_vertex>',`
${PLUG_CORE}
      ${pressGL('iP','pn','iB.z')}
      vec3 objectNormal=normalize(pring*uv.x*pDm/.42+ptg*uv.y);
      {float tl=(.00028+.00055*iB.y)/pL,ox=iB.y*uLook.z,tm=smoothstep(1.-tl*1.7,1.-tl*.25,pS)*ox*(.6+.4*uv.y);
       vec3 body=mix(mix(vec3(.97,.94,.82),vec3(.95,.83,.5),uLook.z*.85),iC,.1);body=mix(min(vec3(1.),body*1.04+.02),body,smoothstep(0.,.45,pS));body=mix(body,vec3(.86,.64,.33),uTint.x*.8);
       /* 白くてやわらかい角栓：白いクリーム色（色のつまみは少しだけ効く）。透けにくく、つやは弱い */
       body=mix(body,mix(mix(vec3(.985,.97,.915),vec3(.965,.92,.79),.55*(1.-pS)),vec3(.95,.86,.66),uTint.x*.3),iK.x);
       /* ニキビ（iK.z）：白黄色の膿。先ほど白く、根元は少し黄色いくすみ。黒い頭はつけない */
       if(iK.z>.5){body=mix(vec3(1.,.94,.55),vec3(.94,.83,.34),smoothstep(.35,1.,pS));   /* 膿：はっきり黄色（本物の膿の色） */
         body=mix(body,iC,.6);   /* iC＝押し出したあとは血の赤（血がついて、べとっとなる） */
         body=mix(body,vec3(1.,.97,.78),smoothstep(.86,1.,pS)*.6);   /* さきっぽは、やわらかいうすい黄 */
         tm*=.05;}   /* 膿：クリーム色（先ほど白い） */   /* 先は白く、あとから出てくる根元側はほんの少し黄色い */
       vec3 tip=mix(vec3(.5,.34,.2),vec3(.17,.12,.09),smoothstep(.45,1.,ox));vPgA=mix(.7,1.08,uLook.z)*mix(1.,.8,pIn)*mix(.8,1.7,uTint.y)*(1.+.45*iK.x)*(1.-.5*iK.y*smoothstep(.0002,.0012,pE*pL));vPgI=pIn;   /* 毛まじり（iK.y）：出てくるにつれて透けて、中の毛が見える。毛穴の中にいるあいだは、ふつうの角栓と同じ */vPgS=iK.x;vPgZ=iK.z;vPgC=pow(mix(body,tip,tm),vec3(2.2));vPgG=tm;}`)
      .replace('#include <begin_vertex>','vec3 transformed=iP+prOff+pl;');
    sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vPgC;varying float vPgG,vPgA,vPgI,vPgS,vPgZ;uniform vec4 uLook;')
      .replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=vPgC;')
      .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n{float fr=pow(1.-saturate(dot(normal,normalize(vViewPosition))),1.5);diffuseColor.rgb*=mix(vec3(1.),vec3(.86,.72,.48),fr*.75*(1.-.62*vPgS));diffuseColor.a=min(1.,mix(mix(.3,.9,fr),.92,vPgG)*vPgA+vPgZ*.35);}')
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.3,.13,uLook.w)+.25*vPgG+.22*vPgI+.1*vPgS+.22*vPgZ;   /* ニキビの膿はつやをおさえる */   /* 毛穴の中の頭は、つやをおさえる（水のしずくに見えないように） */')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vPgC*((.03+.035*vPgS)*(1.-vPgG));')
      /* つや（光の映りこみ）は、透けている所でもうすくしない */
      .replace('#include <opaque_fragment>','#include <opaque_fragment>\ngl_FragColor.a=min(1.,gl_FragColor.a+dot(totalSpecular,vec3(.45)));');};
  pm.customProgramCacheKey=()=>'kakusen-plug8';
  const plugMesh=new THREE.Mesh(B0.pg,pm);plugMesh.frustumCulled=false;plugMesh.renderOrder=2;
  const plugMesh1=B1?new THREE.Mesh(B1.pg,pm):null;if(plugMesh1){plugMesh1.frustumCulled=false;plugMesh1.renderOrder=2;}

  /* --- 角栓のかげ：同じ管（角を減らしたもの）を肌の面にたたみ、光と反対の向きへ、高さのぶんずらす。掛け算で暗くする。かげの地図（shadow map）は、こんなに細いものを拾えないため --- */
  const shGeo=B=>{const sg=new THREE.InstancedBufferGeometry();{const SS=6,SR=B===B0?6:12,v=[],u=[],ix=[];for(let j=0;j<=SR+1;j++){const cap=j>SR,s2=cap?1:j/SR;for(let k=0;k<SS;k++){const a=k/SS*Math.PI*2;v.push(Math.cos(a),s2,Math.sin(a));u.push(cap?.55:1,cap?.8:0);}}
    for(let j=0;j<SR+1;j++)for(let k=0;k<SS;k++){const a=j*SS+k,b=j*SS+(k+1)%SS,c=a+SS,d=b+SS;ix.push(a,c,b,b,c,d);}sg.setAttribute('position',new THREE.Float32BufferAttribute(v,3));sg.setAttribute('uv',new THREE.Float32BufferAttribute(u,2));sg.setIndex(ix);for(const k in B.at)sg.setAttribute(k,B.at[k]);sg.instanceCount=0;}B.sg=sg;return sg;};shGeo(B0);if(B1)shGeo(B1);
  const sm=new THREE.ShaderMaterial({uniforms:{uPrC:U.uPrC,uPrD:U.uPrD,uPrK:U.uPrK,uLdir:light,uLook:LOOK},depthWrite:false,transparent:false,side:THREE.DoubleSide,
    blending:THREE.CustomBlending,blendSrc:THREE.DstColorFactor,blendDst:THREE.ZeroFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-8,
    vertexShader:`${PLUG_ATTR}uniform vec3 uLdir;varying float vSh;
      void main(){${PLUG_CORE}
        ${pressGL('iP','pn','iB.z')}
        float hgt=max(dot(pl,pn),0.);vec3 lt=uLdir-pn*dot(uLdir,pn);float ln=max(dot(uLdir,pn),.6);
        vec3 fl=pl-pn*dot(pl,pn)-lt*(min(hgt,.0012)/ln)*.6+pn*.00001;vSh=smoothstep(.00012,.0006,mix(pE*pL,pL,pFree))/(1.+hgt*1500.)*step(.0001,iB.z);   /* ピンセットで持ち上げている角栓（やわらかさ 0）には、かげを付けない */   /* まだ出ていない角栓には、かげを付けない（6角形のかげが、頭のまわりに見えていた） */
        gl_Position=projectionMatrix*modelViewMatrix*vec4(iP+prOff+fl*1.12,1.);}`,
    fragmentShader:`precision highp float;varying float vSh;void main(){gl_FragColor=vec4(mix(vec3(1.),vec3(.74,.62,.5),.55*vSh),1.);}`});
  const shadowMesh=new THREE.Mesh(B0.sg,sm);shadowMesh.frustumCulled=false;shadowMesh.renderOrder=1.5;
  const shadowMesh1=B1?new THREE.Mesh(B1.sg,sm):null;if(shadowMesh1){shadowMesh1.frustumCulled=false;shadowMesh1.renderOrder=1.5;}

  /* --- 毛まじりの毛（2026-12-04）：角栓のまんなかの線にそった細い管。角栓より長く、頭の先からのぞき、根元より下へものびる（根元のはしは、白い小さなふくろ＝毛根）。
         毛穴の中にいるあいだは、角栓といっしょに出口にたたまれる。根元より下の分は肌の中へ向くので、角栓が抜けるまで見えない。角栓（半透明）より先に描くので、角栓の中の毛は透けて見える --- */
  let BH=null,hairMesh=null;
  if(MH){const HS=4,HR=14,v=[],ix=[];for(let j=0;j<=HR;j++)for(let k=0;k<HS;k++){const a=k/HS*Math.PI*2;v.push(Math.cos(a),j/HR,Math.sin(a));}
    for(let j=0;j<HR;j++)for(let k=0;k<HS;k++){const a=j*HS+k,b=j*HS+(k+1)%HS,c=a+HS,d=b+HS;ix.push(a,b,c,b,d,c);}
    const hg=new THREE.InstancedBufferGeometry();hg.setAttribute('position',new THREE.Float32BufferAttribute(v,3));hg.setIndex(ix);BH=batch(MH,{pg:hg,nt:ix.length/3},true);
    const hm=new THREE.ShaderMaterial({uniforms:{uPrC:U.uPrC,uPrD:U.uPrD,uPrK:U.uPrK,uLdir:light,uLook:LOOK},side:THREE.DoubleSide,
      vertexShader:`${PLUG_ATTR}attribute vec4 iH;uniform vec3 uLdir;varying vec3 vHc;
        void main(){float hL=iA.y*uLook.y,hW=position.y*(iH.z+hL+iH.y)-iH.z;   /* 角栓の根元からの長さ（負＝根元より下、hL より上＝頭の先） */
          ${plugCore('clamp(hW/hL,0.,1.)')}
          ${pressGL('iP','pn','iB.z')}
          float hb=1.-smoothstep(.0,.05,position.y),hr=iH.w*(1.+1.1*hb)*(1.-.75*smoothstep(.7,1.,position.y));   /* 根元のふくろは太く、毛先は細く */
          if(iH.y<=0.)hr*=smoothstep(.00015,.0006,pE*pL);   /* 毛先がのぞかない設定（部長）：角栓が動きだすまで、毛は1点も描かない */
          vec3 hq=cos(iH.x)*pn1+sin(iH.x)*pn2,hc=pctr+hq*(prad*.5)+ptg*max(hW-hL,0.)*(1.-.72*pIn)+d0*min(hW,0.)+pn*(pPf*pR0*.85+.00002-pSink)+pt*(pPf*(pR0*2.2+.00022));
          hc+=pn2*(sin(position.y*9.+iB.x*50.)*iH.w*2.2*smoothstep(.0,.3,position.y));   /* 毛のくせ */
          vec3 hn=normalize(position.x*pn1+position.z*pn2);float lt=.55+.45*max(dot(hn,normalize(uLdir)),0.);
          vHc=mix(mix(vec3(.012,.008,.006),vec3(.05,.032,.022),iK.y),vec3(.8,.76,.66),hb*.85)*lt;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(iP+prOff+hc+hn*hr,1.);}`,
      fragmentShader:`precision highp float;varying vec3 vHc;void main(){gl_FragColor=vec4(vHc,1.);
        #include <colorspace_fragment>
      }`});
    hairMesh=new THREE.Mesh(hg,hm);hairMesh.frustumCulled=false;hairMesh.renderOrder=1.8;}

  /* --- 毛穴の板（1つの四角。肌の色に掛け算でのせる） --- */
  const dg=new THREE.InstancedBufferGeometry();dg.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));dg.setIndex([0,1,2,0,2,3]);
  const jP=new Float32Array(N*3),jN=new Float32Array(N*3),jD=new Float32Array(N*4),jE=new Float32Array(N*2),jF=new Float32Array(N);
  const dat={};for(const [k,a,n] of [['jP',jP,3],['jN',jN,3],['jD',jD,4],['jE',jE,2],['jF',jF,1]]){dat[k]=new THREE.InstancedBufferAttribute(a,n);dat[k].setUsage(THREE.DynamicDrawUsage);dg.setAttribute(k,dat[k]);}
  dg.instanceCount=N;
  const dm=new THREE.ShaderMaterial({uniforms:{uPrC:U.uPrC,uPrD:U.uPrD,uPrK:U.uPrK,uLdir:light,uLook:LOOK},depthWrite:false,transparent:false,
    blending:THREE.CustomBlending,blendSrc:THREE.DstColorFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-6,
    vertexShader:`attribute vec3 jP,jN;attribute vec4 jD;attribute vec2 jE;attribute float jF;${PRESS_PARS}uniform vec3 uLdir;uniform vec4 uLook;varying vec2 vQ,vL;varying vec4 vD;varying float vF;varying float vS;
      void main(){vec3 n=normalize(jN),t=normalize(cross(vec3(0.,1.,0.),n)),b=cross(n,t);float ro=jD.x*uLook.x,S=ro*3.4+.0016+step(jD.y,-.0001)*(ro*2.4+.0014);   /* 板の大きさ（半分）。技術試作3で小さく（前は +2.4mm。重なって塗る面が大きく、重さのもとだった） */${pressGL('jP','n','jE.x')}
        vQ=position.xy*S*1000.;vS=S*1000.;vF=jF;vL=vec2(dot(uLdir,t),dot(uLdir,b));vD=vec4(ro*1000.,jD.yzw);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(jP+prOff+(t*position.x+b*position.y)*S+n*.000015,1.);}`,
    fragmentShader:`precision highp float;varying vec2 vQ,vL;varying vec4 vD;varying float vF;varying float vS;uniform vec4 uLook;
      void main(){float r=length(vQ),ro=vD.x,aa=fwidth(r)*1.1+.008;vec2 dir=vQ/max(r,1e-5);float ld=dot(dir,normalize(vL+1e-4))*min(1.,length(vL)*1.6);
        float hole=1.-smoothstep(ro-aa,ro+aa,r),dk=abs(vD.y);float ac=step(vD.y,-.0001);vec3 M=vec3(1.);
        /* 穴の中：暗い赤茶。光と反対側の壁は、少し明るい */
        vec3 hc=mix(vec3(.62,.44,.4),vec3(.2,.085,.075),dk)*(1.+.5*smoothstep(.3,1.,r/ro)*(-ld));M=mix(M,hc,hole*min(1.,dk*1.3));
        /* 穴のふちのかげと、盛り上がったふち（光の側が明るく、反対が暗い） */
        M*=1.-.2*dk*vD.w*exp(-pow((r-ro)/(ro*.55+.07),2.))*(1.-hole);
        float rw=ro*.8+.14,rim=exp(-pow((r-ro-rw*.55)/rw,2.))*vD.w*(1.-hole);M*=1.+.2*rim*ld;
        /* 赤み */
        /* 深く埋まった角栓：皮膚の下に透ける黒っぽい影（2026-12-08）。vF＝0 なら何も変わらない */
        if(vF>0.){float sh=vF*exp(-pow(r/(ro*1.5+.85),2.))*(.8+.2*sin(atan(vQ.y,vQ.x)*3.+ro*7.));M*=mix(vec3(1.),vec3(.58,.52,.52),min(1.,sh));}
        float red=vD.z*exp(-pow(r/(ro*2.+.75),2.));M*=mix(vec3(1.),vec3(1.03,.84,.82),min(1.,red));
        /* ニキビ（vD.y<0）：まわりをもっとはっきり赤く（炎症の赤み） */
        if(ac>.5){float rd=exp(-pow(r/(ro*1.9+.7),2.))*(1.-smoothstep(.55,.98,r/max(vS,1e-4)));M*=mix(vec3(1.),vec3(1.1,.80,.78),min(1.,rd*.85));}
        float k=clamp(max(M.r,max(M.g,M.b))-1.,0.,1.);gl_FragColor=vec4(clamp(M-k,0.,1.),1.-k);}`});
  const poreMesh=new THREE.Mesh(dg,dm);poreMesh.frustumCulled=false;poreMesh.renderOrder=1;

  /* --- 中身 --- */
  const g=new THREE.Group();g.add(poreMesh,shadowMesh,plugMesh);if(B1)g.add(shadowMesh1,plugMesh1);if(hairMesh)g.add(hairMesh);

  /* --- 膿（2026-12-09）：ニキビを押した／抜いたときに飛ぶ、白黄色の小つぶ。CPU で動かす（数が少ない） --- */
  /* --- 膿と血（2026-12-09）：ニキビを押した／抜いたときに出る、白黄色の膿と、赤くてねばねばした血。
     粒ごとに色（aC）・落ち方（g 重力・dr 粘り）を持つ。血はゆっくり垂れて、肌に赤いしみを残す --- */
  const PUS_MAX=320,pusPos=new Float32Array(PUS_MAX*3),pusA=new Float32Array(PUS_MAX),pusS=new Float32Array(PUS_MAX),pusC=new Float32Array(PUS_MAX*3);
  const pusGeom=new THREE.BufferGeometry();
  pusGeom.setAttribute('position',new THREE.BufferAttribute(pusPos,3).setUsage(THREE.DynamicDrawUsage));
  pusGeom.setAttribute('aA',new THREE.BufferAttribute(pusA,1).setUsage(THREE.DynamicDrawUsage));
  pusGeom.setAttribute('aS',new THREE.BufferAttribute(pusS,1).setUsage(THREE.DynamicDrawUsage));
  pusGeom.setAttribute('aC',new THREE.BufferAttribute(pusC,3).setUsage(THREE.DynamicDrawUsage));
  pusGeom.setDrawRange(0,0);
  const pusMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{uH:{value:800}},
    vertexShader:`attribute float aA,aS;attribute vec3 aC;uniform float uH;varying float vA;varying vec3 vC;
      void main(){vA=aA;vC=aC;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=max(1.,aS*uH*0.5*projectionMatrix[1][1]/max(.0001,-mv.z));}`,
    fragmentShader:`precision highp float;varying float vA;varying vec3 vC;
      void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);if(r>1.)discard;float a=vA*(1.-smoothstep(.45,1.,r));
        vec3 c=vC*(1.+.25*(1.-r));gl_FragColor=vec4(pow(c,vec3(2.2)),a);
        #include <colorspace_fragment>
      }`});
  const pusMesh=new THREE.Points(pusGeom,pusMat);pusMesh.frustumCulled=false;pusMesh.renderOrder=2.4;g.add(pusMesh);
  const PUS=[];const _b1=new V3(),_b2=new V3(),_bn=new V3();
  /* 1つぶ出す。c＝色、sp＝横への速さ、up＝肌から外への速さ、g＝重力、dr＝粘り（大きいほど、すぐ止まる）、st＝肌に残るしみ */
  function spit(p,c,sp,up,g,dr,life,size,st){const nx=p.nx,ny=p.ny,nz=p.nz;_bn.set(nx,ny,nz);
    if(Math.abs(ny)>.9)_b1.set(1,0,0);else _b1.set(0,1,0);_b1.crossVectors(_bn,_b1).normalize();_b2.crossVectors(_bn,_b1);
    const a=Math.random()*6.2832;
    PUS.push({x:p.x+nx*.00015,y:p.y+ny*.00015,z:p.z+nz*.00015,
      vx:nx*up+Math.cos(a)*sp*_b1.x+Math.sin(a)*sp*_b2.x,
      vy:ny*up+Math.cos(a)*sp*_b1.y+Math.sin(a)*sp*_b2.y,
      vz:nz*up+Math.cos(a)*sp*_b1.z+Math.sin(a)*sp*_b2.z,
      t:0,life,s:size,c,g,dr,st:st?1:0});}
  const PUS_COLS=[[1,.94,.60],[.99,.90,.52],[.98,.86,.45]];
  const BLD_COLS=[[.62,.07,.08],[.52,.04,.05],[.72,.12,.10],[.45,.03,.04]];
  /* 膿（白黄色）：押した瞬間に、ぴゅっと飛ぶ */
  function burst(p,r0){const n=7+(Math.random()*4|0);
    for(let i=0;i<n;i++)spit(p,PUS_COLS[i%3],.008+Math.random()*.018,.004+Math.random()*.014,-.16,3.2,.6+Math.random()*.3,r0*(.45+Math.random()*.6),false);
    if(PUS.length>PUS_MAX)PUS.splice(0,PUS.length-PUS_MAX);}
  /* 血（赤くてねばねば）：膿のあとから、ゆっくり垂れる。肌の上に赤いしみを残す */
  function blood(p,r0){const n=14+(Math.random()*6|0);
    for(let i=0;i<n;i++)spit(p,BLD_COLS[i%4],.003+Math.random()*.009,.001+Math.random()*.006,-.12,6.2,1.0+Math.random()*.8,r0*(.6+Math.random()*.8),false);
    for(let i=0;i<3;i++)spit(p,BLD_COLS[(i+1)%4],.0008,.0005,-.05,8.5,1.8+Math.random()*1.0,r0*(.9+Math.random()*.7),false);   /* ゆっくり垂れる、ねばい血 */
    /* 毛穴のまわりに残る、ねばっとした赤いしみ（べったり貼りつく） */
    for(let i=0;i<6;i++){const a=Math.random()*6.2832,d=r0*(.15+Math.random()*.5);
      const q={x:p.x+p.nx*.00008+Math.cos(a)*d,y:p.y+p.ny*.00008+Math.sin(a)*d*.7,z:p.z+p.nz*.00008,
        vx:0,vy:0,vz:0,t:0,life:3.4+Math.random()*1.6,s:r0*(1.5+Math.random()*1.1),c:BLD_COLS[(i+2)%4],g:0,dr:12,st:1};PUS.push(q);}
    if(PUS.length>PUS_MAX)PUS.splice(0,PUS.length-PUS_MAX);}
  /* 涙（2026-12-09）：目のふちから、ほおをつたって 1〜2 滴。角栓をとったときの「ウッ…」用 */
  function tears(p){const n=5;   /* ひとすじの涙：先頭が大きく、あとを小さいつぶがついてくる（線に見えるように） */
    for(let i=0;i<n;i++){const k=i/(n-1);
      PUS.push({x:p.x+(Math.random()-.5)*.0006,y:p.y-k*.0018,z:p.z+.0008-Math.random()*.00025,
        vx:(Math.random()-.5)*.0004,vy:-.0014-k*.0005,vz:0,
        t:0,life:1.5+Math.random()*.5,s:.00095-k*.00030,c:[.40,.66,.95],g:-.016,dr:2.6,st:0});}
    if(PUS.length>PUS_MAX)PUS.splice(0,PUS.length-PUS_MAX);}
  function pusStep(dt){if(!PUS.length){if(pusGeom.drawRange.count){pusGeom.setDrawRange(0,0);}return false;}
    let n=0;for(let i=PUS.length-1;i>=0;i--){const q=PUS[i];q.t+=dt;if(q.t>=q.life){PUS.splice(i,1);continue;}
      const k=Math.exp(-dt*q.dr);q.vx*=k;q.vz*=k;q.vy=q.vy*k+q.g*dt;
      q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;
      if(n<PUS_MAX){pusPos[n*3]=q.x;pusPos[n*3+1]=q.y;pusPos[n*3+2]=q.z;const u=q.t/q.life;
        pusA[n]=q.st?(1-Math.pow(u,3))*Math.min(1,q.t*6+.25)*.9:(1-u)*(1-u*.4);
        pusS[n]=q.st?q.s*(1-.35*u):q.s*(1-.5*u);
        pusC[n*3]=q.c[0];pusC[n*3+1]=q.c[1];pusC[n*3+2]=q.c[2];n++;}}
    pusGeom.setDrawRange(0,n);pusGeom.attributes.position.needsUpdate=true;pusGeom.attributes.aA.needsUpdate=true;pusGeom.attributes.aS.needsUpdate=true;pusGeom.attributes.aC.needsUpdate=true;return true;}
  const PL=[];   /* 角栓（毛穴の中のもの・折れて残ったもの・抜けて肌の上にねているもの） */
  let softA=null,_p=new V3(),_n=new V3();
  const st={out:0,broke:0,tw:0,long:0,pk:0,pkHead:0,hr:0,su:0};   /* tw＝ピンセットで根元まで抜いた本数、long＝根元まで抜けたいちばん長い1本（m）、pk＝パックで根元までとれた本数、pkHead＝パックが頭だけとった本数 */
  /* いまの形の上の場所と向き（網の点から）。soft＝やわらかさ（aSoft） */
  function bind(pos,nrm,soft){softA=soft;for(const p of pores){const a=I[p.tri],b=I[p.tri+1],c=I[p.tri+2],u=p.u,v=p.v,w=1-u-v;
      p.x=pos[a*3]*w+pos[b*3]*u+pos[c*3]*v;p.y=pos[a*3+1]*w+pos[b*3+1]*u+pos[c*3+1]*v;p.z=pos[a*3+2]*w+pos[b*3+2]*u+pos[c*3+2]*v;
      _n.set(nrm[a*3]*w+nrm[b*3]*u+nrm[c*3]*v,nrm[a*3+1]*w+nrm[b*3+1]*u+nrm[c*3+1]*v,nrm[a*3+2]*w+nrm[b*3+2]*u+nrm[c*3+2]*v).normalize();p.nx=_n.x;p.ny=_n.y;p.nz=_n.z;
      p.soft=soft[a]*w+soft[b]*u+soft[c]*v;
      /* たれる向き：下向きを肌の面にそわせて、1本ずつ少し回す */
      const d=new V3(0,-1,0).addScaledVector(_n,_n.y).normalize(),bx=new V3().crossVectors(_n,d);d.multiplyScalar(Math.cos(p.ang)).addScaledVector(bx,Math.sin(p.ang));p.tx=d.x;p.ty=d.y;p.tz=d.z;
      p.uvx=T.uv[a*2]*w+T.uv[b*2]*u+T.uv[c*2]*v;p.uvy=T.uv[a*2+1]*w+T.uv[b*2+1]*u+T.uv[c*2+1]*v;}}
  function reset(){PL.length=0;st.out=0;st.broke=0;st.tw=0;st.long=0;st.pk=0;st.pkHead=0;st.hr=0;st.su=0;
    for(const p of pores){p.open=0;p.red=0;p.dose=0;p.tight=0;p.tv=0;p.aft=0;p.plug={p,r:p.r,L:p.L,e:p.e0,e0:p.e0,ph:0,phv:0,free:0,ox:p.ox,hard:p.hard,weak:p.weak,col:p.col,seed:p.seed,kap:p.kap,tx:p.tx,ty:p.ty,tz:p.tz,moved:0,vis:p.kind==='deep'?0:1,big:p.big||0,kind:p.kind||0,hair:p.hair||null,hd:p.kind==='hard'?1:0,lo:0,lim:0,lt:-1e9,dp:p.kind==='deep'?1:0,dpp:0,weak2:p.weak2||0};PL.push(p.plug);}
    dirty=true;}
  let dirty=true;
  function put(B,q,p,h){const n=B.n,o3=n*3,o4=n*4,{iP,iN,iT,iC,iA,iB,iK}=B;iP[o3]=p.x;iP[o3+1]=p.y;iP[o3+2]=p.z;iN[o3]=p.nx;iN[o3+1]=p.ny;iN[o3+2]=p.nz;iT[o3]=q.tx;iT[o3+1]=q.ty;iT[o3+2]=q.tz;iC[o3]=q.col[0];iC[o3+1]=q.col[1];iC[o3+2]=q.col[2];
      iA[o4]=q.r*(q.rs||1);iA[o4+1]=q.Ld||q.L;iA[o4+2]=q.ed!=null?q.ed:q.e;iA[o4+3]=q.ph;iB[o4]=q.seed;iB[o4+1]=q.ox;iB[o4+2]=q.at?0:p.soft;iB[o4+3]=q.kd||q.kap;iK[n*3]=q.kind==='soft'?1:0;iK[n*3+1]=h?h.dark:(q.hair?1:0);iK[n*3+2]=(q.acne||(q.p&&q.p.acne))?1:0;   /* ニキビ（pore の側に印がある） */
      if(h){const iH=B.iH;iH[o4]=h.a;iH[o4+1]=h.tip;iH[o4+2]=h.tail;iH[o4+3]=h.r;}B.n++;}
  function upload(){B0.n=0;if(B1)B1.n=0;if(BH)BH.n=0;
    for(const q of PL){if(!q.vis)continue;const p=q.at||q.p,B=q.kind==='soft'&&B1?B1:B0;if(B.n<B.M)put(B,q,p);
      if(q.hair&&BH)for(const h of q.hair)if(BH.n<BH.M)put(BH,q,p,h);}
    for(const B of [B0,B1,BH]){if(!B)continue;B.pg.instanceCount=B.n;if(B.sg)B.sg.instanceCount=B.n;for(const k in B.at)B.at[k].needsUpdate=true;}
    for(const p of pores){const i=p.i,q=p.plug;jP[i*3]=p.x;jP[i*3+1]=p.y;jP[i*3+2]=p.z;jN[i*3]=p.nx;jN[i*3+1]=p.ny;jN[i*3+2]=p.nz;
      /* 穴の大きさ：角栓があるあいだは、その太さ。抜けたあとは少し開いたまま（open）、ゆっくりしぼむ */
      /* 仕上げの引きしめ（2026-12-04）：tv＝引きしまった具合（0〜1）。角栓がぬけた毛穴（プッシャー・ピンセット・ティッシュ・パック）だけ、穴が小さく・うすく・ふちがなだらかに。
         角栓が残っている毛穴（折れて残ったものも）は、そのまま。赤みは、たたいた所ぜんぶで引く */
      jF[i]=q&&q.dp>0?.75+.35*(1-q.dp):0;   /* 埋まった角栓の影：押しあげるほど濃く */
      const full=p.r*1.08*(q&&q.dp>0?.55:1),tv=p.tv||0;jD[i*4]=q?full*(q.stub?.95:1)*(1+.1*clamp((q.e-q.e0)*3,0,1)):full*lerp(.5,1.1,p.open)*lerp(1,.4,tv);jD[i*4+1]=q?(q.stub?.8:.4+.4*clamp((q.e-q.e0)*4,0,1)):lerp(.5,1,p.open)*lerp(1,.2,tv);jD[i*4+2]=p.red*(1-.88*tv);jD[i*4+3]=q?.12+1.1*clamp((q.e-q.e0)*2.5,0,1):(.25+.9*p.open)*lerp(1,.3,tv);jE[i*2]=p.soft;jE[i*2+1]=p.seed;
      if(p.acne){const tvv=1-.88*tv,alive=p.plug?1:.62;jD[i*4]=Math.max(jD[i*4],p.r*1.16*alive);jD[i*4+1]=-Math.max(.2,.26*alive);   /* マイナス＝ニキビ（shader が赤みを強くする） */jD[i*4+2]=Math.max(jD[i*4+2],(.45+.3*tvv)*alive);jD[i*4+3]=Math.max(jD[i*4+3],.5*alive);}}
    for(const k in dat)dat[k].needsUpdate=true;dirty=false;}

  /* 押す：c＝プッシャーの輪のまんなか（もとの形の上の点）、P＝押す強さ 0〜1、vlat＝すべらせる速さ m/秒、dir＝すべらせる向き。返り：{move＝出ている速さの合計 mm/秒, pops＝抜けた角栓, breaks＝折れた角栓} */
  const RIN=.00068,ROUT=.00145,RFAR=.0009,V0=.0034,VSNAP=.0036;   /* 輪を小さくした（2026-12-03、作者の感想：ピンポイントに押している感じに） */
  function press(c,P,vlat,dir,dt){const ev={move:0,pops:[],breaks:[]},now=performance.now();
    for(const p of pores){const d=Math.hypot(p.x-c.x,p.y-c.y,p.z-c.z);if(d>ROUT+RFAR)continue;
      /* 輪の穴のまんなかがいちばん効く。輪の外へ行くほど弱い */
      const aim=1-ss(RIN,ROUT,d),near=1-ss(ROUT,ROUT+RFAR,d);p.dose+=P*aim*dt;p.red=Math.min(1,p.red+P*(.25*near+.75*aim)*dt*.07);
      const q=p.plug;if(!q){dirty=true;continue;}
      const F=P*aim,going=q.e>q.e0+.04,th=(.2+.5*q.hard)*(going?.5:1)*(q.stub?1.18:1);
      /* 埋まった角栓：押しつづけると、少しずつ上がってくる。硬い角栓：ゆるむまで動かない */
      if(q.dp>0){if(F>th*.55){q.dpp=1;deepUp(p,q,(F-th*.55)*dt*DEEP_K/DEEPM);}continue;}
      if(q.hd&&q.lo<1){if(F>th*.7)loosen(p,q,(F-th*.7)*dt*HARD_K,gt);continue;}
      if(F>th){
        /* にゅる、にゅる：でこぼこが出口にかかるたびに、少し引っかかる。根元は細いので、最後はするっと抜ける */
        /* 白くてやわらかい角栓：にゅる……にゅるっ、と波をうって速く出る（太い所が出口を通るたびに、いちど止まりかける） */
        const sf=q.kind==='soft',pulse=sf?.22+.78*Math.pow(.5+.5*Math.sin(q.e*q.L*2300+q.seed*23),1.6):.5+.5*(.5+.5*Math.sin(q.e*q.L*5200+q.seed*40)),fin=1+3.2*ss(.74,1,q.e),soft=1+.5*(1-q.hard);
        const v=(F-th)*V0*pulse*fin*soft*(sf?2.1:1),de=v*dt/q.L,e1=q.e+de;ev.move+=v*1000;q.moved=1;if(sf)ev.soft=1;
        /* 途中で折れる：やわらかい角栓の弱い所を、速く通したとき（強く押しこんで、いきおいよく出した）。または、出かかった所を輪で横にこすったとき */
        const snapFast=((q.weak&&q.e<q.weak&&e1>=q.weak)||(q.weak2&&q.e<q.weak2&&e1>=q.weak2))&&v/pulse>VSNAP*(q.kind==='long'?.34:q.big?.42:1),   /* 大物は、プッシャーだと途中で折れやすい（ピンセットでゆっくり抜くと根元まで） */shear=going&&q.e<.8&&vlat>.012&&d>RIN*.9&&Math.random()<(1.1-q.hard)*dt*vlat*140;
        if((snapFast||shear)&&!p.acne&&(q.e-q.e0)*q.L>.0004){snap(p,q,dir);ev.breaks.push(p);dirty=true;continue;}
        /* 2026-12-09：ニキビは折らない（膿はひとつながり。折れると、毛穴の中に見えない stub が残り、数だけ減らなくなる） */
        q.e=e1;if(q.e>=1){q.e=1;release(p,q,dir);ev.pops.push(p);}
        dirty=true;}}
    return ev;}
  /* 新しい種類の共通の動き（2026-12-08）。gori・emerge は main.js が毎コマ drain で受けとって、音とふるえにする */
  const gori=[],emerge=[];
  function loosen(p,q,k,now,ra){if(!(now-q.lt<160)||(ra&&now-(q.la||0)>=ra)){q.lim=Math.min(1,q.lo+HARD_STEP);q.la=now;}q.lt=now;const a=q.lo;q.lo=Math.min(q.lim,q.lo+k);p.red=Math.min(1,p.red+k*.25);
    if(Math.floor(q.lo*3+1e-6)>Math.floor(a*3+1e-6))gori.push({p,k:q.lo});if(q.lo>=1){q.lo=1;q.hard*=.8;}dirty=true;}
  function deepUp(p,q,k){q.dp=Math.max(0,q.dp-k);p.red=Math.min(1,p.red+k*.3);if(q.dp<=0){q.dp=0;q.vis=1;q.e=q.e0;emerge.push(p);}dirty=true;}
  /* 抜けた：その場でたおれて、肌の上にねる。毛穴は開いたまま */
  function release(p,q,dir){q.free=1;q.phv=0;q.ph=.002;if(dir&&dir.lengthSq()>1e-10){const t=new V3(dir.x,dir.y,dir.z).addScaledVector(new V3(p.nx,p.ny,p.nz),-(dir.x*p.nx+dir.y*p.ny+dir.z*p.nz));if(t.lengthSq()>1e-10){t.normalize();q.tx=lerp(q.tx,t.x,.6);q.ty=lerp(q.ty,t.y,.6);q.tz=lerp(q.tz,t.z,.6);}}
    p.plug=null;p.open=1;p.red=Math.min(1,p.red+.3);st.out++;st.long=Math.max(st.long,q.L);if(p.acne){p.tight=Math.max(p.tight,.75);q.col=[.44,.03,.04];}after(p);}
  /* あとから出る白（大物が抜けたあと、同じ毛穴の奥から、白くてやわらかいのがもう1本。押しつづけると、にゅるにゅる出てくる） */
  /* 角栓がぬけた瞬間（押し出す・ティッシュ・ピンセット・パック・ヘラのどれも、ここを通る）。
     2026-12-06 に一度、ぬけた所で引きしめ（tight・tv）を 0 にもどした（ご意見箱「途中で引きしめてから取った毛穴も、引きしまっている」）。
     2026-12-08、作者の判断でやめた：化粧水・シートマスクで先に引きしめてから取りにもどると、取ったあとも毛穴が目立たない、のが公開したての動きで、
     遊びこむ人に好評だった。cool・soakCool は角栓の残っている毛穴にもたまり、ぬけた瞬間にその引きしめのまま見える（数えるのは plugs.cooled、ぬけた毛穴だけ） */
  function after(p){if(p.acne){(function(){const r0=(p.ar||.0018)*.55;burst(p,r0);blood(p,r0);})();}const a=p.after;if(!a||p.aft)return;p.aft=1;const q={p,r:a.r,L:a.L,e:a.e0,e0:a.e0,ph:0,phv:0,free:0,ox:a.ox,hard:a.hard,weak:0,col:a.col,seed:a.seed,kap:a.kap,tx:p.tx,ty:p.ty,tz:p.tz,moved:0,vis:1,big:0,kind:'soft',hair:null,aft:1};p.plug=q;PL.push(q);dirty=true;}
  /* 折れた：出ていた分だけがたおれてねる。のこりは毛穴の中（頭は黒くない、短い角栓） */
  function snap(p,q,dir){const k=q.e;const top={p,r:q.r,L:q.L*k,e:1,e0:0,ph:.002,phv:0,free:1,ox:q.ox,hard:q.hard,weak:0,col:q.col,seed:q.seed,kap:q.kap*1.3,tx:q.tx,ty:q.ty,tz:q.tz,vis:1,piece:1,kind:q.kind};
    /* 折れたかけらは、根元側の太さが残りの出口と同じになるよう、太さはそのまま（先細りの式は s から作るので、短くなったぶん少し細く見える） */
    PL.push(top);q.L=q.L*(1-k);q.r*=.92;q.e=.02;q.e0=.02;q.ox=0;q.weak=0;q.stub=1;q.seed=(q.seed*7.13+.31)%1;st.broke++;p.red=Math.min(1,p.red+.25);}
  /* 毎コマ：たおれる動き、毛穴がしぼむ、赤みが引く */
  let gt=0;   /* ゲームの時計（ミリ秒）。硬い角栓のゆるみは、これで数える（画面のコマ数にかかわらず同じに） */
  function step(dt){gt+=dt*1000;let live=false;
    /* 2026-12-09：ニキビの角栓に見えない stub（折れた残り）が残っていたら、その場で押し出して数から外す（数が減らない不具合の後始末） */
    for(const p of pores){const q=p.plug;if(q&&p.acne&&q.stub){release(p,q,null);live=true;}}
    for(const p of pores){const q=p.plug;if(q&&q.dp>0&&q.dp<1){if(q.dpp)q.dpp=0;else q.dp=Math.min(1,q.dp+dt*DEEP_BACK);live=true;}}   /* 埋まった角栓：はなすと、少しずつ沈みもどる */
    for(const q of PL){if(q.free&&!q.held&&q.ph<1){q.phv+=(1-q.ph)*90*dt-q.phv*9*dt;q.ph=Math.min(1,q.ph+q.phv*dt*6+dt*1.6);live=true;}}   /* ニキビの膿の粒も、押し出されたあと、毛穴のよこにたおれる */
    for(const p of pores){if(p.tv<p.tight){p.tv=Math.min(p.tight,p.tv+(p.tight-p.tv)*(1-Math.exp(-dt*4.5))+dt*.05);live=true;}   /* 引きしめ：たたいてから 0.5秒ほどで、じわっと引きしまる */
      if(!p.plug&&p.open>.42){p.open=Math.max(.42,p.open-dt*p.open*.045);live=true;}if(p.red>.002){p.red*=Math.exp(-dt/(p.plug?26:48));live=true;}}
    if(pusStep(dt)){dirty=true;live=true;}
    if(live)dirty=true;if(dirty)upload();return live;}
  /* ふきとる：肌の上にねている角栓をかたづける */
  function wipe(){let n=0;for(let i=PL.length-1;i>=0;i--)if(PL[i].free&&!PL[i].held){PL.splice(i,1);n++;}dirty=true;return n;}
  /* ウェットティッシュで拭きとる（技術試作4）：肌の上にねている角栓と、半分より出ている角栓のうち、fn(q,p) が true のものを外して返す。出かけの角栓は、そのまま抜ける */
  function take(fn){const out=[];for(let i=PL.length-1;i>=0;i--){const q=PL[i],p=q.p;if(q.held||q.tug||!q.vis)continue;if(!(q.free||(!q.stub&&q.e>.45)))continue;if(!fn(q,p))continue;PL.splice(i,1);
      if(!q.free){p.plug=null;p.open=1;p.red=Math.min(1,p.red+.2);st.out++;st.long=Math.max(st.long,q.L);after(p);}out.push(q);}if(out.length)dirty=true;return out;}
  /* ===== ピンセット（2026-12-03 アップデート） =====
     つまめる：まだ毛穴の中にいる角栓は、ぜんぶ（2026-12-03、作者の希望：初めての人はピンセットで全部とれると思うので、つまめる・つまめないの差はつけない） */
  const GRAB_MIN=0;
  const grabbable=q=>q&&!q.free&&!q.held&&!(q.dp>0);
  /* c のまわり R の中で、いちばん近い、つまめる角栓の毛穴 */
  function nearGrab(c,R){let best=null,bd=R;for(const p of pores){const q=p.plug;if(!grabbable(q))continue;const d=Math.hypot(p.x-c.x,p.y-c.y,p.z-c.z);if(d<bd){bd=d;best=p;}}return best;}
  /* 引く：d＝ピンセットの先の、毛穴からの距離（m）、dir＝毛穴からピンセットの先への向き（ワールド）。
     角栓は、引いた距離と出ている長さの差（はり T）に合わせて、すこしずつ出てくる。はりがあるあいだは、のびて細く見える。
     速く引きすぎて、はりが強すぎると途中で折れる（やわらかい角栓・弱い所ほど折れやすい）。根元は細いので、最後はするっと抜ける。
     返り：{v＝出てきた速さ mm/秒, T＝はり, res＝''｜'out'（根元まで）｜'broke'（折れた。piece＝ピンセットに残ったかけら）} */
  const _dn=new V3(),_dt=new V3();
  function tug(p,d,dir,dt){const q=p.plug,ev={v:0,T:0,res:'',piece:null};if(!q)return ev;
    if(q.dp>0)return ev;
    if(q.hd&&q.lo<1){const T=Math.max(0,d-q.e*q.L);ev.T=T;if(T>.0002)loosen(p,q,Math.min(T,.0012)*dt*900,gt);return ev;}   /* 硬い：ピンセットで引くたびに少しずつゆるむ（出てこない） */
    q.tug=1;
    if(q.tx0===undefined){q.tx0=q.tx;q.ty0=q.ty;q.tz0=q.tz;}
    const out=q.e*q.L,T=Math.max(0,d-out);ev.T=T;
    /* 出てくる速さ（はり 1m あたり、毎秒）。大物は重く、ゆっくりしか出てこない */
    const fin=1+2.4*ss(.8,1,q.e),soft=1+.5*(1-q.hard),k=4.6*fin*soft/(.35+q.hard)*(q.big?.8:1);
    const dOut=Math.min(T,T*k*dt);
    /* 折れるはり：かたい角栓ほど強い。弱い所を通るあいだは、8割に。
       目安（いつもの見え方で 1px＝約0.135mm）：ふつうの角栓は 毎秒60px くらいまでなら抜ける、大物は弱い所で 毎秒45px くらいまで（長いので、引く距離も長い） */
    let Tb=lerp(.0009,.0016,q.kind==='soft'?Math.max(q.hard,.4):q.hard)*(q.big?1.3:1);   /* やわらかい角栓は、のびるので、ふつうの角栓なみにはちぎれない */if(q.weak&&q.e>q.weak-.25&&q.e<q.weak+.06)Tb*=.8;if(q.weak2&&q.e>q.weak2-.2&&q.e<q.weak2+.05)Tb*=.8;if(q.kind==='long')Tb*=.85;if(q.stub)Tb*=.85;
    if(T>Tb&&out>.0003&&!p.acne){ev.piece=tsnap(p,q);ev.res='broke';dirty=true;return ev;}   /* ニキビは、強く引いても折れずに根元まで抜ける */
    q.e+=dOut/q.L;ev.v=dt>0?dOut/dt*1000:0;
    if(q.e>=.999){q.e=1;pluck(p,q);ev.res='out';dirty=true;return ev;}
    /* 見た目：はりのぶん長く・細く。外に出た分は、ピンセットの先の向きにかたむける */
    _dn.set(p.nx,p.ny,p.nz);const cs=clamp(dir.x*_dn.x+dir.y*_dn.y+dir.z*_dn.z,-1,1),a=Math.min(1.35,Math.acos(cs));
    _dt.copy(dir).addScaledVector(_dn,-cs);if(_dt.lengthSq()>1e-10){_dt.normalize();q.tx=_dt.x;q.ty=_dt.y;q.tz=_dt.z;}
    q.ph=-a/1.5708;const Ld=q.L+T,dd=Math.max(d,out);q.Ld=Ld;q.ed=Math.min(1,dd/Ld);q.rs=Math.sqrt(clamp(out/(out+T*1.6),.32,1));q.kd=Math.min(q.kap,40);dirty=true;return ev;}
  /* はなした（途中まで）：出た分はそのまま、毛穴から立ったまま */
  function untug(p){const q=p&&p.plug;if(!q)return;q.tug=0;delete q.pe0;q.ph=0;q.Ld=null;q.ed=null;q.rs=null;q.kd=null;if(q.tx0!==undefined){q.tx=q.tx0;q.ty=q.ty0;q.tz=q.tz0;}dirty=true;}
  /* 根元まで抜けた：毛穴は開いたまま。角栓はピンセットの先にぶら下がる（held。場所 at は main.js が毎コマ決める） */
  function pluck(p,q){p.plug=null;p.open=1;p.red=Math.min(1,p.red+.32);st.out++;st.tw++;st.long=Math.max(st.long,q.L);after(p);
    q.free=1;q.held=1;q.tug=0;q.ph=0;q.e=1;q.Ld=null;q.ed=null;q.rs=null;q.kd=Math.min(q.kap,60);q.at={x:p.x,y:p.y,z:p.z,nx:p.nx,ny:p.ny,nz:p.nz};}
  /* 引いていて折れた：出ていた分はピンセットに残り、のこりは毛穴の中（頭が黒くない、短い角栓） */
  function tsnap(p,q){const k=q.e,piece={p,r:q.r,L:q.L*k,e:1,e0:0,ph:0,phv:0,free:1,held:1,ox:q.ox,hard:q.hard,weak:0,col:q.col,seed:q.seed,kap:q.kap*1.3,kd:50,tx:q.tx,ty:q.ty,tz:q.tz,vis:1,piece:1,kind:q.kind,at:{x:p.x,y:p.y,z:p.z,nx:p.nx,ny:p.ny,nz:p.nz}};
    PL.push(piece);untug(p);q.L=q.L*(1-k);q.r*=.92;q.e=.02;q.e0=.02;q.ox=0;q.weak=0;q.stub=1;q.seed=(q.seed*7.13+.31)%1;delete q.tx0;st.broke++;p.red=Math.min(1,p.red+.3);return piece;}

  /* ===== 毛穴パック（2026-12-03 アップデート） =====
     パックについた角栓は、パックが持ちあがるにつれて毛穴からのびて出てくる。d＝毛穴からパックのついた所までの距離（m）、dir＝その向き。
     full＝根元まで抜ける角栓（d が角栓の長さに届くと抜けて、パックにつく）。そうでないものは、d が snapD に届いたところで折れて、出た分だけパックにつく（のこりは毛穴の中）。
     はりや速さでは決めない（どれが抜けるかは、はがし始めたときに main.js が決める。ゆっくりはがすほど、蒸しタオルをするほど、抜けやすい）
     返り：{res＝''｜'out'｜'broke', piece＝パックについた角栓} */
  function ptug(p,d,dir,full,snapD){const q=p.plug,ev={res:'',piece:null};if(!q||q.dp>0)return ev;if(p.acne)full=true;   /* ニキビは折らずに、ぜんぶ取る */if(q.hd&&q.lo<1){full=false;snapD=Math.min(snapD,(q.pe0===undefined?q.e:q.pe0)*q.L+.0003);}q.tug=1;if(q.tx0===undefined){q.tx0=q.tx;q.ty0=q.ty;q.tz0=q.tz;}if(q.pe0===undefined)q.pe0=q.e;
    const L=q.L;
    if(full&&d>=L*.995){p.plug=null;p.open=1;p.red=Math.min(1,p.red+.3);st.out++;st.pk++;st.long=Math.max(st.long,L);after(p);
      q.free=1;q.held=1;q.tug=0;q.ph=0;q.e=1;q.Ld=null;q.ed=null;q.rs=null;q.kd=null;q.at={x:p.x,y:p.y,z:p.z,nx:p.nx,ny:p.ny,nz:p.nz};delete q.tx0;delete q.pe0;ev.res='out';ev.piece=q;dirty=true;return ev;}
    if(!full&&d>=snapD){q.e=clamp(d/L,.02,.97);ev.piece=psnap(p,q);ev.res='broke';dirty=true;return ev;}
    q.e=Math.max(q.pe0,Math.min(.995,d/L));
    /* 見た目：出た分（d）だけのびて、パックの向きへかたむく。折れる角栓は、折れる前に少し細くなる */
    _dn.set(p.nx,p.ny,p.nz);const cs=clamp(dir.x*_dn.x+dir.y*_dn.y+dir.z*_dn.z,-1,1),a=Math.min(1.35,Math.acos(cs));
    _dt.copy(dir).addScaledVector(_dn,-cs);if(_dt.lengthSq()>1e-10){_dt.normalize();q.tx=_dt.x;q.ty=_dt.y;q.tz=_dt.z;}
    q.ph=-a/1.5708;q.Ld=L;q.ed=Math.min(1,Math.max(d,1e-5)/L);const o0=q.pe0*L,k=full?0:clamp((d-o0)/Math.max(1e-5,snapD-o0),0,1);q.rs=Math.sqrt(clamp(1-.55*k*k*k,.4,1));q.kd=Math.min(q.kap,40);dirty=true;return ev;}
  /* パックで折れた：出ていた分がパックにつき、のこりは毛穴の中（頭が黒くない、短い角栓）。「途中で折れた」には数えない（パックは頭をとるもの） */
  function psnap(p,q){const k=q.e,piece={p,r:q.r,L:q.L*k,e:1,e0:0,ph:0,phv:0,free:1,held:1,ox:q.ox,hard:q.hard,weak:0,col:q.col,seed:q.seed,kap:q.kap*1.3,kd:50,tx:q.tx,ty:q.ty,tz:q.tz,vis:1,piece:1,kind:q.kind,at:{x:p.x,y:p.y,z:p.z,nx:p.nx,ny:p.ny,nz:p.nz}};
    PL.push(piece);untug(p);q.L=q.L*(1-k);q.r*=.92;q.e=.02;q.e0=.02;q.ox=0;q.weak=0;q.stub=1;q.seed=(q.seed*7.13+.31)%1;delete q.tx0;st.pkHead++;p.red=Math.min(1,p.red+.22);return piece;}
  /* ===== ヘラ（2026-12-05、技術試作。ご意見箱の「一気に出す道具」から） =====
     ヘラの刃が近づくと、毛穴の角栓が押し出される（歯みがきのチューブを、根元からしごくのと同じ。どこまで出すかは main.js が決めて、hsqueeze で進める）。
     刃が通りすぎたとき、根元まで出ていた角栓は、刃の上にすくわれる（hlift。held＝場所 at は main.js が毎コマ決める）。
     途中までの角栓は、出ていた分だけ刃先でこそげとられて刃にのり、のこりは毛穴の中（hsnap。頭が黒くない、短い角栓。パックと同じく「途中で折れた」には数えない）。
     肌の上にねている角栓（プッシャーで抜けたもの・折れたかけら）も、刃ですくえる（hscoop） */
  function hsqueeze(p,e,o){const q=p.plug;if(!q||q.held||q.tug)return 0;   /* o＝{ra 当てつづけたとき次のひとゆるみまでのミリ秒, dk 埋まったのが上がる速さの倍}（吸引器・ヘラ） */
    if(q.dp>0){q.dpp=1;deepUp(p,q,HS_DEEP*(o&&o.dk||1)/DEEPM);return 0;}   /* 埋まった角栓：ヘラ・吸引器を当てつづけると上がってくる */
    if(q.hd&&q.lo<1){if(e>q.e)loosen(p,q,HS_HARD,gt,o&&o.ra);return 0;}   /* 硬い角栓：通すたびに少しずつゆるむ */
    if(e<=q.e)return 0;const d=(Math.min(1,e)-q.e)*q.L;q.e=Math.min(1,e);q.moved=1;p.red=Math.min(1,p.red+d*26);dirty=true;return d;}
  function hlift(p){const q=p.plug;if(!q||q.held||q.tug||q.dp>0||(q.hd&&q.lo<1))return null;p.plug=null;p.open=1;p.red=Math.min(1,p.red+.22);st.out++;st.hr++;st.long=Math.max(st.long,q.L);after(p);
    q.free=1;q.held=1;q.ph=0;q.e=1;q.Ld=null;q.ed=null;q.rs=null;q.kd=null;q.at={x:p.x,y:p.y,z:p.z,nx:p.nx,ny:p.ny,nz:p.nz};dirty=true;return q;}
  function hsnap(p){const q=p.plug;if(!q||q.held||q.tug||q.dp>0||(q.hd&&q.lo<1))return null;const k=q.e,piece={p,r:q.r,L:q.L*k,e:1,e0:0,ph:0,phv:0,free:1,held:1,ox:q.ox,hard:q.hard,weak:0,col:q.col,seed:q.seed,kap:q.kap*1.3,kd:50,tx:q.tx,ty:q.ty,tz:q.tz,vis:1,piece:1,kind:q.kind,at:{x:p.x,y:p.y,z:p.z,nx:p.nx,ny:p.ny,nz:p.nz}};
    PL.push(piece);q.L=q.L*(1-k);q.r*=.92;q.e=.02;q.e0=.02;q.ox=0;q.weak=0;q.stub=1;q.seed=(q.seed*7.13+.31)%1;p.red=Math.min(1,p.red+.18);dirty=true;return piece;}
  function hscoop(q){if(!q||!q.free||q.held)return null;const p=q.p;q.held=1;q.ph=0;q.phv=0;q.at={x:p.x,y:p.y,z:p.z,nx:p.nx,ny:p.ny,nz:p.nz};st.hr++;dirty=true;return q;}
  /* ピンセットから離した（ティッシュに置いた） */
  /* 吸引器（2026-12-07）：根元まで吸い出された角栓を、ノズルの中へ（slift。hlift と同じで、数える先が st.su）。肌の上にねている角栓も吸える（sscoop） */
  function slift(p){const q=p.plug;if(!q||q.held||q.tug||q.dp>0||(q.hd&&q.lo<1))return null;p.plug=null;p.open=1;p.red=Math.min(1,p.red+.22);st.out++;st.su++;st.long=Math.max(st.long,q.L);after(p);
    q.free=1;q.held=1;q.ph=0;q.e=1;q.Ld=null;q.ed=null;q.rs=null;q.kd=null;q.at={x:p.x,y:p.y,z:p.z,nx:p.nx,ny:p.ny,nz:p.nz};dirty=true;return q;}
  function sscoop(q){if(!q||!q.free||q.held)return null;const p=q.p;q.held=1;q.ph=0;q.phv=0;q.at={x:p.x,y:p.y,z:p.z,nx:p.nx,ny:p.ny,nz:p.nz};st.su++;dirty=true;return q;}
  function drop(q){const i=PL.indexOf(q);if(i>=0)PL.splice(i,1);dirty=true;}
  /* ===== 仕上げの引きしめ（2026-12-04） =====
     冷やしたコットンでたたいた：c のまわり R の毛穴が引きしまる（まんなかの半分はいっぺんに、ふちへ行くほど少し）。返り：引きしまった割合が増えた毛穴の数 */
  /* 2026-12-04 ご意見箱（仕上げが大不評）：ふちの毛穴も1〜2回で引きしまるように強め、数えるのは「角栓がぬけた毛穴」だけ（角栓が残っている毛穴は、コットンでは変わらないので数えない）。
     cooled＝ぬけた毛穴のうち、引きしまったものの割合（ぬけた毛穴がなければ 1）。coolAll＝のこりを、ぜんぶ引きしめる（仕上がりの光といっしょに） */
  function cool(c,R,k=1){let n=0;for(const p of pores){const d=Math.hypot(p.x-c.x,p.y-c.y,p.z-c.z);if(d>R)continue;const f=1-ss(R*.6,R,d),t=Math.min(1,p.tight+f*1.6*k);if(t>p.tight){p.tight=t;n++;}}if(n)dirty=true;return n;}
  /* シートマスクの下：ゆっくり引きしまる（2026-12-05）。list＝[[毛穴, 1秒あたりの量]...] */
  function soakCool(list,dt){let n=0;for(const [p,r] of list){if(p.tight>=1)continue;p.tight=Math.min(1,p.tight+r*dt);n++;}if(n)dirty=true;return n;}
  function coolAll(){let n=0;for(const p of pores){if(p.plug)continue;if(p.tight<1){p.tight=1;n++;}}if(n)dirty=true;return n;}
  /* 鼻ぜんぶのうち、引きしめた毛穴の割合（0〜1。tight が 0.75 以上を数える） */
  const cooled=()=>{let a=0,n=0;for(const p of pores){if(p.plug)continue;n++;if(p.tight>=.75)a++;}return n?a/n:1;};
  function setTint(c,o){TINT.value.set(c,o);}
  const left=()=>pores.reduce((a,p)=>a+(p.plug?1:0),0);
  function setLook(size,len,colr,oil){LOOK.value.set(size,len,colr,oil);}
  reset();
  return {g,plugMesh,poreMesh,pores,PL,st,bind,reset,press,step,drainGori:()=>gori.splice(0),setDeep:m=>{DEEPM=m;},drainEmerge:()=>emerge.splice(0),wipe,take,left,setLook,setTint,LOOK,TINT,upload:()=>{dirty=true;},tris:()=>[B0,B1,BH].reduce((a,B)=>a+(B?B.n*B.nt:0),0),kinds:()=>({std:B0.n,soft:B1?B1.n:0,hair:BH?BH.n:0}),
    push:burst,tears,pusCount:()=>PUS.length,setPusH:h=>{pusMat.uniforms.uH.value=h;},
    grabbable,nearGrab,tug,untug,drop,GRAB_MIN,ptug,cool,cooled,coolAll,soakCool,hsqueeze,hlift,hsnap,hscoop,slift,sscoop};
}
