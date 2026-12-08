/* 鼻の角栓除去（仮）技術試作1（2026-12-03、枝 kakusen-prototype）
   メイクシミュレーターのリアルな顔（共通の頭）で、部長の鼻の角栓をコメドプッシャーで押し出す所だけ。
   - 共通の頭（../common/head/）は読むだけ。肌が沈む・弾む（skin.js の press）の式には、ここで「輪の形の沈み」を足している（ringPatch。もとのファイルは書きかえない）
   - 眉・まつげ（../common/head/eye/・brows.js・surf.js）とターバン（../facemake/dress.js）も読むだけ
   - 1本指＝いつもプッシャー、2本指＝ずらす・つまんで寄り引き（メイクシミュレーターと同じ作法）
   - 指の記録が残る不具合の直し（resetPts・lostpointercapture・blur・visibilitychange）は最初から入れてある（アイメイク_引っ越し一覧の表0）
   # のうしろ：size=1024（肌の絵を小さく焼く。確かめ用） */
import * as THREE from '../common/three.module.min.js';
import {loadHead,loadAO,loadKnobs,applyKnobs,normalsOf} from '../common/head/fitted.js?v=6';
import {createSkin,SKINS} from '../common/head/skin.js?v=5';
import {createSurf,boundFace} from '../common/head/surf.js';
import {placePores,createPlugs,noseW,noseTri,PRM,PRESS_PARS,pressGL,NOSES,BOSS_MIX,acneSpots,faceSurface} from './plugs.js?v=25';
import {createTweezers} from './tweezers.js?v=2';
import {createPusher} from './pusher.js?v=5';
import {createTissue} from './tissue.js?v=7';
import {createPack} from './pack.js?v=3';
import {createCotton} from './cotton.js?v=2';
import {createLotion} from './lotion.js?v=1';
import {createMask} from './mask.js?v=1';
import {albumAdd,albumInit} from './album.js?v=5';
import {createHera} from './hera.js?v=1';
import {createSuction} from './suction.js?v=4';
import {createPaper} from './paper.js?v=2';
import {createSounds} from './sound.js?v=2';

const $=s=>document.querySelector(s),canvas=$('#c'),busy=$('#busy');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,k)=>a+(b-a)*k,ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const HP=new URLSearchParams(location.hash.slice(1)),LOCAL=!/(^|\.)oichikonnyaku\.com$/.test(location.hostname),DEV=LOCAL&&HP.has('dev');   /* DEV＝開発用の数字を出す（確認用の画面で #dev を付けたときだけ。12-07 夜、作者の「調整をひらくと文字が出て、帯をたたむと重なる」から） */
const store={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(e){return d;}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}};
let CNT_ON=store.get('kakusen_cnt',1)!==0;const CN={sig:'',long:0};   /* のこりの本数を出すか（cntUI の上の説明） */
/* お客さま（2026-12-04、ほかの人。技術試作）：#who=shin・#who=senpai（?who= でも）。なければ、スマホに覚えた人（kakusen_who。えらぶ画面はまだない）、それもなければ部長。
   人ごとの鼻の数字と角栓の配合は plugs.js の NOSES、肌の焼き方は BAKE。#mix＝部長にも新しい種類を少しまぜる案（作者が見て決める） */
/* 専務を出すか（2026-12-08、作者の希望：専務は吸引器より話題になりそうなので、木・金あたりに作者の好きな時刻に出す。
   専務・専務のためのもの（赤ら鼻・硬い／埋まった／長い角栓、つまみの 赤ら鼻・硬さ・埋まり具合・めずらしい角栓）は、SENMU_ON が false のあいだ出さない。
   出すときは SENMU_ON を true にするだけ（index.html の .smu を隠す CSS も html.smu で外れる）。確認用の画面（本番以外）だけ #senmu で先に見られる） */
const SENMU_ON=true;if(SENMU_ON)document.documentElement.classList.add('smu');   /* 2026-12-09：ローカル版で専務を出す（作者の希望で追加） */
const WHOS=['boss','shin','senpai','senmu','shacho'],WNAME={boss:'部長',shin:'新卒',senpai:'先輩',senmu:'専務',shacho:'社長'},WHO=(()=>{const q=new URLSearchParams(location.search).get('who')||HP.get('who');if(WHOS.includes(q))return q;const v=store.get('kakusen_who','boss');return WHOS.includes(v)?v:'boss';})();
/* 専務（2026-12-08、枝 hanakakusen-senmu。ご意見箱の「部長より上を」から）：顔は新しく作らず、部長の頭（data/boss）に共通の頭の「顔の形のつまみ」（fitted.js の applyKnobs）をかけた形。
   目・眉・まつげは部長のまま（目の大きさのつまみはない）。肌の数字は skin.js を書きかえず、BAKE の over（地の色・てかり・毛穴・しみ・くすみ・赤み）で渡す。小鼻が広いぶん dax（小鼻の幅の差）を足す。
   赤ら鼻（小鼻・鼻先だけの赤み）は skin.js にないので、ringPatch で肌の材質に足す（専務のときだけ。ほかの人の式は変えない）。数字は Claude の下書き、作者が見て直す */
const SENMU={head:'shin',dax:.0022,nr:.5,knobs:{alarWide:2.2,alarSize:18,tipSize:14,noseLong:1.3,noseHigh:1,hump:1.3,bridgeWide:13,jowl:1.4,naso:1.8,eyeBag:1,eyeHole:.8,mouthCorner:.9,hollow:.7,malar:1,chinLong:.8,trough:.7,browBone:.5}};   /* 2026-12-09：頭は新卒のもの（部長と別の顔にする） */
/* 社長（2026-12-09、追加）：部長の頭に、もっと大きな鼻・たるんだあごのつまみ。肌はいちばん油っぽく、赤ら鼻も強い */
const SHACHO={head:'senpai',dax:.0026,nr:.6,knobs:{alarWide:3,alarSize:22,tipSize:22,noseLong:2.2,noseHigh:.8,hump:1.9,bridgeWide:22,jowl:3,naso:2.4,eyeBag:2.4,eyeHole:2,mouthCorner:1.8,hollow:1.3,malar:2.4,chinOut:1.8,chinWide:3.5,chinLong:2.6,trough:1.4,browBone:2}};   /* 2026-12-09：頭は先輩のもの */
/* 部長の頭を使う人（つまみをかける人）。ほかの人は、その人じぶんの頭がある */
const VAR={senmu:SENMU,shacho:SHACHO},VF=VAR[WHO]||null;
const HEADW=VF?VF.head:WHO;   /* 専務＝新卒の頭、社長＝先輩の頭（部長の頭を使いまわさない） */
/* 「調整」の肌のつまみ（段階3）：.5＝そのお客さまの標準。赤ら鼻は専務の .5 から、ほかの人は 0 から（.5 より上で足す）。テカリは焼くときの shine を倍・半分へ */
const lk5=v=>v==null?.5:v,nrVal=()=>{const v=lk5(S.look.nr),b=VF?VF.nr:0;return b*Math.min(1,v/.5)+Math.max(0,(v-.5)/.5)*.6;},nrUse=()=>!!VF||lk5(S.look.nr)>.504;
const bakeOver=()=>{const b=Object.assign({},BAKE[WHO]),v=lk5(S.look.shine);if(Math.abs(v-.5)>.004)b.shine=Math.min(1.6,(b.shine||0)*Math.pow(2,(v-.5)*2));return b;};
const tnOf=()=>({dirt:lk5(S.look.dirt),len:lk5(S.look.len),hrd:lk5(S.look.hrd),nk:lk5(S.look.nk),hair:lk5(S.look.hair)});   /* 頭・目・さえぎりのファイルは部長のもの */
const BAKE={boss:{shine:.55,pore:1.7,acne:7,acneS:.7,acneZ:0},shin:{shine:.5,pore:1.35,acne:11,acneS:.7,acneZ:0},senpai:{shine:.26,pore:.75,acne:4,acneS:.68,acneZ:0},senmu:{shine:1,pore:2.3,base:[201,166,142],spot:16,dull:.22,red:.2,under:.9,acne:15,acneS:.72,acneZ:0},shacho:{shine:1.15,pore:2.6,base:[193,155,128],spot:20,dull:.28,red:.24,under:1.1,acne:20,acneS:.75,acneZ:0}};
const ACNE_OF=who=>acneSpots(Object.assign({},BAKE[who]));   /* 肌に焼くニキビと同じ場所（plugs.js の acneSpots＝skin.js と同じ乱数） */
const MIX=WHO==='boss'&&!HP.has('nomix')?(SENMU_ON?BOSS_MIX:Object.assign({},BOSS_MIX,{nk:null})):null;   /* 部長にも毛まじりとあとから白を少し（作者の OK、12-04）。#nomix で前の部長（手元の見比べ用） */
let touch=matchMedia('(pointer:coarse)').matches||(navigator.maxTouchPoints>0&&!matchMedia('(any-pointer:fine)').matches);
/* 指かどうか（2026-12-06、ご意見箱「Android で道具の位置をずらしても、指と同じ位置に出る」から）。
   道具を指の上にずらすのは pointerType が mouse でないときだけ。端末によっては指でも mouse と届くことがある（Android のタブレット・ペン対応の機種・アプリの中のブラウザなど）。
   その直前（0.8秒以内）に touchstart が来ていたら、または sourceCapabilities.firesTouchEvents（Chrome）なら、指としてあつかう。指の端末と分かったら body.touch も付ける（道具の位置の行を出す） */
let lastTouch=-1e9;
document.addEventListener('touchstart',()=>{lastTouch=performance.now();if(!touch){touch=true;document.body.classList.add('touch');}},{capture:true,passive:true});
const ptype=e=>e.pointerType==='mouse'&&(performance.now()-lastTouch<800||(e.sourceCapabilities&&e.sourceCapabilities.firesTouchEvents))?'touch':(e.pointerType||'touch');
/* 軽い画質（2026-12-04、ご意見箱の「顔が出ない・白いまま」（Android）と「低スペック用の設定を」から）：肌の絵 1024、描く細かさ 1.25 倍まで、かげの地図 1024。
   「調整」の「画質」でえらぶ（kakusen_lite：1＝軽く、0＝ふつう）。えらんでいないスマホは、前回さいごまで読みこめなかった・3Dの画面が消えたことがあると、次から自動で軽くする（kakusen_boot_pend・kakusen_lite_auto） */
const LITE_PICK=store.get('kakusen_lite',null),BOOT_PEND=store.get('kakusen_boot_pend',0);
if(LITE_PICK==null&&BOOT_PEND)store.set('kakusen_lite_auto',1);
const LITE=HP.has('lite')||LITE_PICK===1||(LITE_PICK==null&&!!store.get('kakusen_lite_auto',0));
const SKIN_SIZE=HP.get('size')==='1024'||LITE?1024:2048;
store.set('kakusen_boot_pend',1);   /* さいごまで読めたら 0 にもどす（boot のおわり） */

/* ===== 場面 ===== */
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:LOCAL});renderer.setPixelRatio(Math.min(devicePixelRatio||1,LITE?1.25:2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;   /* かげの地図は、見る向きが変わったときだけ作り直す（押しているあいだは作り直さない。軽くするため） */
renderer.toneMapping=THREE.NeutralToneMapping;renderer.toneMappingExposure=1.06;
/* GPU の名前（GA4 の game_start・context_lost・boot_ok に gpu として送る。読めなければ空） */
const GPU=(()=>{try{const gl=renderer.getContext(),x=gl.getExtension('WEBGL_debug_renderer_info');return String(x?gl.getParameter(x.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)).slice(0,60);}catch(e){return '';}})();
const scene=new THREE.Scene();scene.background=new THREE.Color(0xD6D0C6);
const cam=new THREE.PerspectiveCamera(12,1,.05,6);
const rig=new THREE.Group();scene.add(rig);
const hemi=new THREE.HemisphereLight(0xfff9f3,0xa8a29b,.62),key=new THREE.DirectionalLight(0xfff6ec,2.5),rim=new THREE.DirectionalLight(0xece8e2,.12);rim.position.set(.9,.25,-.8);
for(const l of [key,rim]){rig.add(l);rig.add(l.target);}rig.add(hemi);key.position.set(-.42,.5,.76).normalize().multiplyScalar(.8);
key.castShadow=true;{const s=key.shadow;s.mapSize.set(LITE?1024:2048,LITE?1024:2048);s.camera.left=-.24;s.camera.right=.24;s.camera.top=.26;s.camera.bottom=-.26;s.camera.near=.2;s.camera.far=1.4;s.bias=-.0004;s.normalBias=.0011;s.radius=7;}
const LDIR={value:new THREE.Vector3(0,.5,.8)};

/* 視点：yaw・pitch（度）、tgt（見るまんなか）、span（たての見える幅 m。zoom で割る） */
const NOSE=new THREE.Vector3(0,-.034,.1);
const V={yaw:0,pitch:0,tgt:NOSE.clone(),span:.066,zoom:1},VT=null,LIM={sMin:.011,sMax:.26,yaw:80,pMin:-65,pMax:72};   /* 2026-12-03 公開の準備で広げた（作者：上から見たい人もいる。カメラを自由に） */
/* 見せ場（ティッシュを裏返した所・はがしたパックの裏）を、指で回して・寄って見る（2026-12-05、ご意見箱の整理 12-04 夜の B2-3「取った角栓をじっくり見たい」）。
   q＝遊ぶ人が回した分（カメラから見た向きで持つ。カメラが動いても、画面の上で同じ回り方）、z＝寄り（大きさの倍率）、ox・oy＝画面の上でずらした分（px）。
   見せはじめと、しまうときにもとにもどす（svReset）。near＝見せ場のあいだ（手前の面で切れないように、カメラの描きはじめを近くに） */
const SV={q:new THREE.Quaternion(),z:1,ox:0,oy:0,used:0,w:0,near:0,rot:0,zmax:1,mv:0,drag:null,pin:null};
const VIEWS={care:[0,3,.074],front:[0,0,.066],top:[0,46,.06],right:[42,2,.056],left:[-42,2,.056],under:[0,-38,.056],wide:[0,0,.2]};
let camTo=null,PANEL=150;const PUSH={k:0,c:new THREE.Vector3(),z:.13},TWZ={k:0,s:0,c:new THREE.Vector3()},_tg=new THREE.Vector3();
/* 押しこんでいるあいだ（PUSH.k＝0〜1）は、当てている所（PUSH.c）を中心に、画面ごと少し寄る。当てている所は画面の上で動かない（指の下のまま） */
function place(){const w=canvas.clientWidth||1,h=canvas.clientHeight||1,y=V.yaw*Math.PI/180,p=V.pitch*Math.PI/180,tv=Math.tan(cam.fov*Math.PI/360),asp=w/h,ps1=1-PUSH.z*PUSH.k,ps2=1-TWZ.s*TWZ.k,ps=ps1*ps2,sp=V.span/V.zoom*ps,hv=Math.max(1,h-PANEL),D=Math.max(sp/2/tv,sp*.8/2/(tv*w/hv))*h/hv;
  let tg=V.tgt;if(PUSH.k>0)tg=_tg.copy(V.tgt).sub(PUSH.c).multiplyScalar(ps1).add(PUSH.c);if(TWZ.k>0)tg=_tg.copy(tg).sub(TWZ.c).multiplyScalar(ps2).add(TWZ.c).lerp(TWZ.c,TWZ.k*.8);   /* 画面のまんなかへも寄せる（鼻のはしで抜いても見えるように） */   /* ピンセットで抜いた1本を見せるあいだ（TWZ.k）は、ぶら下がった角栓に寄る */
  cam.aspect=asp;cam.position.set(tg.x+D*Math.sin(y)*Math.cos(p),tg.y+D*Math.sin(p),tg.z+D*Math.cos(y)*Math.cos(p));cam.up.set(0,1,0);cam.lookAt(tg);cam.near=SV.near?.012:Math.max(.02,D-.3);cam.far=D+.6;   /* 見せ場で回す・寄るあいだは、手前の面で切れないように近くまで描く（2026-12-05） */
  cam.setViewOffset(w,h,0,PANEL/2,w,h);   /* 下の板のぶん、顔を上へ寄せる */
  cam.updateProjectionMatrix();cam.updateMatrixWorld();rig.position.copy(tg);
  /* 光はカメラについてくる。ただし上から見るとき（上下 2°より上）は、光の上下を4分の1だけついてこさせる（2026-12-03。そのままだと、光が頭の上のうしろから来て、眉の影が鼻すじにかぶる）。2°以下（今までの見る所）は前と同じ */
  {const pe=V.pitch<=2?p:(2+(V.pitch-2)*.25)*Math.PI/180;rig.rotation.set(-pe,y,0,'YXZ');}rig.updateMatrixWorld(true);
  LDIR.value.copy(key.position).normalize().applyQuaternion(rig.quaternion);}
function clampV(){V.yaw=clamp(V.yaw,-LIM.yaw,LIM.yaw);V.pitch=clamp(V.pitch,LIM.pMin,LIM.pMax);V.zoom=clamp(V.zoom,V.span/LIM.sMax,V.span/LIM.sMin);
  const d=V.tgt.clone().sub(NOSE),m=.03+.06*clamp((V.span/V.zoom-.04)/.2,0,1);d.x=clamp(d.x,-m,m);d.y=clamp(d.y,-m,m*1.6);d.z=clamp(d.z,-.02,.02);V.tgt.copy(NOSE).add(d);}
function setView(k){const q=VIEWS[k];if(!q)return;camTo={yaw:q[0],pitch:q[1],span:q[2],tgt:NOSE.clone(),t:0,from:{yaw:V.yaw,pitch:V.pitch,span:V.span/V.zoom,tgt:V.tgt.clone()}};S.view=k;for(const b of document.querySelectorAll('#views button'))b.classList.toggle('on',b.dataset.v===k);S.dirty=true;}
function camStep(dt){if(!camTo)return;camTo.t=Math.min(1,camTo.t+dt/.45);const k=ss(0,1,camTo.t),f=camTo.from;V.yaw=lerp(f.yaw,camTo.yaw,k);V.pitch=lerp(f.pitch,camTo.pitch,k);V.span=lerp(f.span,camTo.span,k);V.zoom=1;V.tgt.lerpVectors(f.tgt,camTo.tgt,k);if(camTo.t>=1)camTo=null;S.dirty=true;}
const unView=()=>{camTo=null;S.view='';for(const b of document.querySelectorAll('#views button'))b.classList.remove('on');};
const _rc=new THREE.Raycaster(),_pl=new THREE.Plane(),_nv=new THREE.Vector3(),vR=new THREE.Vector3(),vUp=new THREE.Vector3();
function ndc(x,y){const w=canvas.clientWidth,h=canvas.clientHeight;return {x:x/w*2-1,y:-(y/h)*2+1};}
function planePt(x,y,out){const k=PUSH.k;PUSH.k=0;place();PUSH.k=k;_rc.setFromCamera(ndc(x,y),cam);cam.getWorldDirection(_nv);_pl.setFromNormalAndCoplanarPoint(_nv,V.tgt);return _rc.ray.intersectPlane(_pl,out)?out:null;}
function zoomAt(x,y,f){const a=planePt(x,y,new THREE.Vector3());V.zoom*=f;clampV();if(a){const b=planePt(x,y,new THREE.Vector3());if(b)V.tgt.add(a.sub(b));}clampV();unView();S.dirty=true;}
function panPx(dx,dy){place();const D=cam.position.distanceTo(V.tgt),k=2*D*Math.tan(cam.fov*Math.PI/360)/canvas.clientHeight;vR.setFromMatrixColumn(cam.matrixWorld,0);vUp.setFromMatrixColumn(cam.matrixWorld,1);V.tgt.addScaledVector(vR,-dx*k).addScaledVector(vUp,dy*k);clampV();unView();S.dirty=true;}
function orbit(dx,dy){V.yaw-=dx*.4;V.pitch+=dy*.3;clampV();unView();S.dirty=true;}
/* 回す（2026-12-03、作者の希望：カメラを自由に・細かく）：オンのあいだは、1本指でなぞると顔のまわりを回る（押さない）。2本指は今までどおり、ずらす・寄り引き */
const ORB={on:false};
function orbSet(v){ORB.on=!!v;for(const b of document.querySelectorAll('#orb,#careCam'))b.classList.toggle('on',ORB.on);document.body.classList.toggle('orb',ORB.on);if(ORB.on){hover=null;strokeKill();}S.dirty=true;}

/* ===== 状態 ===== */
const LOOK0={all:.75,col:.75,size:1,oil:.75,tint:.3,opa:1,dens:.5,nr:.5,shine:.5,dirt:.5,len:.5,hrd:.5,dp:.5,nk:.5,hair:.5};   /* 2026-12-08 段階3：nr 赤ら鼻・shine テカリ・dirt 角栓の黒さ・len 長さ・hrd 硬さ・dp 埋まり具合・nk 新しい種類の量。.5＝そのお客さまの標準（今までと同じ） */   /* 技術試作5：作者の判断で 大きさ100・角栓の色30・透け具合100（にごる）。dens＝毛穴の密度（.5＝今までの並び） */   /* 技術試作4：作者の判断で 75 に。tint＝角栓の色のつき方、opa＝透けにくさ（作者が自分で調整するつまみ） */   /* 2026-12-03 作者の判断：技術試作2で 100 にしたら砂っぽく見えた。50〜60 くらいがいい → 55 を標準に */
/* 角栓の位置（2026-12-04、作者の判断：毎回ランダム）：遊ぶたびに毛穴の並びの乱数を変える。?seed=16進 か #seed= で決まった並び。手元（localhost・127.0.0.1）の確かめの道具はいつも同じ並び（#rand で手元もランダム） */
const FIXSEED=(()=>{const q=new URLSearchParams(location.search).get('seed')||HP.get('seed');if(q)return (parseInt(q,16)>>>0)||0x4B414B;return /^(localhost|127\.0\.0\.1)$/.test(location.hostname)&&!HP.has('rand')?0x4B414B:0;})();
const newSeed=()=>FIXSEED||((Math.random()*4294967296)>>>0)||1;
const S={seed:newSeed(),dirty:true,view:'front',ready:false,sound:store.get('kakusen_sound',1)?1:0,look:Object.assign({},LOOK0,store.get('kakusen_look5',null)||{},SENMU_ON?{}:{nr:.5,hrd:.5,dp:.5,nk:.5}),t:0,ms:0,fps:0,ring:false};
let tis=null,towel=null,tstroke=null,tweez=null,pack=null;let T=null,nv=0,geo=null,mesh=null,skin=null,skinTex=null,plugs=null,pusher=null,P=null,PU=null,bakeMs=0;

/* 点ごとのやわらかさ（沈む深さ）。メイクシミュレーターの softOf を小さくしたもの。鼻は、プッシャーの沈みが見えるように、しっかり沈ませる。目のまわり・耳・髪の所は動かさない */
function softOf(base,A,dax){const o=new Float32Array(nv),R=A.aReg,L=A.aLip,g=(x,c,w)=>Math.exp(-(((x-c)/w)**2));
  for(let i=0;i<nv;i++){const x=base[i*3],y=base[i*3+1],z=base[i*3+2],ax=Math.abs(x);let s=.5*ss(-.02,.03,z)+.5*g(ax,.045,.02)*g(y,-.04,.03);
    if(y>.03)s*=.75;if(y<-.09)s*=.8;const [wb,wa]=noseW(x,y,dax),wn=Math.max(Math.min(1,(wb+wa)*1.6)*ss(.06,.085,z),Math.min(1,noseTri(x,y,dax)*1.8)*ss(.05,.07,z));s=lerp(s,.9,wn);
    const lip=L[i*3+1];if(lip>0)s=Math.max(s,1.1*ss(.3,1,lip));s*=(1-.6*R[i*4])*(1-R[i*4+2]);
    s*=lerp(1,ss(1,1.5,Math.hypot((ax-.032)/.034,(y-.008)/.03)),ss(.007,.014,ax));o[i]=Math.max(0,s);}
  return o;}

/* 肌の式に、輪の形の沈みを足す（skin.js の PRESS_N の2か所を、材質を組み立てるときに入れかえる。もとのファイルはそのまま）。
   uPrK＝0 なら、もとの式（まるい沈み）と同じ。入れかえる所が見つからないとき（skin.js が変わったとき）は、もとの式のまま動かす */
function ringPatch(mat){const ob=mat.onBeforeCompile,a='float f=exp(-r2)*aSoft;',b='vec3 gr=f*(-2.*dp/R2);',c='uniform vec4 uPrC,uPrD;';
  mat.onBeforeCompile=function(sh,r){ob.call(this,sh,r);sh.uniforms.uPrK=PU.uPrK;const v=sh.vertexShader;
    if(v.includes(a)&&v.includes(b)&&v.includes(c)){sh.vertexShader=v.replace(c,c+'uniform float uPrK;').replace(a,`float e1=exp(-r2),e2=exp(-r2*${PRM});float f=(e1-uPrK*e2)*aSoft;`).replace(b,`vec3 gr=aSoft*(e1-uPrK*${PRM}*e2)*(-2.*dp/R2);`);S.ring=true;}else S.ring=false;
    /* 押された所の血が引いて白っぽくなるのを、少しはっきり（見つからなければ、もとのまま） */
    {const m='diffuseColor.rgb*vec3(1.07,1.03,1.01)+.008,bl*.7';if(sh.fragmentShader.includes(m))sh.fragmentShader=sh.fragmentShader.replace(m,'diffuseColor.rgb*vec3(1.05,1.1,1.1)+.012,min(1.,bl*1.25)');}
    /* 専務の赤ら鼻：小鼻・鼻先に赤み（焼いた色に掛ける。uNR＝強さ）。専務のときだけ式を足す */
    if(nrUse()){const an='diffuseColor.rgb=pow(sc,vec3(2.2))*uTint;';if(sh.fragmentShader.includes(an)){sh.uniforms.uNR=PU.uNR;sh.fragmentShader=sh.fragmentShader.replace('void main()','uniform float uNR;\nvoid main()').replace(an,an+`{vec2 nq=vec2(abs(vP0.x),vP0.y);float nw=exp(-dot((nq-vec2(0.,-.035))/vec2(.012,.011),(nq-vec2(0.,-.035))/vec2(.012,.011)))+exp(-dot((nq-vec2(${(.0175+(VF?VF.dax:(SKINS[WHO]&&SKINS[WHO].dax)||0)).toFixed(4)},-.0405))/vec2(.0085,.0075),(nq-vec2(${(.0175+(VF?VF.dax:(SKINS[WHO]&&SKINS[WHO].dax)||0)).toFixed(4)},-.0405))/vec2(.0085,.0075)))*1.1+.35*exp(-dot((nq-vec2(0.,-.022))/vec2(.006,.012),(nq-vec2(0.,-.022))/vec2(.006,.012)));
          nw=min(1.,nw)*uNR*(.78+.44*fract(sin(dot(floor(vP0.xy*3000.),vec2(12.9898,78.233)))*43758.5453));diffuseColor.rgb*=mix(vec3(1.),vec3(.97,.62,.66),nw);}`);}else console.warn('角栓：専務の赤ら鼻の式を足せませんでした');}
    if(!S.ring){console.warn('角栓：肌の沈みの式が見つからないので、輪の形にしないで動かします（skin.js が変わった？）');PU.uPrK.value=0;S.ring=false;}};
  mat.customProgramCacheKey=()=>'kakusen-skin3'+(nrUse()?'nr':'');mat.needsUpdate=true;return mat;}

/* ===== 読みこみ ===== */
async function boot(){
  const [H,AO]=await Promise.all([loadHead(HEADW),loadAO(HEADW)]);T=H.T;nv=T.nv;
  if(VF){const KN=await loadKnobs(VF.head),b0=H.pos;H.pos=applyKnobs(KN,T,b0,VF.knobs);   /* 専務：部長の形に、つまみをかける */
    /* 鼻の穴（肌の焼き方・毛穴を置かない所）も、いちばん近い点の動いた分だけずらす */
    const n=H.meta.skin&&H.meta.skin.nostril;if(n){let bi=-1,bd=1e9;for(let i=0;i<nv;i++){if(b0[i*3]<0)continue;const d=Math.hypot(b0[i*3]-n.c[0],b0[i*3+1]-n.c[1],b0[i*3+2]-n.c[2]);if(d<bd){bd=d;bi=i;}}
      H.meta={...H.meta,skin:{...H.meta.skin,nostril:{...n,c:n.c.map((v,k)=>v+H.pos[bi*3+k]-b0[bi*3+k])}}};}}
  geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(H.pos),3));geo.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(nv*3),3));geo.setAttribute('uv',new THREE.BufferAttribute(T.uv,2));geo.setIndex(new THREE.BufferAttribute(T.index,1));
  skin=createSkin(THREE,renderer,T,{size:SKIN_SIZE});PU={uPrC:skin.U.uPrC,uPrD:skin.U.uPrD,uPrK:{value:1},uNR:{value:0}   /* uNR＝専務の赤ら鼻の強さ（専務のときだけ使う）。uPrK＝輪のまんなかのふくらみ。技術試作3で 1.12→1（まんなかは平ら）。深く押しこむと、網の目のあらさで、まんなかがとがって見えたため */};
  const A=skin.attrs(H.pos,normalsOf),K=VF?{...SKINS[VF.head],dax:VF.dax}:SKINS[WHO],soft=softOf(H.pos,A,K.dax||0);
  for(const [k,n,a] of [['aLip',3,A.aLip],['aEye',3,A.aEye],['aReg',4,A.aReg],['aCurv',1,A.aCurv],['aAO',1,AO],['aSoft',1,soft]])geo.setAttribute(k,new THREE.BufferAttribute(a,n));
  geo.attributes.normal.array.set(A.normal);geo.computeBoundingSphere();
  P={H,A,AO,base:H.pos,soft,K};
  /* 涙の出る所（目のふち）。つまみをかけたあとの形から、平面の座標で拾う */
  try{const fs=faceSurface(T,H.pos);EYES=[[-.029,-.015],[.029,-.015]].map(([x,y])=>fs(x,y)).filter(Boolean);   /* 目の下のほお（はじめのカメラに入る所） */}catch(e){EYES=[];}
  mesh=new THREE.Mesh(geo,ringPatch(skin.material(null,{press:true})));mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.renderOrder=0;scene.add(mesh);
  /* 肌：部長の肌に、てかり（皮脂）と毛穴を足して焼く。鼻の黒ずみの点（kuro）は入れない（角栓は実体で置くため） */
  {const t0=performance.now();skinTex=skin.bake(HEADW,geo,H.meta,null,bakeOver());skin.use(skinTex);skin.U.uPoreK.value=1.25;renderer.getContext().finish();bakeMs=performance.now()-t0;}
  skin.U.uShRange.value=key.shadow.camera.far-key.shadow.camera.near;
  /* 眉・まつげ・ターバン（なくても遊べる。読めなければ出さない） */
  try{await extras();}catch(e){console.warn('眉・まつげ・ターバンを出せませんでした',e);}
  /* 毛穴と角栓 */
  makePlugs();
  pusher=createPusher(THREE);pusher.g.visible=false;scene.add(pusher.g);aoInit();
  tweez=createTweezers(THREE);tweez.g.visible=false;scene.add(tweez.g);
  hera=createHera(THREE);scene.add(hera.g,hera.mist);hera.setVibe(HR.vib);
  suc=createSuction(THREE);scene.add(suc.g);paper=createPaper(THREE);scene.add(paper.g);
  tis=createTissue(THREE);scene.add(tis.g);towel=createTissue(THREE,{towel:1,W:.064,H:.046,RX:.026,RY:.018,fr:.03});scene.add(towel.g);steamInit();
  packN=createPack(THREE,{dry:PA_DRY});scene.add(packN.g);packB=createPack(THREE,{dry:PZS.b.DRY,W:PZS.b.LEN,H:PZS.b.H,NX:60,NY:37});scene.add(packB.g);pack=PZ===PZS.b?packB:packN;pkSizeUI();
  cotton=createCotton(THREE);scene.add(cotton.g);lotion=createLotion(THREE);scene.add(lotion.g,lotion.stream);mask=createMask(THREE);scene.add(mask.g);
  toolIcons();toolUI();
  pickInit();wetInit();applyLook();
  S.ready=true;store.set('kakusen_boot_pend',0);try{track('boot_ok',{game_id:'hanakakusen',sec:Math.round(performance.now()/100)/10,who:WHO,lite:LITE?1:0,auto:LITE&&LITE_PICK==null?1:0,gpu:GPU});}catch(e){}{const l=$('#title .lead');if(l&&WHO!=='boss')l.textContent=WNAME[WHO]+'の鼻を、きれいにする。';}busy.classList.remove('on');document.body.classList.add('ready');setPh('title');S.dirty=true;ui();}
/* 持ちかえの札の絵：ゲームの中のプッシャーと、指の腹の形にしたウェットティッシュを、小さく撮る（読みこみの途中で1回。撮れなければ札は無地のまま） */
function toolIcons(){const sw=$('#swap');if(!sw)return;const pr=renderer.getPixelRatio(),sz=renderer.getSize(new THREE.Vector2());
  try{const N=128,sc=new THREE.Scene();sc.background=new THREE.Color(0xD6D0C6);sc.environment=scene.environment;sc.environmentIntensity=scene.environmentIntensity;
    const dl=new THREE.DirectionalLight(0xfff6ec,2.4);dl.position.set(-.5,.7,.9);sc.add(new THREE.HemisphereLight(0xfff9f3,0xa8a29b,.9),dl);
    const pc=new THREE.PerspectiveCamera(20,1,.005,1);pc.position.set(0,0,.1);pc.lookAt(0,0,0);
    renderer.setPixelRatio(1);renderer.setSize(N,N,false);
    const snap=(o,d)=>{pc.position.z=d;sc.add(o);renderer.render(sc,pc);const c=document.createElement('canvas');c.width=c.height=N;c.getContext('2d').drawImage(renderer.domElement,0,0,N,N);sc.remove(o);return c.toDataURL('image/png');};
    /* プッシャー：柄を画面の面に寝かせ（柄は肌から約35°起きているので、y で35°もどす）、輪を左下・柄を右上へ。輪から9mmの所をまんなかに、輪が見える大きさまで寄る */
    const pu=pusher.g.clone();pu.visible=true;pu.position.set(0,0,0);pu.quaternion.identity();pu.rotation.y=35*Math.PI/180;
    const pm=new THREE.Group();pm.add(pu);pu.position.x=-.009;const po=new THREE.Group();po.add(pm);po.rotation.z=.7;
    /* ティッシュ：指に巻いた1枚を、肌の側から少しななめに見る */
    const t2=createTissue(THREE);t2.drape(()=>null);t2.shape(1);t2.g.visible=true;const to=new THREE.Group();to.add(t2.g);t2.g.rotation.set(Math.PI+.45,0,.35);to.scale.setScalar(1.15);
    /* ピンセット：刃を画面の面に寝かせ、先を左下・手もとを右上へ。先から 30mm の所をまんなかに */
    const tw=tweez.g.clone(true);tw.visible=true;tw.position.set(0,0,0);tw.quaternion.identity();tw.children[0].rotation.y=0;
    const tm=new THREE.Group();tm.add(tw);tw.position.x=-.03;tw.rotation.x=.35;const tq=new THREE.Group();tq.add(tm);tq.rotation.z=.75;   /* 横から見て、2枚の刃がひらいているのが分かるように */
    /* パック：鼻にかけた形のまま、少しななめから */
    const pk=createPack(THREE);pk.peel(-.06,1,0,.002);pk.g.visible=true;const pg2=new THREE.Group();pg2.add(pk.g);pk.g.rotation.set(-.55,0,-.12);
    /* ヘラ：刃の上の面をこちらへ、刃先を左下・柄を右上へ */
    const he=createHera(THREE);he.place(new THREE.Vector3(),new THREE.Vector3(0,0,1),new THREE.Vector3(1,0,0),0);he.g.visible=true;const hm=new THREE.Group();hm.add(he.g);he.g.position.x=-.017;he.g.rotation.x=.42;const hq=new THREE.Group();hq.add(hm);hq.rotation.z=.72;
    /* 吸引器：ノズルの先を左下・手もとを右上へ。透明なので、少し寄って撮る */
    const sq0=createSuction(THREE);sq0.place(new THREE.Vector3(),new THREE.Vector3(0,0,1),new THREE.Vector3(1,0,0));sq0.g.visible=true;const sm=new THREE.Group();sm.add(sq0.g);sq0.g.position.set(-.013,0,-.02);sm.rotation.x=-Math.PI/2;const sq=new THREE.Group();sq.add(sm);sq.rotation.z=-.25;sq0.glass.uniforms.uA.value=.2;
    const img={push:snap(po,.066),wipe:snap(to,.1),tw:snap(tq,.15),pack:snap(pg2,.19),hera:snap(hq,.125),suc:snap(sq,.15)};
    for(const t of document.querySelectorAll('#swap .tl,#toolMenu button'))t.querySelector('img').src=img[t.dataset.t];
  }catch(e){console.warn('持ちかえの絵',e);}
  renderer.setPixelRatio(pr);renderer.setSize(sz.x,sz.y,false);S.dirty=true;}
let ROOM=null;
async function extras(){
  const [{createFace},{createHairs},{createRoom},{createBrows},{createDress}]=await Promise.all([import('../common/head/eye/face.js?v=9'),import('../common/head/eye/hairs.js?v=2'),import('../common/head/eye/room.js?v=2'),import('../common/head/brows.js'),import('../facemake/dress.js')]);
  const face=createFace(THREE,{aniso:Math.min(8,renderer.capabilities.getMaxAnisotropy()),who:HEADW,cornerLive:true}),surf=createSurf(T,P.base,P.A.normal),bf=boundFace(face,surf);
  const room=createRoom(THREE,renderer,face);ROOM=room;scene.environment=room.env;scene.environmentIntensity=.42;
  const g=new THREE.Group();g.add(face.g,room.g);room.g.traverse(q=>{if(q.isMesh||q.isLight)q.visible=false;});face.head.visible=false;scene.add(g);face.setEye(0);
  try{const bq=Object.create(bf);bq.lidY=bf.lidY0||bf.lidY;const brows=createBrows(THREE,bq,{brow:'std',pos:'mid',col:'ji'});for(const h of brows.hairs)if(h.kind==='stray'&&h.st===0)brows.setState(h,2);g.add(brows.mesh);}catch(e){console.warn('眉',e);}
  try{const h=createHairs(THREE,bf,{brow:'none',inner:true});h.show(h.hairs,q=>!(q.kind==='beard'||q.kind==='nose'||q.kind==='mole'));g.add(h.mesh,h.shadow);}catch(e){console.warn('まつげ',e);}
  try{const d=createDress(THREE,P.base,{});d.setHead('towel');scene.add(d.g);}catch(e){console.warn('ターバン',e);}}

/* 毛穴と角栓を作る（密度のつまみを動かしたときも、作り直す。つめなおしたのと同じになる） */
function makePlugs(){SU.tank.length=0;SU.items.length=0;SU.tv=0;   /* 吸引器のタンクの中身は、角栓といっしょに作りなおされる */
  if(plugs){scene.remove(plugs.g);const ms=new Set();plugs.g.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)for(const m of [].concat(o.material))ms.add(m);});for(const m of ms)m.dispose();}   /* 2026-12-06：材質も片づける（もう一度・密度を変えるたびに、前の角栓の材質が残っていた） */
  const H=P.H,pores=placePores(T,H.pos,P.A.normal,{dax:P.K.dax||0,nostril:H.meta.skin&&H.meta.skin.nostril,dens:S.look.dens,seed:S.seed,nose:NOSES[WHO],mix:MIX,tn:tnOf(),acne:ACNE_OF(WHO),yk:(P.K&&P.K.yk)||1});
  if(LOCAL)window.__ACNE={who:WHO,spots:ACNE_OF(WHO),made:pores.filter(p=>p.acne).length,face:pores.filter(p=>['cheek','fore','chin','jaw'].includes(p.zone)).length};
  plugs=createPlugs(THREE,{T,pores,U:PU,light:LDIR});plugs.bind(H.pos,P.A.normal,P.soft);plugs.reset();plugs.setPusH((canvas.height||600));scene.add(plugs.g);if(S.ready){applyLook();ui();}S.dirty=true;}
/* ===== 画面の点 → 肌の上の点（鼻のまわりの三角形に、視線を当てる。もとの形で） ===== */
let PK=null,EYES=[],cryT=-9,lastOut=-1;const _o=new THREE.Vector3(),_d=new THREE.Vector3();
function pickInit(){const I=T.index,B=P.base,Nn=P.A.normal,l=[];
  /* 2026-12-09：道具を置ける所を顔ぜんぶに広げた（ほお・あご・おでこ・こめかみの角栓とニキビも、道具で押せるように）。
     前は鼻のまわり（cz>.045・|x|<.05・-.085<y<.03）だけだったので、顔の角栓に道具が届かなかった */
  for(let t=0;t<I.length;t+=3){const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3,ax=B[a],ay=B[a+1],az=B[a+2],bx=B[b],by=B[b+1],bz=B[b+2],dx=B[c],dy=B[c+1],dz=B[c+2];
    const cx=(ax+bx+dx)/3,cy=(ay+by+dy)/3,cz=(az+bz+dz)/3;if(cz<.015||Math.abs(cx)>.075||cy<-.105||cy>.075)continue;   /* 顔の正面（あごの下〜ひたい）の、道具が届く範囲 */
    const ux=bx-ax,uy=by-ay,uz=bz-az,vx=dx-ax,vy=dy-ay,vz=dz-az,nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,A=Math.hypot(nx,ny,nz)/2;
    if(A<1e-12||nz/(2*A)<.04)continue;   /* うらを向いた面は、道具を置く面にしない（あごの横の、ななめの面は置ける） */
    l.push(t);}
  PK=new Int32Array(l);}
function hitAt(x,y){place();_rc.setFromCamera(ndc(x,y),cam);_o.copy(_rc.ray.origin);_d.copy(_rc.ray.direction);const I=T.index,B=P.base,Nn=P.A.normal;let best=1e9,res=null;
  for(let k=0;k<PK.length;k++){const t=PK[k],a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3,ax=B[a],ay=B[a+1],az=B[a+2],e1x=B[b]-ax,e1y=B[b+1]-ay,e1z=B[b+2]-az,e2x=B[c]-ax,e2y=B[c+1]-ay,e2z=B[c+2]-az;
    const px=_d.y*e2z-_d.z*e2y,py=_d.z*e2x-_d.x*e2z,pz=_d.x*e2y-_d.y*e2x,det=e1x*px+e1y*py+e1z*pz;if(det<1e-14)continue;   /* うら向きは見ない */
    const tx=_o.x-ax,ty=_o.y-ay,tz=_o.z-az,u=(tx*px+ty*py+tz*pz)/det;if(u<0||u>1)continue;const qx=ty*e1z-tz*e1y,qy=tz*e1x-tx*e1z,qz=tx*e1y-ty*e1x,v=(_d.x*qx+_d.y*qy+_d.z*qz)/det;if(v<0||u+v>1)continue;
    const d=(e2x*qx+e2y*qy+e2z*qz)/det;if(d>0&&d<best){best=d;const w=1-u-v;res={s:P.soft[I[t]]*w+P.soft[I[t+1]]*u+P.soft[I[t+2]]*v,p:new THREE.Vector3(ax+e1x*u+e2x*v,ay+e1y*u+e2y*v,az+e1z*u+e2z*v),n:new THREE.Vector3(Nn[a]*w+Nn[b]*u+Nn[c]*v,Nn[a+1]*w+Nn[b+1]*u+Nn[c+1]*v,Nn[a+2]*w+Nn[b+2]*u+Nn[c+2]*v).normalize()};}}
  return res;}

/* ===== 音（Web Audio でその場で作る）=====
   2026-12-03、作者の希望：ほかの角栓のゲームの「さー」という音と似ないように、押しているあいだは雑音を使わない。
   押す＝低くこもった「ぎちぎち」（三角波を低く鳴らして、こまかくふるわせる）＋ときどき小さな「ぷち」。
   ティッシュで拭く＝こもった布ずれ（雑音を低く・小さく。拭くときだけ） */
const AU={ctx:null,out:null,g:null,f:null,cg:null,co:null,lf:null,gt:0,last:0,bad:0,rs:0,wt:0,wc:0};
/* 音の作り直し（2026-12-05、sound.js）：種類・道具ごとの音。どれも AU.out を通す。
   技術試作2（2026-12-05 夕、作者の判断）：標準は前の音（いつもの）。「調整」の「音の種類　いつもの｜新しい」で新しいほうをえらんだ人だけ（スマホに kakusen_snd）。
   ヘラ・振動の音（ぬるーっ・ジー）は前の音にないので、どちらでも sound.js で鳴らす。#oldsnd・#newsnd でも切りかえられる（聞きくらべ用） */
const SX=createSounds({on:()=>!!S.sound});let SNEW=HP.has('oldsnd')?false:HP.has('newsnd')?true:store.get('kakusen_snd','old')==='new';
/* 音の大きさ（2026-12-04 夜、ご意見箱の音の好みの声から。「調整」の中、0＝なし〜150、100＝前と同じ大きさ。スマホに kakusen_vol）。どの音も AU.out（ここで大きさを決める）を通して出す */
let VOL=(()=>{const v=+store.get('kakusen_vol',100);return isFinite(v)?clamp(Math.round(v),0,150):100;})();
const sndOn=()=>!!(S.sound&&VOL>0);
function volApply(){if(AU.out)try{AU.out.gain.setTargetAtTime(sndOn()?VOL/100:0,AU.ctx.currentTime,.03);}catch(e){}}
/* 音がたまに出なくなる（2026-12-04 夜、ご意見箱「音が時々出ない」2人から）。
   原因：スマホを閉じる・ほかのアプリへ行く・電話がくると、ブラウザが音の仕組み（AudioContext）を止める（suspended、iPhone は interrupted）。
   前は、顔を押したときに suspended のときだけ resume していたので、interrupted のまま・止まった時計のまま（iPhone で、戻ったあと running と言いながら鳴らないことがある）だと、そのあとずっと鳴らなかった。
   いまは：画面を離れた・止められたことを覚えておき（AU.bad）、次に画面のどこかを触ったときに、音の仕組みを作り直す。止まっただけなら resume、resume しても動かない・時計が進んでいないときも作り直す。
   作り直しは指で触った瞬間（ブラウザが音を許すとき）にだけする。マナーモード（iPhone の消音スイッチ）は対象外 */
/* 2026-12-06（作者の声「アプリを行き来したら音が出なくなった」、確認用の画面・iPhone の Safari。本番も同じしくみなので同じことが起きうる）。手元に iPhone がないので、見こみで3つ直した：
   1. 作り直すのを、ブラウザが音を許す操作のときだけにした（指をはなした touchend・pointerup、click、キー、マウスの押しはじめ）。iPhone の Safari は、指を置いた瞬間（touchstart・pointerdown）では音を許さない。
      前はそこで作り直していたので、作った音の仕組みが止まったまま（suspended）で生まれることがあった
   2. 画面を離れたことを、visibilitychange だけでなく、画面の書きかえ（requestAnimationFrame）が 1.5秒以上とまったこと・pageshow・focus でも知る（アプリの中のブラウザでは visibilitychange が来ないことがある見こみ。
      そのときは「動いている」と言いながら鳴らないまま、作り直されなかった）
   3. 作り直したあと 0.4秒で、まだ動いていなければ、次に触ったときもう一度作り直す。「音あり」に切りかえたときは、いつも作り直す。
   確認用の画面だけ、「調整」のいちばん下に音のようす（#auDbg）を出す（音が出ないときに、作者がスクショで知らせられるように） */
function audioWake(e){try{audioWake0(!e||e.type!=='pointerdown'||e.pointerType==='mouse');}catch(err){}}
function audioWake0(act){if(!sndOn())return;const C=AU.ctx;
  if(!C){if(act&&(G.ph==='play'||G.ph==='care'||G.ph==='steam'))audioOn();return;}
  const now=performance.now(),st=C.state;
  if(AU.bad||st==='interrupted'||st==='closed'){if(act)audioRebuild('bad:'+st);return;}
  if(st==='suspended'){if(act&&AU.rs&&now-AU.rs>600){audioRebuild('stuck');return;}if(!AU.rs)AU.rs=now;try{C.resume().then(()=>{AU.rs=0;}).catch(()=>{});}catch(e){}return;}
  AU.rs=0;
  /* running と言いながら時計が止まっている（iPhone で、戻ったあとに起きることがある） */
  if(!act)return;   /* 指を置いた瞬間は、時計の見くらべもしない（つぎの指をはなしたときに見る） */
  if(AU.wt&&now-AU.wt>700&&C.currentTime-AU.wc<(now-AU.wt)/1000*.2){audioRebuild('clock');return;}
  AU.wt=now;AU.wc=C.currentTime;}
function audioRebuild(why){const now=performance.now();if(AU.rt&&now-AU.rt<250&&why!=='btn')return;   /* 1回の指の操作（pointerup・touchend・click）で何度も作り直さない */AU.rt=now;AU.why=why;
  const C=AU.ctx;AU.ctx=null;AU.out=null;AU.nb=null;AU.bad=0;AU.rs=0;AU.wt=0;try{C&&C.close&&C.close();}catch(e){}audioOn();AU.n=(AU.n||0)+1;if(AU.n<=3)try{track('audio_wake',{why,n:AU.n,st:AU.ctx?AU.ctx.state:'none'});}catch(e){}
  const N=AU.ctx;if(N){try{const _p=N.resume();if(_p&&_p.catch)_p.catch(()=>{});}catch(e){}setTimeout(()=>{if(AU.ctx===N&&N.state!=='running'&&!document.hidden)AU.bad=1;auDbg();},400);}auDbg();}
['pointerdown','pointerup','touchend','click','keydown'].forEach(ev=>document.addEventListener(ev,audioWake,{capture:true,passive:true}));
document.addEventListener('visibilitychange',()=>{if(document.hidden&&AU.ctx){AU.bad=1;try{AU.ctx.suspend();}catch(e){}}auDbg();});
addEventListener('pagehide',()=>{if(AU.ctx)AU.bad=1;});
addEventListener('pageshow',e=>{if(AU.ctx&&e.persisted)AU.bad=1;});
addEventListener('blur',()=>{AU.blur=performance.now();});
addEventListener('focus',()=>{if(AU.ctx&&AU.blur&&performance.now()-AU.blur>1500)AU.bad=1;AU.blur=0;});
/* 音のようす（確認用の画面だけ） */
function auDbg(){if(!DEV)return;const el=$('#auDbg');if(!el)return;const C=AU.ctx;el.hidden=false;el.textContent='音のようす（確認用）：'+(C?C.state:'なし')+(AU.bad?'・作り直し待ち':'')+'・作り直し '+(AU.n||0)+'回'+(AU.why?'（'+AU.why+'）':'')+(C?'・時計 '+C.currentTime.toFixed(1)+'秒':'');}
function audioOn(){if(AU.ctx||!sndOn())return;try{const C=new (window.AudioContext||window.webkitAudioContext)();AU.ctx=C;const M=C.createGain();M.gain.value=VOL/100;M.connect(C.destination);AU.out=M;AU.wt=performance.now();AU.wc=0;
    C.onstatechange=()=>{if(AU.ctx!==C)return;if(C.state==='interrupted'||(C.state==='suspended'&&!document.hidden))AU.bad=1;};if(C.state==='suspended')try{const _p=C.resume();if(_p&&_p.catch)_p.catch(()=>{});}catch(e){}const n=C.sampleRate,buf=C.createBuffer(1,n,n),d=buf.getChannelData(0);let b=0;for(let i=0;i<n;i++){b=b*.9+(Math.random()*2-1)*.1;d[i]=b*4;}
    const src=C.createBufferSource();src.buffer=buf;src.loop=true;const f=C.createBiquadFilter();f.type='lowpass';f.frequency.value=330;f.Q.value=.5;const g=C.createGain();g.gain.value=0;src.connect(f).connect(g).connect(AU.out);src.start();AU.g=g;AU.f=f;
    /* ぎちぎち：低い三角波 → こもらせる → こまかいふるえ（LFO で音量をゆらす） */
    const co=C.createOscillator();co.type='triangle';co.frequency.value=92;const lp=C.createBiquadFilter();lp.type='lowpass';lp.frequency.value=380;lp.Q.value=2.2;
    const am=C.createGain();am.gain.value=.5;const lf=C.createOscillator();lf.type='square';lf.frequency.value=19;const lg=C.createGain();lg.gain.value=.5;lf.connect(lg).connect(am.gain);
    const cg=C.createGain();cg.gain.value=0;co.connect(lp).connect(am).connect(cg).connect(AU.out);co.start();lf.start();AU.co=co;AU.lf=lf;AU.cg=cg;AU.lp=lp;try{SX.build(C,AU.out);}catch(e){}}catch(e){AU.ctx=null;}}
function sndMove(v){if(!AU.ctx)return;const C=AU.ctx,t=C.currentTime,k=S.sound?clamp(v/9,0,1):0;
  AU.cg.gain.setTargetAtTime(k*(SNEW?.06:.16),t,.04);   /* 新しい音では、低いうなりは小さく（作り物っぽさのもと）。出てくる手ごたえは「ぬち」の粒で */AU.co.frequency.setTargetAtTime(88+k*34,t,.08);AU.lf.frequency.setTargetAtTime(15+k*16,t,.1);AU.lp.frequency.setTargetAtTime(300+k*260,t,.08);
  /* ときどき小さな「ぷち」：動いているほど多く */
  const dt=Math.min(.1,Math.max(0,t-AU.last));AU.last=t;AU.gt+=dt*k*5;if(AU.gt>=1){AU.gt-=1+Math.random()*.8;if(SNEW)SX.shot('nuchi',.2+.2*Math.random(),.05);else sndTick(.4+.6*Math.random());}if(SNEW&&k<=0)SX.level('nyuru',0);}
function sndTick(a){if(!AU.ctx||!S.sound)return;const C=AU.ctx,t=C.currentTime,o=C.createOscillator(),g=C.createGain();o.type='sine';o.frequency.setValueAtTime(240+Math.random()*90,t);o.frequency.exponentialRampToValueAtTime(110,t+.03);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.06*a,t+.004);g.gain.exponentialRampToValueAtTime(.0001,t+.045);o.connect(g).connect(AU.out);o.start(t);o.stop(t+.05);}
function sndWipe(v){if(!AU.ctx)return;const t=AU.ctx.currentTime,a=S.sound?clamp(v/9,0,1)*.09:0;AU.g.gain.setTargetAtTime(a,t,.05);AU.f.frequency.setTargetAtTime(240+v*18,t,.08);}
/* 新しい種類の音（2026-12-08）：硬い角栓がゆるむゴリッ（低い雑音のかたまり＋短いうなり）、埋まった角栓の頭が出たぬっ。どれも AU.out を通す */
function sndGori(k){if(!AU.ctx||!sndOn())return;const C=AU.ctx,t=C.currentTime,n=Math.floor(C.sampleRate*.09),b=C.createBuffer(1,n,C.sampleRate),d=b.getChannelData(0);let v=0;for(let i=0;i<n;i++){v=v*.6+(Math.random()*2-1)*.4;d[i]=v*Math.pow(1-i/n,2)*(Math.random()<.18?2.2:1);}
  const s=C.createBufferSource(),f=C.createBiquadFilter(),g=C.createGain(),o=C.createOscillator(),og=C.createGain();s.buffer=b;f.type='lowpass';f.frequency.value=900+600*k;g.gain.value=.55;s.connect(f).connect(g).connect(AU.out);
  o.type='triangle';o.frequency.setValueAtTime(95,t);o.frequency.exponentialRampToValueAtTime(55,t+.07);og.gain.setValueAtTime(.0001,t);og.gain.exponentialRampToValueAtTime(.12,t+.005);og.gain.exponentialRampToValueAtTime(.0001,t+.08);o.connect(og).connect(AU.out);s.start(t);o.start(t);o.stop(t+.09);}
function newKinds(){if(!plugs)return;for(const g of plugs.drainGori()){sndGori(g.k);if(navigator.vibrate)try{navigator.vibrate(22);}catch(e){}S.dirty=true;}
  for(const p of plugs.drainEmerge()){if(SNEW)SX.shot('nuchi',.8,.02);else sndTick(.8);if(navigator.vibrate)try{navigator.vibrate(12);}catch(e){}S.dirty=true;}}
function sndStop(){sndMove(0);sndWipe(0);SX.quiet();}
function sndPop(big){if(!AU.ctx||!S.sound)return;const C=AU.ctx,t=C.currentTime,o=C.createOscillator(),g=C.createGain();o.type='sine';o.frequency.setValueAtTime(lerp(520,330,big),t);o.frequency.exponentialRampToValueAtTime(lerp(210,120,big),t+.07);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.3,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+.11);o.connect(g).connect(AU.out);o.start(t);o.stop(t+.13);}
/* 角栓・ニキビをとったときの「ウッ…」（2026-12-09、作者の希望：泣き声と涙） */
function sndCry(){if(!AU.ctx||!S.sound)return;const C=AU.ctx,t=C.currentTime,o=C.createOscillator(),g=C.createGain(),v=C.createOscillator(),vg=C.createGain();
  o.type='sine';o.frequency.setValueAtTime(440+Math.random()*60,t);o.frequency.exponentialRampToValueAtTime(300,t+.28);o.frequency.exponentialRampToValueAtTime(240,t+.62);
  v.frequency.value=7.5;vg.gain.value=22;v.connect(vg).connect(o.frequency);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.075,t+.05);g.gain.exponentialRampToValueAtTime(.05,t+.3);g.gain.exponentialRampToValueAtTime(.0001,t+.66);
  o.connect(g).connect(AU.out);o.start(t);o.stop(t+.7);v.start(t);v.stop(t+.7);}
function sndSnap(){if(!AU.ctx||!S.sound)return;const C=AU.ctx,t=C.currentTime,o=C.createOscillator(),g=C.createGain();o.type='triangle';o.frequency.setValueAtTime(900,t);o.frequency.exponentialRampToValueAtTime(380,t+.03);g.gain.setValueAtTime(.12,t);g.gain.exponentialRampToValueAtTime(.0001,t+.05);o.connect(g).connect(AU.out);o.start(t);o.stop(t+.06);}

/* 泣き反応：目のふちから涙、そして「ウッ…」 */
function cryReact(){try{sndCry();if(plugs&&plugs.tears&&EYES.length)plugs.tears(EYES[Math.random()<.5?0:EYES.length-1]);S.dirty=true;}catch(e){}}

/* ===== 押す ===== */
const OFF=34;   /* 指のときは、輪を指の少し上に出す（指でかくれないように）。いまはウェットティッシュだけ */
/* 見えにくさの直し（2026-12-03 アップデート。ご意見箱の「どこをタッチしても押せるように」「角栓が出てくる瞬間が見えにくい」から）。
   指のときのプッシャー・ピンセットの出し方を2つ用意して、「調整」の中で切りかえて試す（作者が触って決める）。マウスはどちらでも、マウスの先に出す
   - a＝指の上に出す：道具の先は、指より OFF_A だけ上。指は鼻の下の肌に置く（角栓の出る所が指でかくれない）
   - b＝なぞって動かす：画面のどこを触ってもよい。ノートパソコンのタッチパッドのように、指を動かした分だけ道具が動き（PAD）、指をとめると押しこむ・つまむ */
const OFF_A=72,OFF_TW=30,PAD_GAIN=.9;   /* ピンセットだけは指に近く（眉毛サロンの毛抜きと同じ30px。2026-12-04、作者の「反応した所より高すぎる」から）。プッシャーは72のまま */
const AIM={mode:store.get('kakusen_aim','a')==='b'?'b':'a'},PAD={x:0,y:0,has:false};
for(const b of document.querySelectorAll('#pkSize button'))b.addEventListener('click',e=>{e.stopPropagation();pkSize(b.dataset.z);});   /* 2026-12-06：前は aimSet の中にあり、「道具の出し方」を押すたびに同じつなぎが増えていた */
function aimSet(m){AIM.mode=m==='b'?'b':'a';store.set('kakusen_aim',AIM.mode);
for(const b of document.querySelectorAll('#aimRow button'))b.classList.toggle('on',b.dataset.aim===AIM.mode);}
/* 道具の先の、画面の上の場所 */
/* 道具の位置（2026-12-04 夜、ご意見箱で「指で隠れる」「指からかなり離れて出る」の両方が5人から。「調整」の中、指の真下 0〜指の上 100、まんなか 50＝前と同じ。スマホに kakusen_off）。
   指で動かす道具ぜんぶ（プッシャー・ピンセット・ウェットティッシュ・仕上げのコットン）の「指から上へ」の長さに、AIMK/50 をかける。マウス・なぞって動かす（b）は前と同じ */
let AIMK=(()=>{const v=+store.get('kakusen_off',50);return isFinite(v)?clamp(Math.round(v),0,100):50;})();
const ofs=b=>b*AIMK/50;
/* 道具の位置の初期値（2026-12-06、ご意見箱「道具の先が指で隠れる」7人から。確認用の画面だけ、作者がスマホで触って決める。本番はいつも 0＝いま）。
   道具ごとの「指から上へ」の長さ（px、つまみのまんなか 50 のとき）。A＝プッシャー、TW＝ピンセット、H＝ヘラ（振動ありも）、T＝ウェットティッシュ、C＝仕上げのコットン。
   どれにも、つまみ（AIMK/50）をそのままかける。決まったら 0 の行をその数字にして、この行（#obRow）を消す */
const OBASE=[{A:OFF_A,TW:OFF_TW,H:40,T:34,C:34,S:46},{A:80,TW:44,H:56,T:44,C:44,S:60},{A:90,TW:58,H:72,T:54,C:54,S:74}];
let OB=(()=>{if(!LOCAL)return 0;const h=HP.get('ob'),v=h!=null?+h:+store.get('kakusen_offbase',0);return v===1||v===2?v:0;})();
const OBK=k=>OBASE[OB][k];
const offA=()=>ofs(TW.mode?OBK('TW'):OBK('A'));
function aimXY(st){return st.type==='mouse'?[st.x,st.y]:st.pad?[PAD.x,PAD.y]:[st.x,st.y-offA()];}
function aimTool(st){const [x,y]=aimXY(st);return hitAt(x,y);}
/* なぞって動かす：はじめは鼻のまんなか。画面の見える所（下の帯の上）からは出ない */
function padHome(){const f=noseC();place();const v=f.c.clone().project(cam),w=canvas.clientWidth,h=canvas.clientHeight;PAD.x=(v.x+1)/2*w;PAD.y=(1-v.y)/2*h;PAD.has=true;}
function padMove(dx,dy){const w=canvas.clientWidth,h=canvas.clientHeight;PAD.x=clamp(PAD.x+dx*PAD_GAIN,8,w-8);PAD.y=clamp(PAD.y+dy*PAD_GAIN,8,Math.max(20,h-PANEL-8));}
/* 指をとめたか（はやさ px/秒）。とまって 0.12秒で押す・つまむ。速く動かすと（160px/秒より）はなれる */
function padStep(dt){const st=stroke;if(!st||!st.pad){padDot();return;}if(S.t-st.mt>.045)st.spd*=Math.exp(-dt*14);   /* はやさはゲームの時計で（撮るときも同じに動くように） */
  if(!st.dn){if(st.spd<45){st.st0+=dt;if(st.st0>(st.mv?.12:.35)){   /* 置いたまま一度も動かしていないときは、少し長く待つ（前の場所で、うっかりつままないように） */st.dn=true;if(navigator.vibrate)try{navigator.vibrate(4);}catch(e){}}}else st.st0=0;}else if(st.spd>160){st.dn=false;st.st0=0;}padDot();}
/* 道具が鼻の外にあるあいだだけ、小さな丸で場所を見せる（鼻の上では道具そのものが見える） */
function padDot(){const d=$('#padc');if(!d)return;const st=stroke,on=!!(st&&st.pad&&!st.hit);d.classList.toggle('on',on);if(on)d.style.transform=`translate(${PAD.x-9}px,${PAD.y-9}px)`;}
const PR={on:false,hit:null,P:0,Ph:0,rk:0,a:0,v:0,c:new THREE.Vector3(),n:new THREE.Vector3(0,0,1),tc:new THREE.Vector3(),tn:new THREE.Vector3(0,0,1),lp:new THREE.Vector3(),vs:new THREE.Vector3(),dr:new THREE.Vector3(),has:false,live:false,lift:1,show:0,R:.00178,D:.0009,hold:null,gt:0,g:0,fb:0,s:.9};
let stroke=null,hover=null,showTap=null;const _v=new THREE.Vector3(),_h=new THREE.Vector3(),_q=new THREE.Vector3(),_t1=new THREE.Vector3(),_t2=new THREE.Vector3(),_x=new THREE.Vector3(),_hh=new THREE.Vector3(),vB=new THREE.Vector3();
function aimAt(x,y,type){return hitAt(x,y-(type==='mouse'?0:ofs(OBK('T'))));}
function pressStep(dt){
  if(PR.hold){const h=PR.hold;PR.c.copy(h.c);PR.n.copy(h.n);PR.P=PR.Ph=h.P;PR.g=ss(.72,1,h.P);PR.a=depthOf(h.P,PR.g);PUSH.k=PR.g;PUSH.c.copy(PR.c);PU.uPrC.value.set(h.c.x,h.c.y,h.c.z,PR.R);PU.uPrD.value.set(0,0,0,PR.a);toolPose(1,0);
    if(h.sim){const ev=plugs.press(PR.c,PR.P,0,null,dt);onEv(ev);}return true;}   /* hold＝確かめ用（場面を止めて撮る） */
  const tgtHit=stroke?stroke.hit:(hover||null),on=!!(stroke&&stroke.hit&&(!stroke.pad||stroke.dn));
  if(tgtHit){PR.tc.copy(tgtHit.p);PR.tn.copy(tgtHit.n);if(tgtHit.s!==undefined)PR.s+=(tgtHit.s-PR.s)*.3;if(!PR.has){PR.c.copy(PR.tc);PR.n.copy(PR.tn);PR.lp.copy(PR.tc);PR.vs.set(0,0,0);PR.has=true;}}
  if(PR.has){const k=1-Math.exp(-dt*(on?26:40));PR.c.lerp(PR.tc,k);PR.n.lerp(PR.tn,k).normalize();
    if(dt>0){_v.subVectors(PR.c,PR.lp).divideScalar(dt);if(_v.length()<.8)PR.vs.lerp(_v,.3);}PR.lp.copy(PR.c);}
  const vlat=PR.vs.length();
  /* 押す強さ：当てて待つと、じわっと 0.72 まで上がる（約1秒。ここまでは技術試作1と同じ速さ）。
     そのまま動かさずに押しつづけると、もう一段「ギュッ」と押しこむ（PR.g＝0〜1。0.75秒から2秒にかけて、強さ 1.0 まで）。かたい角栓は、ここで出る。
     押しこむほど、肌が深く沈み・まわりが白くなり・画面がぐっと寄り・道具がこまかくふるえる。大きくすべらせると、ゆるむ。
     指の当たる広さ・圧（端末が教えてくれるときだけ。PR.fb）が増えたら、そのぶん早く・すぐ押しこむ。
     2026-12-03 作者の感想で「小さくゆらすと強く」はやめた（分かりにくい） */
  const slide=ss(.03,.06,vlat),Ph=on?.72*(1-.45*slide):0;PR.Ph+=(Ph-PR.Ph)*(1-Math.exp(-dt*(Ph>PR.Ph?2.2:16)));
  const fbT=on&&stroke?fingerBoost(stroke):0;PR.fb+=(fbT-PR.fb)*(1-Math.exp(-dt*12));
  if(on)PR.gt=Math.max(0,PR.gt+dt*(slide>.3?-4:1+1.5*PR.fb));else PR.gt=0;
  const gT=on?Math.max(ss(.75,2,PR.gt),PR.fb*(1-slide)):0,g0=PR.g;PR.g+=(gT-PR.g)*(1-Math.exp(-dt*(gT>PR.g?9:14)));PR.P=clamp(PR.Ph+.28*PR.g,0,1);
  if(g0<.5&&PR.g>=.5&&navigator.vibrate)try{navigator.vibrate(6);}catch(e){}
  PUSH.k=PR.g;PUSH.c.copy(PR.c);
  const tg=on?depthOf(PR.P,PR.g)*(1+.035*PR.g*Math.sin(S.t*57)):0,w=on?34:28,z=on?.8:.32,n=4,h=dt/n;for(let i=0;i<n;i++){PR.v+=(w*w*(tg-PR.a)-2*z*w*PR.v)*h;PR.a+=PR.v*h;}
  _v.copy(PR.vs).multiplyScalar(on?.018:0);const L=_v.length(),M=PR.D*1.1;if(L>M)_v.multiplyScalar(M/L);PR.dr.lerp(_v,1-Math.exp(-dt*(on?14:9)));
  const live=on||Math.abs(PR.a)>2e-6||Math.abs(PR.v)>2e-5||PR.dr.lengthSq()>1e-12,was=PR.live;PR.live=live;if(!live){PR.a=PR.v=0;PR.dr.set(0,0,0);}
  PU.uPrC.value.set(PR.c.x,PR.c.y,PR.c.z,live?PR.R:0);PU.uPrD.value.set(PR.dr.x,PR.dr.y,PR.dr.z,PR.a);
  if(on){const ev=plugs.press(PR.c,PR.P,vlat,PR.vs,dt);onEv(ev);}else sndMove(0);
  /* 道具：押しているあいだは肌に当て、はなすと少し浮いて消える。マウスは、浮かせたままついてくる */
  const want=on?1:((hover&&!touch)||(stroke&&stroke.pad&&stroke.hit)?1:0);   /* なぞって動かすときは、動かしているあいだ浮かせて見せる */PR.show+=(want-PR.show)*(1-Math.exp(-dt*(want?30:9)));PR.lift+=((on?0:1)-PR.lift)*(1-Math.exp(-dt*22));
  toolPose(PR.show,PR.lift);if(!tgtHit&&PR.show<.02){PR.has=false;PR.hx=null;}
  return live||was||PR.show>.02||on;}
/* 輪の下のかげ：輪が肌に食いこむほど、輪のきわが暗くなる（押しこんでいる深さが、目で分かるように）。肌の上の小さな円い板を、肌と同じ式で沈ませて、掛け算でのせる */
const AO={mesh:null,U:{uC:{value:new THREE.Vector3()},uN:{value:new THREE.Vector3(0,0,1)},uT:{value:new THREE.Vector3(1,0,0)},uK:{value:0},uSoft:{value:.9}}};
function aoInit(){const g=new THREE.RingGeometry(.00002,.0036,32,12),m=new THREE.ShaderMaterial({uniforms:Object.assign({uPrC:PU.uPrC,uPrD:PU.uPrD,uPrK:PU.uPrK},AO.U),depthWrite:false,transparent:false,
    blending:THREE.CustomBlending,blendSrc:THREE.DstColorFactor,blendDst:THREE.ZeroFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-5,
    vertexShader:`${PRESS_PARS}uniform vec3 uC,uN,uT;uniform float uSoft;varying float vR;
      void main(){vec3 n=normalize(uN),t=normalize(uT-n*dot(uT,n)),b=cross(n,t),p=uC+t*position.x+b*position.y;${pressGL('p','n','uSoft')}vR=length(position.xy);gl_Position=projectionMatrix*modelViewMatrix*vec4(p+prOff+n*.00002,1.);}`,
    fragmentShader:`precision highp float;uniform float uK;varying float vR;
      void main(){float d=(vR-.00105)/.0005,s=uK*(exp(-d*d)+.3*exp(-vR*vR/2.6e-6));gl_FragColor=vec4(mix(vec3(1.),vec3(.5,.36,.34),min(.85,s)),1.);}`});
  AO.mesh=new THREE.Mesh(g,m);AO.mesh.frustumCulled=false;AO.mesh.renderOrder=1.2;AO.mesh.visible=false;scene.add(AO.mesh);}
/* 沈む深さ（m）：軽く当てて 約0.45mm、ふつうに押して 約0.9mm、ギュッと押しこんで 約1.35mm（技術試作3で 1.7mm から浅く。肌の網の目は約1mmなので、深すぎると、とがった三角が見えた） */
function depthOf(Pv,g){return PR.D*(.5+.5*Math.min(1,Pv/.72))+.00045*g;}
/* 指の当たる広さ・圧から、押しこみを読む（0〜1）。置いてすぐ（0.18秒）の広さをもとにして、そこから 8% より広がった分。
   広さ・圧を教えてくれない端末（いつも同じ値）では 0 のまま＝時間だけで押しこむ。効くかどうかは、実機でないと分からない（左上の小さい字に、広さと圧を出している） */
function fingerBoost(st){if(st.type==='mouse')return 0;let b=0;if(st.w0>0&&st.w>0)b=clamp((st.w/st.w0-1.08)/.3,0,1);
  const p=st.pr;if(p>0&&p!==.5&&p!==1&&st.prVar)b=Math.max(b,clamp((p-st.pr0-.06)/.3,0,1));return b;}
function fingerRead(st,e){const w=Math.max(e.width||0,e.height||0),t=performance.now();st.w=w;st.pr=e.pressure||0;
  if(t-st.t0<180||!st.w0){st.w0=Math.max(st.w0||0,w);st.pr0=st.pr;}else if(Math.abs(st.pr-st.pr0)>.02)st.prVar=1;}
/* 道具を、いまの肌（沈んだあとの網）の上にのせる。
   技術試作2までは、輪を「式の上の沈み」のぶん沈めていた。ところが肌の網の目（約1mm）は輪（直径 約2.7mm）の形の沈みを出しきれず、式より浅くしか沈まないので、輪が肌の中に入って見えた（2026-12-03、作者の感想）。
   いまは、輪の下と首の下の肌の高さを、肌と同じ式で動かした網の三角形から読んで、その上に置く。首が肌に当たる所（小鼻のわきなど、くぼんだ所）では、柄を少し起こす */
const SF={c:new THREE.Vector3(1e9,0,0),tris:null,buf:new Float32Array(0),n:0,z:0,th:0,ok:false};
const RING_S=(()=>{const l=[];for(let k=0;k<12;k++){const a=k/12*Math.PI*2;l.push([Math.cos(a)*.00105,Math.sin(a)*.00105]);}return l;})(),NECK_S=[[.0019,.00016,.00021],[.0027,.00032,.00023],[.0034,.0005,.00025],[.0048,.0011,.0003],[.0062,.0019,.00036],[.0082,.0032,.00047],[.0105,.0049,.00062]]   /* 首の下の点：[輪のまんなかからの距離, 首のしんの高さ, 首の太さ（半径）]。pusher.js の首の形と合わせる */,_sy=new THREE.Vector3();
function surfPrep(hd){const I=T.index,B=P.base,Nn=P.A.normal,c=PR.c,n=PR.n;
  if(!SF.tris||SF.c.distanceToSquared(c)>4e-6){SF.c.copy(c);const l=[];for(let k=0;k<PK.length;k++){const t=PK[k],a=I[t]*3,b=I[t+1]*3,d=I[t+2]*3,dx=(B[a]+B[b]+B[d])/3-c.x,dy=(B[a+1]+B[b+1]+B[d+1])/3-c.y,dz=(B[a+2]+B[b+2]+B[d+2])/3-c.z;if(dx*dx+dy*dy+dz*dz<.015*.015)l.push(t);}SF.tris=l;if(SF.buf.length<l.length*9)SF.buf=new Float32Array(l.length*9);}
  _sy.crossVectors(n,hd);const pc=PU.uPrC.value,pd=PU.uPrD.value,R2=pc.w*pc.w,K=PU.uPrK.value,M=+PRM,buf=SF.buf;let o=0;
  for(const t of SF.tris)for(let j=0;j<3;j++){const v=I[t+j],a=v*3;let x=B[a],y=B[a+1],z=B[a+2];
    if(pc.w>0&&P.soft[v]>0){const qx=x-pc.x,qy=y-pc.y,qz=z-pc.z,r2=(qx*qx+qy*qy+qz*qz)/R2;if(r2<9){const f=(Math.exp(-r2)-K*Math.exp(-r2*M))*P.soft[v];x+=-Nn[a]*pd.w*f+pd.x*f;y+=-Nn[a+1]*pd.w*f+pd.y*f;z+=-Nn[a+2]*pd.w*f+pd.z*f;}}
    x-=c.x;y-=c.y;z-=c.z;buf[o++]=x*hd.x+y*hd.y+z*hd.z;buf[o++]=x*_sy.x+y*_sy.y+z*_sy.z;buf[o++]=x*n.x+y*n.y+z*n.z;}
  SF.n=SF.tris.length;}
/* 肌の面にそった場所（X＝柄の向き、Y＝その横）の、肌の高さ（輪のまんなかの、もとの肌からの高さ。m）。見つからなければ null */
function surfH(X,Y){const b=SF.buf;let best=null;for(let i=0;i<SF.n;i++){const o=i*9,ax=b[o],ay=b[o+1],bx=b[o+3],by=b[o+4],cx=b[o+6],cy=b[o+7],d=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);if(d<1e-12)continue;
    const u=((X-ax)*(cy-ay)-(cx-ax)*(Y-ay))/d,v=((bx-ax)*(Y-ay)-(X-ax)*(by-ay))/d;if(u<-1e-4||v<-1e-4||u+v>1.0001)continue;const h=b[o+2]*(1-u-v)+b[o+5]*u+b[o+8]*v;if(h>.004||h<-.006)continue;if(best===null||h>best)best=h;}return best;}
function toolPose(show,lift){if(!pusher)return;pusher.g.visible=show>.02;if(!pusher.g.visible){if(AO.mesh)AO.mesh.visible=false;SF.ok=false;return;}
  /* 柄は、画面の右下（手もと）へ。ただし、肌の向きによっては柄がカメラのほうへ突き出て画面をふさぐので、肌の面にそった24の向きから
     「右下に近く、カメラへ向かいすぎない」ものをえらぶ（急に向きが変わらないよう、ゆっくり寄せる） */
  vR.setFromMatrixColumn(cam.matrixWorld,0);vUp.setFromMatrixColumn(cam.matrixWorld,1);vB.setFromMatrixColumn(cam.matrixWorld,2);
  {const n=PR.n;_t1.set(0,1,0).addScaledVector(n,-n.y);if(_t1.lengthSq()<1e-4)_t1.set(1,0,0).addScaledVector(n,-n.x);_t1.normalize();_t2.crossVectors(n,_t1);let best=-1e9;
    for(let k=0;k<24;k++){const a=k/24*Math.PI*2;_x.copy(_t1).multiplyScalar(Math.cos(a)).addScaledVector(_t2,Math.sin(a));_hh.copy(_x).multiplyScalar(.82).addScaledVector(n,.57);
      const sc=.62*_hh.dot(vR)-.78*_hh.dot(vUp)-2.6*Math.max(0,_hh.dot(vB)-.28);if(sc>best){best=sc;_h.copy(_x);}}
    if(!PR.hx)PR.hx=_h.clone();else PR.hx.lerp(_h,PR.hold?1:.12);_h.copy(PR.hx).addScaledVector(n,-PR.hx.dot(n)).normalize();}
  if(AO.mesh){const k=show*(1-lift)*(.12+.5*Math.min(1,PR.a/.00135));AO.mesh.visible=k>.01;AO.U.uC.value.copy(PR.c);AO.U.uN.value.copy(PR.n);AO.U.uT.value.copy(_h);AO.U.uK.value=k;AO.U.uSoft.value=PR.s;}
  /* 輪の下の肌の高さ（12か所）のいちばん高い所に、輪の下の面をのせる（ほんの少しだけ食いこませる）。首の下の7か所で、首が肌より下になるなら、そのぶん柄を起こす */
  surfPrep(_h);const HALF=.0002,BITE=.00006;let z=-1e9,th=0;
  for(const q of RING_S){const h=surfH(q[0],q[1]);if(h!==null&&h>z)z=h;}if(z<-1e8)z=-PR.a*.3;z+=HALF-BITE;
  for(const q of NECK_S){const h=surfH(q[0],0);if(h===null)continue;const need=Math.atan2(h+.00012-(z+q[1]-q[2]),q[0]);if(need>th)th=need;}th=Math.min(th,.6);
  if(th>0){const sn=Math.sin(th);let z2=-1e9;for(const q of RING_S){const h=surfH(q[0],q[1]);if(h!==null&&h-q[0]*sn>z2)z2=h-q[0]*sn;}if(z2>-1e8)z=z2+HALF-BITE;}
  if(!SF.ok||PR.hold){SF.z=z;SF.th=th;SF.ok=true;}else{SF.z+=(z-SF.z)*.45;SF.th+=(th-SF.th)*.3;}
  /* ギュッと押しこんでいるあいだ、道具がこまかくふるえる（力が入っている感じ。0.03mm ほど） */
  const tr=PR.g*(1-lift)*.00003,cs=Math.cos(SF.th),sn=Math.sin(SF.th);_t2.crossVectors(PR.n,_h);
  _q.copy(PR.c).addScaledVector(PR.n,SF.z+lift*.0022).addScaledVector(_h,tr*Math.sin(S.t*71)).addScaledVector(_t2,tr*Math.sin(S.t*53+1.3));
  _x.copy(PR.n).multiplyScalar(cs).addScaledVector(_h,-sn);_hh.copy(_h).multiplyScalar(cs).addScaledVector(PR.n,sn);pusher.place(_q,_x,_hh);}
/* 抜けた角栓の種類 → 音（白くてやわらかい＝にゅぽっ、かたい・大物＝ぷちっ、ふつう＝ぬちっ） */
const popKind=p=>(p.aft&&!p.plug)||p.kind==='soft'?'nupo':(p.big||p.hard>.55)?'puchi':'nuchi';
function onEv(ev){sndMove(ev.move);if(SNEW&&ev.move>0)SX.level('nyuru',ev.soft?clamp(ev.move/4,0,1):0,clamp(ev.move/8,0,1));if(ev.pops.length){for(const p of ev.pops){if(SNEW)SX.shot(popKind(p),1,.02);else sndPop(clamp((p.r-.00013)/.00028,0,1));}if(navigator.vibrate)try{navigator.vibrate(10);}catch(e){}S.pop=S.t;}
  if(ev.breaks.length){sndSnap();S.brk=S.t;}if(ev.pops.length||ev.breaks.length)ui();if(ev.move>0)S.dirty=true;}


/* ===== ピンセット（2026-12-03 アップデート。ご意見箱の「ピンセット・毛抜きで抜きたい」「もっと大きいのをほじくりたい」から） =====
   プッシャーは「押して出す」、ピンセットは「つまんで、長いのを抜き切る」。
   - 頭が少し出ている角栓に先を当てると、先が閉じてつまむ（黒い頭が肌と同じ高さのものは、つまめない。先にプッシャーで少し押して出す）
   - つまんだまま指を動かすと、肌から引きはなす。角栓はのびながら出てきて、根元まで出たら抜ける。速く引きすぎると途中で折れる（見た目と音だけ。文字は出さない）
   - 抜いた1本は、ピンセットの先にぶら下げて少し見せる（画面がぶら下がった角栓に寄る）。どこかを押すか、少したつと、しまう
   - なぞって動かす（AIM.mode b）のときは、とまるとつまむ。つまんだあとは、指をはなすまで引ける */
const TW={mode:false,lock:false,ph:'idle',p:null,q:null,P0:new THREE.Vector3(),n:new THREE.Vector3(0,0,1),tip:new THREE.Vector3(),tipT:new THREE.Vector3(),W0:new THREE.Vector3(),head0:0,open:1,openT:1,gap:0,vis:0,th:.66,hx:null,t:0,ten:0,k:0,a0:new THREE.Vector3(),ad:new THREE.Vector3(),miss:false,res:''};
const _w1=new THREE.Vector3(),_w2=new THREE.Vector3(),_w3=new THREE.Vector3(),_up=new THREE.Vector3(0,1,0);
/* 画面の点 → 毛穴をとおり、カメラに向いた面の上の点 */
function planeAt(x,y,P0,out){_rc.setFromCamera(ndc(x,y),cam);cam.getWorldDirection(_nv);_pl.setFromNormalAndCoplanarPoint(_nv,P0);return _rc.ray.intersectPlane(_pl,out)?out:null;}
/* 手もとの向き（プッシャーと同じ考え：画面の右下、カメラへ向かいすぎない） */
function handleDir(n,hold){vR.setFromMatrixColumn(cam.matrixWorld,0);vUp.setFromMatrixColumn(cam.matrixWorld,1);vB.setFromMatrixColumn(cam.matrixWorld,2);
  _t1.set(0,1,0).addScaledVector(n,-n.y);if(_t1.lengthSq()<1e-4)_t1.set(1,0,0).addScaledVector(n,-n.x);_t1.normalize();_t2.crossVectors(n,_t1);let best=-1e9;
  for(let k=0;k<24;k++){const a=k/24*Math.PI*2;_x.copy(_t1).multiplyScalar(Math.cos(a)).addScaledVector(_t2,Math.sin(a));_hh.copy(_x).multiplyScalar(.79).addScaledVector(n,.62);
    const sc=.62*_hh.dot(vR)-.78*_hh.dot(vUp)-2.6*Math.max(0,_hh.dot(vB)-.28);if(sc>best){best=sc;_h.copy(_x);}}
  if(!TW.hx)TW.hx=_h.clone();else if(!hold)TW.hx.lerp(_h,.12);_h.copy(TW.hx).addScaledVector(n,-TW.hx.dot(n)).normalize();return _h;}
/* 刃が肌に入らないように、起こす角度（肌に当てているときだけ。surfPrep は PR.c・PR.n のまわりを読む） */
const TW_S=[.003,.006,.01,.015,.022,.03,.04];
function twTilt(c,n,hd){PR.c.copy(c);PR.n.copy(n);surfPrep(hd);let th=.66;for(const x of TW_S){const h=surfH(x,0);if(h===null)continue;const need=Math.atan2(h+.00045+tweez.wid(x)*.5,x);if(need>th)th=need;}return Math.min(th,1.15);}
function twReset(){if(TW.p&&TW.ph==='pull')plugs.untug(TW.p);if(TW.q&&TW.q.held)plugs.drop(TW.q);TW.ph='idle';TW.p=null;TW.q=null;TW.vis=0;TW.miss=false;TW.ten=0;tentOff();if(tweez)tweez.g.visible=false;}
function tentOff(){PU.uPrC.value.w=0;PU.uPrD.value.set(0,0,0,0);PU.uPrK.value=S.ring?1:0;}
function twAway(){if(TW.ph!=='show')return;TW.ph='away';TW.k=0;TW.a0.copy(TW.tip);_w1.copy(_h);TW.ad.copy(TW.hx||_w1).multiplyScalar(.03).addScaledVector(TW.n,.02);if(TW.q){plugs.drop(TW.q);TW.q=null;}S.dirty=true;}
function twStep(dt){if(!TW.mode||!tweez){if(tweez&&tweez.g.visible)tweez.g.visible=false;TWZ.k=Math.max(0,TWZ.k-dt*2.5);return TWZ.k>0;}
  const st=stroke,h=st?st.hit:(hover&&!touch?hover:null),engaged=!!(st&&st.hit&&(!st.pad||st.dn));
  PUSH.k=0;if(AO.mesh)AO.mesh.visible=false;if(pusher)pusher.g.visible=false;
  if(TW.ph==='idle'||TW.ph==='miss'){
    if(TW.ph==='miss'&&(!st||(st.pad&&!st.dn)))TW.ph='idle';
    if(TW.lock&&!st)TW.lock=false;   /* 抜いたあとは、いちど指をはなすまで、次をつままない */
    if(h&&!TW.lock){TW.n.copy(h.n);
      /* つまむ：先のまわり 1.1mm の、つまめる角栓。指をすべらせて先に当たったものも、つまむ */
      if(engaged){const p=plugs.nearGrab(h.p,TW.ph==='miss'?.0008:.0011);
        if(p){const q=p.plug;TW.ph='pull';TW.p=p;TW.P0.set(p.x,p.y,p.z);TW.n.set(p.nx,p.ny,p.nz);TW.head0=q.e*q.L;TW.gap=2*q.r*lerp(.6,1.3,S.look.size)*.9;TW.openT=0;
          const [ax,ay]=aimXY(st);planeAt(ax,ay,TW.P0,TW.W0);sndTick(1);if(navigator.vibrate)try{navigator.vibrate(5);}catch(e){}TW.th=twTilt(TW.P0,TW.n,handleDir(TW.n,false));TW.tip.copy(TW.P0).addScaledVector(TW.n,TW.head0+.0001);}
        else if(TW.ph!=='miss'){TW.ph='miss';TW.gap=0;sndTick(.5);}}
      if(TW.ph!=='pull'){const lift=TW.ph==='miss'?.00035:(st&&!engaged?.0016:.0022);TW.tipT.copy(h.p).addScaledVector(h.n,lift);if(!TW.vis)TW.tip.copy(TW.tipT);else TW.tip.lerp(TW.tipT,1-Math.exp(-dt*30));
        TW.openT=TW.ph==='miss'?0:1;const hd=handleDir(TW.n,false);TW.th+=(twTilt(h.p,h.n,hd)-TW.th)*.3;TW.vis=1;}}
    else if(TW.ph==='idle')TW.vis=0;
    tentOff();}
  if(TW.ph==='pull'){const p=TW.p;
    if(!st||!p.plug){if(p.plug)plugs.untug(p);TW.ph='idle';TW.p=null;TW.openT=1;tentOff();sndMove(0);}
    else{const [ax,ay]=aimXY(st);if(planeAt(ax,ay,TW.P0,_w1)){_w2.subVectors(_w1,TW.W0);}else _w2.set(0,0,0);
      /* 引いた分（画面にそった Dv）だけ、肌からも少しはなす（真上へ引くと、正面からは長さが見えないため） */
      const lat=_w2.length();TW.tipT.copy(TW.P0).addScaledVector(TW.n,TW.head0+lat*.6+.0001).add(_w2);TW.tip.lerp(TW.tipT,1-Math.exp(-dt*28));
      _w3.subVectors(TW.tip,TW.P0);const d=_w3.length();_w3.divideScalar(Math.max(1e-9,d));const ev=plugs.tug(p,d,_w3,dt);
      sndMove(Math.min(9,ev.v*1.6+ev.T*2500));TW.ten+=(Math.min(1,ev.T/.0012)-TW.ten)*(1-Math.exp(-dt*12));
      /* 引っぱられて、毛穴のまわりの肌が少し持ち上がる（肌の沈みの式を、まるい形・上向きで使う） */
      PU.uPrK.value=0;PU.uPrC.value.set(TW.P0.x,TW.P0.y,TW.P0.z,.0013);PU.uPrD.value.set(0,0,0,-(.00004+.0003*TW.ten));
      if(ev.res){TW.ph='show';TW.lock=true;TW.q=ev.res==='out'?plugs.PL.find(q=>q.held&&q.p===p&&!q.piece):ev.piece;TW.res=ev.res;TW.t=0;TW.openT=0;TW.gap=(TW.q?TW.q.r*lerp(.6,1.3,S.look.size)*2*.9:0);tentOff();sndMove(0);
        if(ev.res==='out'){if(SNEW)SX.shot('putsu',1);else sndPop(clamp((TW.q.r-.00013)/.00028,0,1));if(navigator.vibrate)try{navigator.vibrate(12);}catch(e){}S.pop=S.t;}else{sndSnap();S.brk=S.t;}
        const mm=TW.q?TW.q.L*1000*lerp(.8,1.15,S.look.size):0;track('tweezer_pluck',{res:ev.res,mm:Math.round(mm*10)/10,big:TW.q&&p.big?1:0});ui();}}}
  if(TW.ph==='show'){TW.t+=dt;const q=TW.q;
    /* 持ち上げて、少しカメラへ。角栓は先からぶら下がり、ゆっくりゆれる */
    TW.tipT.copy(TW.P0).addScaledVector(TW.n,.0042);vUp.setFromMatrixColumn(cam.matrixWorld,1);TW.tipT.addScaledVector(vUp,.0018);TW.tip.lerp(TW.tipT,1-Math.exp(-dt*7));
    if(q){const Lw=q.L*lerp(.8,1.15,S.look.size),sw=Math.sin(TW.t*2.3)*.16*Math.exp(-TW.t*.4)+Math.sin(TW.t*1.1+1)*.05;vR.setFromMatrixColumn(cam.matrixWorld,0);
      _w1.set(0,-1,0).addScaledVector(vR,sw).addScaledVector(TW.n,.18).normalize();   /* ぶら下がる向き */
      const head=q.r*lerp(.6,1.3,S.look.size)*.6;q.at={x:TW.tip.x+_w1.x*(Lw+head),y:TW.tip.y+_w1.y*(Lw+head),z:TW.tip.z+_w1.z*(Lw+head),nx:-_w1.x,ny:-_w1.y,nz:-_w1.z};q.tx=vR.x;q.ty=vR.y;q.tz=vR.z;plugs.upload();
      }
    /* 画面は寄らない（2026-12-03、作者の希望：いちいち寄るのはうるさい）。少し見せたら、しまう */
    if(TW.t>1.3)twAway();}
  else if(TW.ph!=='away')TWZ.k=Math.max(0,TWZ.k-dt*2.5);
  if(TW.ph==='away'){TW.k=Math.min(1,TW.k+dt/.35);const e=ss(0,1,TW.k);TW.tip.copy(TW.a0).addScaledVector(TW.ad,e*e);TWZ.k=Math.max(0,TWZ.k-dt*2.5);if(TW.k>=1){TW.ph='idle';TW.vis=0;TW.openT=1;}}
  /* 先のひらき・置く */
  TW.open+=(TW.openT-TW.open)*(1-Math.exp(-dt*(TW.openT<TW.open?40:16)));
  const vis=TW.vis||TW.ph==='pull'||TW.ph==='show'||TW.ph==='away';tweez.g.visible=!!vis;
  if(vis){const hd=handleDir(TW.n,TW.ph!=='idle');tweez.shape(TW.open,TW.ph==='miss'?0:TW.gap*(1-TW.open)+TW.gap*TW.open*0);
    /* 引いているあいだ、肌の持ち上がりのぶん、先も上げる（角栓の頭と先がずれないように） */
    _w3.copy(TW.tip);if(TW.ph==='pull'&&TW.p)_w3.addScaledVector(TW.n,(.00004+.0003*TW.ten)*TW.p.soft);tweez.place(_w3,TW.n,hd,TW.th);}
  return true;}

/* ===== ウェットティッシュ（技術試作4、2026-12-03 作者の感想から） =====
   「ふきとる」を押すと、1本指がウェットティッシュになる。肌をなぞると、指に巻いたティッシュが肌にそって動き、
   肌の上にねている角栓と、半分より出ている角栓が、ティッシュの肌の側にくっついてとれる。
   指をはなすと、ティッシュが浮いて裏返り、カメラの前で、とれた角栓を見せる。どこかを押すと、しまって終わり（プッシャーにもどる）。文字は出さない */
const TS={mode:false,ph:'idle',k:0,c:new THREE.Vector3(),n:new THREE.Vector3(0,0,1),tc:new THREE.Vector3(),tn:new THREE.Vector3(0,0,1),t:new THREE.Vector3(1,0,0),b:new THREE.Vector3(0,1,0),has:false,dist:0,lp:new THREE.Vector3(),
  p0:new THREE.Vector3(),q0:new THREE.Quaternion(),qm:new THREE.Quaternion(),n0:new THREE.Vector3(),ps:new THREE.Vector3(),q1:new THREE.Quaternion(),s:1,a0:new THREE.Vector3(),ad:new THREE.Vector3(),as:1,sp:0,got:0};
const TB={buf:new Float32Array(0),n:0,G:30,CS:.0015,cells:null,hi:.012,lo:-.02};
const _ta=new THREE.Vector3(),_tb=new THREE.Vector3(),_tm=new THREE.Matrix4(),_tq=new THREE.Quaternion(),_tx=new THREE.Vector3(1,0,0),_ty=new THREE.Vector3(0,1,0),_tv=new THREE.Vector3();
/* ティッシュの下の肌：まんなかから 19mm の三角形を、ティッシュの向き（t・b・n）に写して、1.5mm のます目に分けておく */
function tisPrep(c=TS.c,t=TS.t,b=TS.b,n=TS.n,R=.019){const I=T.index,B=P.base,R2=R*R,CS=TB.CS,G=Math.ceil(2*R/CS)+2,h0=G*CS/2,l=[];if(G!==TB.G){TB.G=G;TB.cells=null;}
  for(let k=0;k<PK.length;k++){const tr=PK[k],a=I[tr]*3,bb=I[tr+1]*3,d=I[tr+2]*3,dx=(B[a]+B[bb]+B[d])/3-c.x,dy=(B[a+1]+B[bb+1]+B[d+1])/3-c.y,dz=(B[a+2]+B[bb+2]+B[d+2])/3-c.z;if(dx*dx+dy*dy+dz*dz<R2)l.push(tr);}
  if(TB.buf.length<l.length*9)TB.buf=new Float32Array(l.length*9);const buf=TB.buf;let o=0;
  for(const tr of l)for(let j=0;j<3;j++){const a=I[tr+j]*3,x=B[a]-c.x,y=B[a+1]-c.y,z=B[a+2]-c.z;buf[o++]=x*t.x+y*t.y+z*t.z;buf[o++]=x*b.x+y*b.y+z*b.z;buf[o++]=x*n.x+y*n.y+z*n.z;}
  TB.n=l.length;const cells=TB.cells||(TB.cells=Array.from({length:G*G},()=>[]));for(const q of cells)q.length=0;
  for(let i=0;i<TB.n;i++){const q=i*9;const x0=Math.min(buf[q],buf[q+3],buf[q+6]),x1=Math.max(buf[q],buf[q+3],buf[q+6]),y0=Math.min(buf[q+1],buf[q+4],buf[q+7]),y1=Math.max(buf[q+1],buf[q+4],buf[q+7]);
    const i0=Math.max(0,Math.floor((x0+h0)/CS)),i1=Math.min(G-1,Math.floor((x1+h0)/CS)),j0=Math.max(0,Math.floor((y0+h0)/CS)),j1=Math.min(G-1,Math.floor((y1+h0)/CS));
    for(let jj=j0;jj<=j1;jj++)for(let ii=i0;ii<=i1;ii++)cells[jj*G+ii].push(q);}}
function tisH(X,Y){const G=TB.G,CS=TB.CS,h0=G*CS/2,ii=Math.floor((X+h0)/CS),jj=Math.floor((Y+h0)/CS);if(ii<0||jj<0||ii>=G||jj>=G)return null;const b=TB.buf;let best=null;
  for(const o of TB.cells[jj*G+ii]){const ax=b[o],ay=b[o+1],bx=b[o+3],by=b[o+4],cx=b[o+6],cy=b[o+7],d=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);if(Math.abs(d)<1e-14)continue;
    const u=((X-ax)*(cy-ay)-(cx-ax)*(Y-ay))/d,v=((bx-ax)*(Y-ay)-(X-ax)*(by-ay))/d;if(u<-1e-4||v<-1e-4||u+v>1.0001)continue;const h=b[o+2]*(1-u-v)+b[o+5]*u+b[o+8]*v;if(h>TB.hi||h<TB.lo)continue;if(best===null||h>best)best=h;}return best;}
function tisFrame(){vR.setFromMatrixColumn(cam.matrixWorld,0);const n=TS.n;TS.t.copy(vR).addScaledVector(n,-vR.dot(n));if(TS.t.lengthSq()<1e-6)TS.t.set(1,0,0).addScaledVector(n,-n.x);TS.t.normalize();TS.b.crossVectors(n,TS.t);}
function tisBegin(){TS.shot=0;TS.alb=0;TS.ph='wipe';TS.has=false;TS.dist=0;TS.sp=0;tis.clear();tis.g.visible=false;tis.g.scale.setScalar(1);}
/* 指をはなした：ほとんど動かさず、何もとれていなければ、そのまましまう。そうでなければ、浮いて裏返る */
function tisEnd(){if(TS.ph!=='wipe')return;sndStop();TS.s0=1;if(!TS.has){TS.ph='idle';return;}
  TS.p0.copy(tis.g.position);TS.q0.copy(tis.g.quaternion);TS.n0.copy(TS.n);_tq.setFromAxisAngle(_tx,Math.PI/2);TS.qm.copy(TS.q0).multiply(_tq);
  if(TS.dist<.0012&&!tis.got.length){tisAwayFrom(TS.n0,.016);return;}
  TS.ph='fly';TS.k=0;}
function tisAwayFrom(dir,len){TS.ph='away';TS.k=0;TS.a0.copy(tis.g.position);TS.ad.copy(dir).multiplyScalar(len);TS.as=tis.g.scale.x;}
function tisAway(){if(TS.ph!=='show'&&TS.ph!=='fly')return;place();vUp.setFromMatrixColumn(cam.matrixWorld,1);const d=cam.position.distanceTo(tis.g.position),vh=2*d*Math.tan(cam.fov*Math.PI/360);tisAwayFrom(vUp.clone().negate(),vh*.9);}
/* 見せる場所：カメラと鼻のあいだ（鼻までの半分）、画面の見える所のまんなか。とれた側（−z）をカメラに向ける */
function tisShowPose(){place();const w=canvas.clientWidth||1,h=canvas.clientHeight||1,hv=Math.max(1,h-PANEL);vR.setFromMatrixColumn(cam.matrixWorld,0);vUp.setFromMatrixColumn(cam.matrixWorld,1);cam.getWorldDirection(_tv);
  const d=Math.max(.04,cam.position.distanceTo(TS.p0)*.5);_rc.setFromCamera(ndc(w/2,hv*.47),cam);const dir=_rc.ray.direction;TS.ps.copy(cam.position).addScaledVector(dir,d/Math.max(.2,dir.dot(_tv)));
  const tv=Math.tan(cam.fov*Math.PI/360),visW=2*d*tv*w/h,visH=2*d*tv*hv/h;TS.s=Math.min(.9*visW/tis.W,.8*visH/tis.H);
  _ta.copy(vUp).negate();_tm.makeBasis(vR,_ta,_tv);TS.q1.setFromRotationMatrix(_tm);}
function tisStep(dt){if(!tis||TS.ph==='idle')return false;const g=tis.g;
  if(TS.ph==='wipe'){const h=tstroke&&tstroke.hit;
    if(h){TS.tc.copy(h.p);TS.tn.copy(h.n);if(!TS.has){TS.c.copy(h.p);TS.n.copy(h.n);TS.lp.copy(TS.c);TS.has=true;}}
    if(!TS.has)return false;const k=1-Math.exp(-dt*24);TS.c.lerp(TS.tc,k);TS.n.lerp(TS.tn,k).normalize();tisFrame();
    _tv.subVectors(TS.c,TS.lp);const mv=_tv.length(),vx=_tv.dot(TS.t),vy=_tv.dot(TS.b);TS.lp.copy(TS.c);TS.dist+=mv;TS.sp+=((dt>0?mv/dt:0)-TS.sp)*.25;
    tisPrep();tis.drape(tisH).shape(0);_tm.makeBasis(TS.t,TS.b,TS.n);g.quaternion.setFromRotationMatrix(_tm);g.position.copy(TS.c);g.scale.setScalar(1);g.visible=true;
    /* とる：指の腹の下（だ円の中）に入った角栓 */
    const L=S.look,c=TS.c,col=[];
    const got=plugs.take((q,p)=>{_ta.set(p.x-c.x,p.y-c.y,p.z-c.z);const X=_ta.dot(TS.t),Y=_ta.dot(TS.b),Z=_ta.dot(TS.n);if(Math.abs(Z)>.004||(X/tis.RX)**2+(Y/tis.RY)**2>1)return false;q._X=X;q._Y=Y;return true;});
    if(got.length){const ang=Math.atan2(vy,vx);for(const q of got){const body=[0,1,2].map(i=>{const cr=[.97,.94,.82][i],ye=[.95,.83,.5][i],am=[.86,.64,.33][i];let v=lerp(cr,ye,L.col*.85);v=lerp(v,q.col[i],.1);return lerp(v,am,L.tint*.8);});
        if(q.kind==='soft'){const w=[.985,.97,.92],t=[.95,.86,.66];for(let i=0;i<3;i++)body[i]=lerp(w[i],t[i],L.tint*.3);}   /* 白くてやわらかい角栓は、ティッシュの上でも白い */
        col.push({X:q._X,Y:q._Y,ang:(mv>2e-5?ang:Math.random()*6.28)+(Math.random()-.5)*.9,r:q.r*lerp(.6,1.3,L.size),L:q.L*lerp(.8,1.15,L.size),ox:q.ox*L.col,col:body,soft:q.kind==='soft'?1:0,hair:q.hair||null});}
      tis.add(col);TS.got+=got.length;ui();}
    if(mv>2e-6)tis.smear(Math.min(1,mv/.0015),vx,vy);
    sndWipe(Math.min(8,TS.sp*1000/9));return true;}
  if(TS.ph==='fly'){TS.k=Math.min(1,TS.k+dt/1.05);const k=TS.k,e=ss(0,1,k),er=ss(.08,1,k);tisShowPose();
    /* 浮いて（肌から 1cm）、カメラの前へ。とちゅうで裏返る */
    _ta.copy(TS.p0).addScaledVector(TS.n0,.012).lerp(TS.ps,.25);_tb.copy(TS.p0).lerp(_ta,e).lerp(_tv.copy(_ta).lerp(TS.ps,e),e);g.position.copy(_tb);
    if(er<.5)g.quaternion.slerpQuaternions(TS.q0,TS.qm,er*2);else g.quaternion.slerpQuaternions(TS.qm,TS.q1,(er-.5)*2);
    g.scale.setScalar(lerp(TS.s0||1,TS.s,e));tis.shape(ss(0,.75,k));if(k>=1){TS.ph='show';TS.k=0;svReset();SV.w=1;}return true;}
  if(TS.ph==='show'){TS.k+=dt;tisShowPose();SV.w+=((SV.used?0:1)-SV.w)*(1-Math.exp(-dt*4));
    /* 指でつまんで見ているように、ほんの少しゆれる（遊ぶ人が回し・寄りはじめたら、ゆれは止める） */
    const t=TS.k,wb=SV.w;_tq.setFromAxisAngle(_ty,Math.sin(t*1.25)*.07*wb);_svq.copy(TS.q1).multiply(_tq);_tq.setFromAxisAngle(_tx,Math.sin(t*.9+.6)*.05*wb);_svq.multiply(_tq);
    svApply(g,TS.ps,TS.s,_tq.copy(_svq));return true;}
  if(TS.ph==='away'){TS.k=Math.min(1,TS.k+dt/.42);const e=ss(0,1,TS.k);g.position.copy(TS.a0).addScaledVector(TS.ad,e*e);g.scale.setScalar(TS.as*(1-.25*e));
    if(TS.k>=1){g.visible=false;tis.clear();svReset();TS.ph='idle';TS.mode=!!TS.keep;TS.keep=false;toolUI();}return true;}
  return false;}


/* ===== 毛穴パック（2026-12-03 アップデート。ご意見箱・X の「毛穴パックで一気に取りたい」から。作者と決めたこと：道具の4つ目・何枚でも・乾くまで約6秒・半分くらいが根元まで） =====
   - 鼻をタップすると、パックを貼る（鼻の下半分：鼻先・小鼻・鼻のわき。鼻すじの上は残る）
   - 約6秒で乾く（ぬれた暗い色・つや → 白くかわく。かわくと、はしが少しめくれて、パリッと小さな音）。乾く前にはがすと、つく角栓が少ない
   - はしの近くをなぞると、そのはしから、はがれ目が反対のはしへ進む（指を動かした分だけ）。はがれた所が持ちあがるにつれて、ついた角栓が毛穴からのびて出てくる。
     根元まで抜けるもの（パックについて、棘のように立つ）と、とちゅうで折れて頭だけとれるもの（のこりは毛穴の中。プッシャー・ピンセットの出番）がある。
     どれが抜けるかは、はがれ目が通ったときに決まる：ゆっくりはがすほど・蒸しタオルをしっかりするほど・角栓が出ているほど抜けやすい。大物はめったに抜けない（ピンセット向き）
   - はがし終えると、パックが浮いて裏返り、カメラの前で見せる（ティッシュと同じ）。どこかを押すと、しまう。何枚でも貼れる
   - パックが鼻に貼ってあるあいだは、ほかの道具に持ちかえない（パックの下を押すと、すり抜けて見えるため）。仕上げると、そのまま外す
   - 文字は出さない */
const PA_DRY=6,PA_GAP=.00025,PA_LEN=.045,PA_H=.022,PA_LMIN=.026,PA_LMAX=.058;
/* パックの大きさ（2026-12-04、作者：鼻ぜんぶを一発でとれるくらいのも）。n＝ふつう、b＝大判。大判は乾くのに時間がかかり、根元まで抜ける割合が少し下がる（一発で全部とれて、ほかの道具を使わなくならないように） */
const PZS={n:{H:PA_H,LEN:PA_LEN,LMIN:PA_LMIN,LMAX:PA_LMAX,DRY:PA_DRY,pf:1},b:{H:.034,LEN:.056,LMIN:.036,LMAX:.072,DRY:10,pf:.72}};
let PZ=PZS[store.get('kakusen_pack_size','n')==='b'?'b':'n'],packN=null,packB=null;
const PA={mode:false,ph:'idle',k:0,ak:1,t:0,dk:0,c:new THREE.Vector3(),n:new THREE.Vector3(0,0,1),tx:new THREE.Vector3(1,0,0),ty:new THREE.Vector3(0,1,0),q0:new THREE.Quaternion(),q1:new THREE.Quaternion(),p0:new THREE.Vector3(),ps:new THREE.Vector3(),sc:1,sc1:1,
  f:0,sg:-1,s:0,al:.9,R:.003,st:null,vs:0,under:[],stuck:[],spikes:[],tab:0,tabSg:-1,tabE:1,dT:-1,lay:null,dry:0,shot:0,sheets:0,keep:false,a0:new THREE.Vector3(),ad:new THREE.Vector3(),t0:0,vert:false,lastS:0,sndT:0,vibT:0,got:{out:0,head:0}};
const _pa=new THREE.Vector3(),_pb=new THREE.Vector3(),_pn=new THREE.Vector3(),_pw=new THREE.Vector3(),_px=new THREE.Vector3(),_py=new THREE.Vector3(),_pm=new THREE.Matrix4(),_pq=new THREE.Quaternion();
let paRnd=0x51A7;const prnd=()=>{paRnd=(paRnd*1664525+1013904223)>>>0;return paRnd/4294967296;};
const paOn=()=>PA.ph==='in'||PA.ph==='on'||PA.ph==='peel'||PA.ph==='fly';   /* パックが鼻についている（持ちかえられない）あいだ */
function paBody(){const on=paOn();document.body.classList.toggle('packon',on);
  /* パックが鼻にあるあいだは、角栓の「肌より少し手前に描く」をやめる（筒の横の面は手前に寄りすぎて、パックごしに見えるため） */
  if(plugs){const m=plugs.plugMesh.material;const f=on||(typeof MK!=='undefined'&&MK.ph!=='idle')?0:-1;if(m.polygonOffsetFactor!==f){m.polygonOffsetFactor=f;m.needsUpdate=false;}}}
/* パックの大きさをかえる（鼻にパックがないときだけ） */
function pkSize(k){if(PA.ph!=='idle'||!packN)return;const z=PZS[k==='b'?'b':'n'];if(z===PZ)return;pack.g.visible=false;pack.clear();PZ=z;pack=z===PZS.b?packB:packN;store.set('kakusen_pack_size',z===PZS.b?'b':'n');pkSizeUI();track('pack_size',{size:z===PZS.b?'big':'normal'});S.dirty=true;}
function pkIdleSync(){const on=!!(PA.mode&&PA.ph==='idle'&&G.ph==='play');if(on!==S.pkidle){S.pkidle=on;document.body.classList.toggle('pkidle',on);}}
function pkSizeUI(){for(const b of document.querySelectorAll('#pkSize button'))b.classList.toggle('on',(b.dataset.z==='b')===(PZ===PZS.b));}
/* パックの中の場所 → ワールド（いまの形の上の点と、のりの面の向き） */
function paAt(X,Y,outP,outN){pack.sample(X,Y,outP,outN);pack.g.updateMatrixWorld();outP.applyMatrix4(pack.g.matrixWorld);if(outN)outN.transformDirection(pack.g.matrixWorld);return outP;}
/* 貼る：鼻の下半分の毛穴の平均の所と向き */
/* パックの +X を向ける方：画面の右。たてに近いときは画面の下（はがすはしになる） */
function paPref(){place();const r=new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld,0),u=new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld,1);return r.addScaledVector(u,-.75);}
/* 肌にそわせるとき、いちばん高い所からどこまで下がってよいか（場所で決める）。ふつうは深くまで肌にそう（ほお・小鼻のわきにのっても浮かない）。
   鼻先の下（鼻の穴のあいだ）のあたりだけ浅く（鼻の下へ巻きこまない）。2026-12-04、作者：たてにも自由に貼りたい。前は横向きの決まった形で決めていた */
function paDep(c,tx,ty){const fl=paFloor(),f=noseC(),w=new THREE.Vector3();
  return (X,Y)=>{w.copy(c).addScaledVector(tx,X).addScaledVector(ty,Y);const u=ss(fl+.009,fl+.002,w.y)*ss(.014,.007,Math.abs(w.x-f.c.x));return lerp(.026,.006,u);};}
/* 鼻の下のはし（ワールドの y）：いつもの貼り方の下のはしの少し下 */
function paFloor(){const z=PZ;PZ=PZS.n;const D0=paDefault();PZ=z;const ty0=new THREE.Vector3().crossVectors(D0.n,D0.tx);return D0.c.y-PA_H/2*Math.abs(ty0.y)-PA_LEN/2*Math.abs(D0.tx.y)-.0015;}
/* 貼る場所の決め方：指でのばしたとき（L＝{c,n,tx,len}）は、その線にそって。タップだけなら、鼻の下半分の毛穴の平均の所に横向き */
function paDefault(){const f=noseC();let c=new THREE.Vector3(),m=0;for(const p of plugs.pores){if(p.y>-.024||p.y<-.044||Math.abs(p.x)>.02)continue;c.x+=p.x;c.y+=p.y;c.z+=p.z;m++;}
  if(m<8)c.copy(f.c);else c.divideScalar(m);c.y+=.0012;
  /* 大判は、下のはしがふつうと同じ高さになるまで上へ（鼻の下へはみ出さない） */
  if(PZ!==PZS.n)c.y+=(PZ.H-PA_H)/2;
  c.z=paFz();return {c,n:PF_N.clone(),tx:new THREE.Vector3(1,0,0),len:PZ.LEN};}
function paApply(L){L=L||paDefault();const c=L.c,n=L.n;pack.setLen(L.len).field();
  PA.n.copy(n);PA.tx.copy(L.tx).addScaledVector(n,-L.tx.dot(n)).normalize();PA.ty.crossVectors(n,PA.tx);PA.c.copy(c);
  /* はがすはし：画面の右に来るほうのはし。たてに近いときは、下のはし（そこが乾くとめくれる） */
  place();vR.setFromMatrixColumn(cam.matrixWorld,0);PA.tabE=PA.tx.dot(paPref())>=0?1:-1;
  TB.hi=.03;TB.lo=-.045;tisPrep(PA.c,PA.tx,PA.ty,PA.n,.05);
  pack.drape(tisH,PA_GAP,paDep(PA.c,PA.tx,PA.ty));TB.hi=.012;TB.lo=-.02;
  _pm.makeBasis(PA.tx,PA.ty,PA.n);PA.q0.setFromRotationMatrix(_pm);pack.g.position.copy(PA.c);pack.g.quaternion.copy(PA.q0);pack.g.scale.setScalar(1);PA.sc=1;
  PA.ak=L.lay?LAY_K:1;pack.clear();pack.setDry(0);pack.attach(PA.ak);pack.g.visible=true;
  /* パックの下になる毛穴。少し出ている角栓・ねている角栓は、パックの下にかくす（パックを突きぬけて見えないように）。はがれ目が通ったら出す */
  PA.under.length=0;PA.stuck.length=0;PA.spikes.length=0;PA.got.out=0;PA.got.head=0;
  for(const p of plugs.pores){_pa.set(p.x-c.x,p.y-c.y,p.z-c.z);const X=_pa.dot(PA.tx),Y=_pa.dot(PA.ty);if(!pack.inside(X,Y,.0007))continue;const u={p,X,Y,done:false,hid:null};PA.under.push(u);
    const q=p.plug;if(q&&!q.held&&!q.tug){q.vis=0;u.hid=q;}}   /* パックの下の角栓は、かくす（パックごしに見えないように）。はがれ目が通ったら出す */
  /* 肌の上にねている角栓（抜けて、たおれたもの）：パックにくっつく（そのまま、パックの上にねる） */
  for(const q of plugs.PL){if(!q.free||q.held||!q.p)continue;const p=q.p;_pa.set(p.x-c.x,p.y-c.y,p.z-c.z);const X=_pa.dot(PA.tx),Y=_pa.dot(PA.ty);if(!pack.inside(X,Y,.0003))continue;
    q.held=1;q.vis=0;PA.spikes.push({q,X:X+(prnd()-.5)*.0012,Y:Y+(prnd()-.5)*.0012,jx:0,jy:0,flat:1,ang:prnd()*6.28,show:false});}
  pack.soak(PA.under.filter(u=>u.p.plug).map(u=>[u.X,u.Y,u.p.plug.r]));
  plugs.upload();PA.ph='in';PA.k=0;PA.t=0;PA.dk=0;PA.tab=0;PA.dry=0;PA.dT=-1;PA.s=0;PA.st=null;PA.shot=0;PA.alb=0;paBody();sndPackOn();S.dirty=true;}
/* はがれ目が、その毛穴を通った：くっつくか、根元まで抜けるか、どこで折れるかを決める */
function paPass(u){u.done=true;if(u.hid){u.hid.vis=1;u.hid=null;plugs.upload();}const p=u.p,q=p.plug;if(!q||q.held||q.tug)return;
  const L=q.L,ex=q.e,steam=G.steamK;
  /* くっつく：かわいているほど。折れて残った短い角栓（頭が肌の高さ）は、つきにくい */
  const pst=PA.dk*(q.stub?.5:.94);if(prnd()>pst)return;
  /* 根元まで抜ける：ゆっくりはがすほど・蒸しタオル・出ているほど。大物はめったに抜けない。目安で半分くらい */
  const slow=clamp((PA.vs-1.5)/1.5,-1,1);let pf=.5-.2*slow+.12*(steam-.5)+(ex>.3?.22:0);pf*=.55+.45*PA.dk;if(p.big)pf*=.35;if(q.stub)pf*=.9;pf*=PZ.pf;pf=clamp(pf,.05,.92);
  const full=prnd()<pf,o0=ex*L,snapD=Math.max(o0+.00025,o0+(L-o0)*lerp(.14,.6,prnd()));
  PA.stuck.push({p,q,X:u.X,Y:u.Y,full,snapD,jx:(prnd()-.5)*.45,jy:(prnd()-.5)*.45});}
/* くっついた角栓を引く（パックの、ついた所まで） */
function paTug(force){for(let i=PA.stuck.length-1;i>=0;i--){const s=PA.stuck[i],p=s.p;if(p.plug!==s.q){PA.stuck.splice(i,1);continue;}
    paAt(s.X,s.Y,_pa,null);_pb.set(_pa.x-p.x,_pa.y-p.y,_pa.z-p.z);let d=_pb.length();_pb.divideScalar(Math.max(1e-9,d));if(force)d=Math.max(d,s.full?s.q.L*1.01:s.snapD+1e-5);
    const ev=plugs.ptug(p,d,_pb,s.full,s.snapD);if(!ev.res)continue;PA.stuck.splice(i,1);const q=ev.piece;q.vis=1;
    const lie=q.L>.0055;   /* 長い1本は、立たずにねる */
    PA.spikes.push({q,X:s.X,Y:s.Y,jx:s.jx,jy:s.jy,flat:lie?1:0,ang:lie?(s.X>0?Math.PI:0)+(prnd()-.5)*.5:0,lx:lie?-Math.sign(s.X||1)*Math.min(Math.abs(s.X),q.L*.55):0,show:true});pack.mark([[s.X,s.Y,q.r*lerp(.6,1.3,S.look.size)]]);
    if(ev.res==='out'){PA.got.out++;if(S.t-PA.sndT>.035){PA.sndT=S.t;sndPop(clamp((q.r-.00013)/.00028,0,1)*.6);}S.pop=S.t;}else{PA.got.head++;if(S.t-PA.sndT>.03){PA.sndT=S.t;sndTick(.8);}}
    if(navigator.vibrate&&S.t-PA.vibT>.09){PA.vibT=S.t;try{navigator.vibrate(3);}catch(e){}}}}
/* パックについた角栓を、パックの上に置く（毎コマ）。頭がパックにつき、根元がパックから立つ。ねていたものは、パックの上にねる */
/* ねている角栓の、のりの面からの高さ（太さの何倍） */
const FLAT_H=.75;
function paSpikes(){if(!PA.spikes.length)return;pack.g.updateMatrixWorld();_px.set(1,0,0).transformDirection(pack.g.matrixWorld);_py.set(0,1,0).transformDirection(pack.g.matrixWorld);
  const sc=PA.sc*SV.z,sz=lerp(.8,1.15,S.look.size),hs=lerp(.6,1.3,S.look.size);   /* SV.z＝見せ場で寄った分（パックといっしょに大きく） */
  /* 見せ場で回して、布の側（おもて）がこちらを向いたら、のりの面の角栓はかくす（パックは厚みのない面なので、根元が布の側へ少し突き抜けて点に見えた。2026-12-05）。
     見せる形（pack.show）は、のりの面が +Z */
  let back=false;if(PA.ph==='show'&&SV.used){_pw.set(0,0,1).transformDirection(pack.g.matrixWorld);_pn.subVectors(cam.position,pack.g.position).normalize();back=_pw.dot(_pn)<-.06;}
  for(const s of PA.spikes){const q=s.q;if(!s.show){if(PA.ph==='peel'&&(PA.sg>0?s.X<PA.f-.0004:s.X>PA.f+.0004)){s.show=true;q.vis=1;}else continue;}
    if(PA.ph==='show')q.vis=back?0:1;
    paAt(s.X+(s.lx||0),s.Y,_pa,_pn);_pn.negate();   /* のりの面の外向き（ねている長い1本は、パックのまんなか寄りにずらす） */
    const Lw=q.L*sz*sc,hd=q.r*hs*.5*sc;
    if(s.flat){_pw.copy(_px).multiplyScalar(Math.cos(s.ang)).addScaledVector(_py,Math.sin(s.ang));const fh=q.r*hs*FLAT_H*sc;q.at={x:_pa.x+_pn.x*fh-_pw.x*Lw*.5,y:_pa.y+_pn.y*fh-_pw.y*Lw*.5,z:_pa.z+_pn.z*fh-_pw.z*Lw*.5,nx:_pw.x,ny:_pw.y,nz:_pw.z};q.tx=_pn.x;q.ty=_pn.y;q.tz=_pn.z;}
    else{_pw.copy(_pn).addScaledVector(_px,s.jx).addScaledVector(_py,s.jy).normalize();q.at={x:_pa.x+_pw.x*(Lw+hd*.35),y:_pa.y+_pw.y*(Lw+hd*.35),z:_pa.z+_pw.z*(Lw+hd*.35),nx:-_pw.x,ny:-_pw.y,nz:-_pw.z};q.tx=_px.x;q.ty=_px.y;q.tz=_px.z;}
    q.ph=0;q.e=1;q.Ld=q.L*sc;q.rs=s.flat?sc:sc*(1-.32*ss(1.2,3,sc));q.kd=Math.min(q.kap,s.flat?200:90)/sc;}
  plugs.upload();}
/* 見せる場所：カメラと鼻のあいだ、画面の見える所のまんなか。のりの面をカメラに向ける。画面がたて長なら、パックをたてにして大きく */
function paShowPose(){place();const w=canvas.clientWidth||1,h=canvas.clientHeight||1,hv=Math.max(1,h-PANEL);vR.setFromMatrixColumn(cam.matrixWorld,0);vUp.setFromMatrixColumn(cam.matrixWorld,1);cam.getWorldDirection(_tv);
  const d=Math.max(.05,cam.position.distanceTo(PA.c)*.55);_rc.setFromCamera(ndc(w/2,hv*.47),cam);const dir=_rc.ray.direction;PA.ps.copy(cam.position).addScaledVector(dir,d/Math.max(.2,dir.dot(_tv)));
  const tv=Math.tan(cam.fov*Math.PI/360),visW=2*d*tv*w/h,visH=2*d*tv*hv/h;PA.vert=hv>w*1.15;
  /* 見せる形（pack.show）は、のりの面が +Z。+Z をカメラへ向ける */
  _pb.copy(_tv).negate();if(PA.vert){PA.sc1=Math.min(.74*visH/pack.W,.8*visW/pack.H);_pa.copy(vR).negate();_pm.makeBasis(vUp,_pa,_pb);}else{PA.sc1=Math.min(.78*visW/pack.W,.7*visH/pack.H);_pm.makeBasis(vR,vUp,_pb);}
  PA.q1.setFromRotationMatrix(_pm);}
function paStep(dt){if(!pack||PA.ph==='idle')return false;const g=pack.g;
  if(PA.ph==='in'){PA.k=Math.min(1,PA.k+dt/(PA.ak<1?.22:.5));const e=ss(0,1,PA.k);pack.attach((1-e)*PA.ak);if(PA.k>=1){PA.ph='on';PA.t=0;sndPackOn(1);}return true;}
  if(PA.ph==='on'){PA.t+=dt;if(PA.t-PA.dT>.07||PA.t>=PZ.DRY){PA.dT=PA.t;pack.setDry(PA.t);}PA.dk=Math.pow(clamp(PA.t/PZ.DRY,0,1),1.25);
    /* かわいたら、はし（画面の右）が少しめくれる。はがす所の合図 */
    if(PA.t>=PZ.DRY){if(!PA.dry){PA.dry=1;sndCrack();}PA.tab=Math.min(1,PA.tab+dt/.45);PA.tabSg=-PA.tabE;pack.peel(PA.tabE*(pack.W/2-.0028*ss(0,1,PA.tab)),-PA.tabE,1.1*ss(0,1,PA.tab),.0016);}else pack.attach(0);
    return true;}
  if(PA.ph==='peel'){const W=pack.W,Xs=-PA.sg*W/2;PA.f=Xs+PA.sg*PA.s*W*1.02;const alT=2.55;   /* ページをめくるように、はがした所を、まだ貼ってある側へ折り返す（のりの面と、のびて出てくる角栓が見えるように） */PA.al+=(alT-PA.al)*(1-Math.exp(-dt*6));
    /* はやさ（パックの長さ／秒）：はがれ目の進み方から */
    const ds=(PA.s-PA.lastS)/Math.max(1e-4,dt);PA.lastS=PA.s;PA.vs+=(ds-PA.vs)*(1-Math.exp(-dt*(ds>PA.vs?10:2.5)));
    pack.peel(PA.f,PA.sg,PA.al,PA.R);
    for(const u of PA.under)if(!u.done&&(PA.sg>0?u.X<PA.f-.0003:u.X>PA.f+.0003))paPass(u);
    paTug(false);paSpikes();sndPeel(PA.st?Math.min(9,PA.vs*4):0);
    if(PA.s>=1)paFly();return true;}
  if(PA.ph==='fly'){PA.k=Math.min(1,PA.k+dt/1.05);const k=PA.k,e=ss(0,1,k),er=ss(.1,1,k);paShowPose();
    _pa.copy(PA.p0).addScaledVector(PA.n,.014).lerp(PA.ps,.25);_pb.copy(PA.p0).lerp(_pa,e).lerp(_tv.copy(_pa).lerp(PA.ps,e),e);g.position.copy(_pb);
    g.quaternion.slerpQuaternions(PA.q0,PA.q1,er);PA.sc=lerp(1,PA.sc1,e);g.scale.setScalar(PA.sc);pack.show(ss(0,.8,k));
    paTug(k>.4);paSpikes();if(k>=1){PA.ph='show';PA.k=0;svReset();SV.w=1;}return true;}
  if(PA.ph==='show'){PA.k+=dt;paShowPose();PA.sc=PA.sc1;SV.w+=((SV.used?0:1)-SV.w)*(1-Math.exp(-dt*4));
    /* 手に持って見ているように、ゆっくり少しかたむける（棘が立っているのが見えるように）。遊ぶ人が回し・寄りはじめたら、ゆれは止める */
    const t=PA.k,wb=SV.w;_pq.setFromAxisAngle(PA.vert?_tx:_ty,Math.sin(t*.9)*.2*wb);_svq.copy(PA.q1).multiply(_pq);_pq.setFromAxisAngle(PA.vert?_ty:_tx,Math.sin(t*.7+.8)*.09*wb);_svq.multiply(_pq);
    svApply(g,PA.ps,PA.sc,_pq.copy(_svq));paSpikes();return true;}
  if(PA.ph==='away'){PA.k=Math.min(1,PA.k+dt/.42);const e=ss(0,1,PA.k);g.position.copy(PA.a0).addScaledVector(PA.ad,e*e);paSpikes();
    if(PA.k>=1)paClear();return true;}
  return false;}
function paFly(){PA.ph='fly';PA.k=0;PA.st=null;sndPeel(0);for(const u of PA.under)if(!u.done)paPass(u);for(const sp of PA.spikes)if(!sp.show){sp.show=true;sp.q.vis=1;}PA.p0.copy(pack.g.position);pack.keep();
  const n=PA.got.out+PA.got.head+PA.stuck.length;PA.sheets++;track('pack_peel',{size:PZ===PZS.b?'big':'normal',n,dry:Math.round(PA.dk*100),sec:Math.round((S.t-PA.t0)*10)/10,steam:Math.round(G.steamK*100),sheet:PA.sheets});}
function paAway(){if(PA.ph!=='show'&&PA.ph!=='fly')return;if(PA.ph==='fly')paTug(true);track('pack_view',{out:PA.got.out,head:PA.got.head,sec:Math.round(PA.k*10)/10});
  place();vUp.setFromMatrixColumn(cam.matrixWorld,1);const d=cam.position.distanceTo(pack.g.position),vh=2*d*Math.tan(cam.fov*Math.PI/360);PA.ph='away';PA.k=0;PA.a0.copy(pack.g.position);PA.ad.copy(vUp).multiplyScalar(-vh*.95);paBody();S.dirty=true;}
/* しまう：パックとパックについた角栓を消す */
function paClear(){svReset();for(const s of PA.spikes)plugs.drop(s.q);PA.spikes.length=0;PA.stuck.length=0;PA.under.length=0;pack.g.visible=false;pack.clear();PA.ph='idle';PA.sc=1;pack.g.scale.setScalar(1);PA.mode=PA.mode||PA.keep;PA.keep=false;paBody();toolUI();S.dirty=true;}
/* 途中でやめる（仕上げる・もう一度・つめなおす）：くっついていた角栓はもとにもどし、かくしていた角栓は出す */
function paKill(){if(!pack)return;for(const s of PA.stuck)if(s.p.plug===s.q)plugs.untug(s.p);for(const u of PA.under)if(u.hid){u.hid.vis=1;u.hid=null;}
  for(const s of PA.spikes){if(s.flat&&!s.show){s.q.held=0;s.q.vis=1;s.q.at=null;}else plugs.drop(s.q);}PA.spikes.length=0;PA.stuck.length=0;PA.under.length=0;
  pack.g.visible=false;pack.clear();PA.ph='idle';PA.st=null;PA.sc=1;pack.g.scale.setScalar(1);sndPeel(0);plugs.upload();paBody();S.dirty=true;}
/* はがしはじめる・つづける：指に近いほうのはしから。指を動かした分（画面の上の長さ）だけ、はがれ目が進む */
/* 指でなぞって貼る（2026-12-04 3時、作者：思った所に、思った角度で、眉毛サロンのストリップのように）。
   パックは、顔を正面から見た平面の上で決めて、肌へは正面から下ろす（X＝ワールドの x、Y＝ワールドの y）。押した所がパックの一方のはし、指の所がもう一方のはし。
   向きも長さも指のとおり（最小・最大の長さだけ守る）。自動でずらしたり回したりはしない。
   前は、押した所の肌の向きに合わせた斜めの面の上で決めて、鼻のまんなか・上へ自動で寄せていたので、なぞった線と貼れた所・角度がずれていた（小鼻にかかると右下がりになった）。
   乾くまでは：はしの丸（PKH）をつまむ＝そのはしだけ動かす（もう一方は動かない）、パックの上をなぞる＝向きはそのままでずらす、パックの外からなぞる＝そこから貼りなおす */
const PF_N=new THREE.Vector3(0,0,1),PK_R=46;
let paFzC=null;const paFz=()=>paFzC!==null?paFzC:(paFzC=noseC().c.z);
/* 画面の点 → 正面の平面の上の場所（その点に見えている肌の x・y） */
function paF(x,y){const h=hitAt(x,y);if(h)return {X:h.p.x,Y:h.p.y};const nc=noseC(),o=new THREE.Vector3();return planeAt(x,y,nc.c,o)?{X:o.x,Y:o.y}:null;}
/* A から B へ。A がはし。短すぎ・長すぎのときは、A から B の向きへ最小・最大の長さ */
function paSeg(A,B){let dx=B.X-A.X,dy=B.Y-A.Y,d=Math.hypot(dx,dy);if(d<1e-6){dx=1;dy=0;d=1e-6;}const ux=dx/d,uy=dy/d,ln=clamp(d,PZ.LMIN,PZ.LMAX);
  const tx=new THREE.Vector3(ux,uy,0);if(tx.dot(paPref())<0)tx.negate();   /* +X は画面の右（たてに近いときは下）。はがすはしになる。向きを逆にしても、貼る所は同じ */
  return {c:new THREE.Vector3(A.X+ux*ln/2,A.Y+uy*ln/2,paFz()),n:PF_N.clone(),tx,len:ln,raw:d};}
/* いまのパックの両はし（正面の平面の上） */
function paEnds(){const h=pack.W/2;return [{X:PA.c.x-PA.tx.x*h,Y:PA.c.y-PA.tx.y*h},{X:PA.c.x+PA.tx.x*h,Y:PA.c.y+PA.tx.y*h}];}
/* いまのパックの両はしの、画面の上の場所（肌にそった形の上） */
function paEndPx(){place();pack.g.updateMatrixWorld();const w=canvas.clientWidth,h=canvas.clientHeight,v=new THREE.Vector3(),W=pack.W;return [-1,1].map(s=>{paAt(s*W/2*.96,0,v,null);v.project(cam);return [(v.x+1)/2*w,(1-v.y)/2*h];});}
function paLayShape(){const L=PA.lay;
  if(L.mv){const f=paF(L.x1,L.y1)||L.f0,M=L.mv;return {c:new THREE.Vector3(M.X+f.X-L.f0.X,M.Y+f.Y-L.f0.Y,paFz()),n:PF_N.clone(),tx:M.tx.clone(),len:M.len};}
  if(L.end){const f=paF(L.x1,L.y1),B=f?{X:f.X+L.end.oX,Y:f.Y+L.end.oY}:L.end.B0;return paSeg(L.end.F,B);}
  return paSeg(L.a,L.b);}
/* 見本は、貼ったときと同じ形（肌にそわせる）。少しだけ浮かせて、まだ貼っていないのが分かるように（LAY_K） */
const LAY_K=.3;
function paLayShow(){const S0=paLayShape();pack.setLen(S0.len);PA.n.copy(S0.n);PA.tx.copy(S0.tx);PA.ty.crossVectors(S0.n,S0.tx);PA.c.copy(S0.c);
  TB.hi=.03;TB.lo=-.045;tisPrep(S0.c,PA.tx,PA.ty,PA.n,.05);pack.drape(tisH,PA_GAP,paDep(S0.c,PA.tx,PA.ty));TB.hi=.012;TB.lo=-.02;pack.attach(LAY_K);
  _pm.makeBasis(PA.tx,PA.ty,PA.n);pack.g.quaternion.setFromRotationMatrix(_pm);pack.g.position.copy(S0.c);pack.g.scale.setScalar(1);pack.setDry(0);pack.g.visible=true;S.dirty=true;}
function paDown(id,x,y){if(PA.ph==='show'){paAway();return;}
  if(PA.ph==='idle'){const a=paF(x,y);if(!a){paApply();return;}PA.lay={id,a,b:{X:a.X,Y:a.Y},x0:x,y0:y,x1:x,y1:y,far:0,how:'new'};PA.ph='lay';PA.st={id,lay:1};pack.clear();paLayShow();sndPackOn(.5);return;}
  /* 乾くまでは貼り直せる：はしの丸の近く＝そのはし、パックの上＝ずらす、外＝なぞりなおす。動かさずにはなしたら何もしない */
  if(PA.ph==='in'||(PA.ph==='on'&&PA.t<PZ.DRY)){const e=paEndPx(),d0=Math.hypot(x-e[0][0],y-e[0][1]),d1=Math.hypot(x-e[1][0],y-e[1][1]);
    const k=Math.min(d0,d1)<PK_R?(d0<d1?'e0':'e1'):paHit(x,y,26)?'mv':'re';PA.st={id,wet:1,k,x0:x,y0:y};return;}
  if(PA.ph==='on'&&!paHit(x,y,40))return;   /* 乾いたら、パックのまわりを押したときだけはがす */
  if(PA.ph!=='on'&&PA.ph!=='peel')return;
  place();pack.g.updateMatrixWorld();const a=_pa.set(-pack.W/2,0,0).applyMatrix4(pack.g.matrixWorld).project(cam),b=_pb.set(pack.W/2,0,0).applyMatrix4(pack.g.matrixWorld).project(cam),w=canvas.clientWidth,h=canvas.clientHeight;
  const ax=(a.x+1)/2*w,ay=(1-a.y)/2*h,bx=(b.x+1)/2*w,by=(1-b.y)/2*h,Lpx=Math.max(60,Math.hypot(bx-ax,by-ay));
  if(PA.ph==='on'){const side=((x-(ax+bx)/2)*(bx-ax)+(y-(ay+by)/2)*(by-ay))>=0?1:-1;PA.sg=-side;PA.s=0;PA.lastS=0;PA.vs=0;PA.al=PA.tab>0&&side===PA.tabE?1.1:.2;PA.ph='peel';PA.t0=S.t;paBody();}
  PA.st={id,x0:x,y0:y,s0:PA.s,L:Lpx*.85};S.dirty=true;}
function paMove(id,x,y){const st=PA.st;if(!st||st.id!==id)return;
  if(st.wet){if(Math.hypot(x-st.x0,y-st.y0)<(st.k==='re'?9:5))return;paRelay(st,x,y);return;}
  if(PA.ph==='lay'){const L=PA.lay;if(L.a){const b=paF(x,y);if(b)L.b=b;}L.x1=x;L.y1=y;L.far=Math.max(L.far,Math.hypot(x-L.x0,y-L.y0));paLayShow();return;}
  if(PA.ph!=='peel')return;const s=st.s0+Math.hypot(x-st.x0,y-st.y0)/st.L;if(s>PA.s)PA.s=Math.min(1,s);S.dirty=true;}
function paUp(id){if(PA.st&&PA.st.id===id){PA.st=null;sndPeel(0);
  if(PA.ph==='lay'){const L=PA.lay,sh=(L.mv||L.end||L.far>=14)?paLayShape():null;if(sh)sh.lay=1;PA.lay=null;PA.ph='idle';paApply(sh||L.prev||null);
    if(L.prev)track('pack_relay',{how:L.how,size:PZ===PZS.b?'big':'normal'});}}}
function paLayCancel(){if(PA.ph!=='lay')return;const pv=PA.lay.prev;PA.lay=null;PA.ph='idle';pack.g.visible=false;pack.clear();if(pv)paApply(pv);S.dirty=true;}   /* 貼り直しの途中でやめたら、もとの所に貼りなおす */
/* 乾く前のパックを、はがして貼りなおしはじめる */
function paRelay(st,x,y){const prev={c:PA.c.clone(),n:PA.n.clone(),tx:PA.tx.clone(),len:pack.W,lay:1},E=paEnds(),id=st.id,f0=paF(st.x0,st.y0);paKill();
  const L={id,prev,x0:st.x0,y0:st.y0,x1:x,y1:y,far:Math.hypot(x-st.x0,y-st.y0),how:'redraw'};
  if(st.k==='mv'&&f0){L.how='move';L.f0=f0;L.mv={X:prev.c.x,Y:prev.c.y,tx:prev.tx,len:prev.len};}
  else if((st.k==='e0'||st.k==='e1')&&f0){L.how='end';const i=st.k==='e0'?0:1,B=E[i];L.end={F:E[1-i],B0:B,oX:B.X-f0.X,oY:B.Y-f0.Y};}
  else{L.a=f0||E[0];L.b=paF(x,y)||L.a;}
  PA.lay=L;PA.ph='lay';PA.st={id,lay:1};paLayShow();sndPackOn(.5);}
/* はしの丸：乾くまで、パックの両はしに出す（つまむと、そのはしだけ動く）。文字は出さない */
const PKH=[];let pkhOn=0;
function paHandles(){const on=!!(pack&&pack.g.visible&&G.ph==='play'&&(PA.ph==='lay'||PA.ph==='in'||(PA.ph==='on'&&PA.t<PZ.DRY)));
  if(!on){if(pkhOn){for(const d of PKH)d.style.opacity='0';pkhOn=0;}return;}
  if(!PKH.length)for(let i=0;i<2;i++){const d=document.createElement('div');d.className='pkh';document.body.appendChild(d);PKH.push(d);}
  const r=canvas.getBoundingClientRect(),e=paEndPx(),fade=PA.ph==='on'?1-ss(PZ.DRY-.8,PZ.DRY,PA.t):1;
  for(let i=0;i<2;i++){const d=PKH[i];d.style.transform=`translate(${(r.left+e[i][0]).toFixed(1)}px,${(r.top+e[i][1]).toFixed(1)}px)`;d.style.opacity=String(fade);}pkhOn=1;}
/* 見せ場をしまう（タップ・右下の「しまう」） */
function showClose(how){let w='';const turned={rot:Math.round(SV.rot*57.3),zoom:Math.round(SV.zmax*10)/10,moved:SV.mv?1:0};if(TS.ph==='show'){tisAway();toolUI();w='wipe';}else if(PA.ph==='show'){paAway();w='pack';}else if(HR.ph==='show'){heraAway();w='hera';}else if(SU.ph==='show'){sucAway();w='suc';}else return;$('#shX').classList.remove('on');try{track('show_close',Object.assign({what:w,how},turned));}catch(e){}S.dirty=true;}   /* 向き・寄りは、しまい終えたときにもどす（svReset。tisStep・paClear） */
/* --- 見せ場を回す・寄る・ずらす（SV） ---
   1本指でなぞる＝回す（画面の左右＝たての軸のまわり、上下＝横の軸のまわり。横から見ると角栓が立っているのが分かるまで、どこまでも回せる）
   2本指でつまむ＝寄る・はなれる（指のあいだを中心に）、2本指でずらす＝動かす。マウスは左ドラッグ＝回す、ホイール＝寄る、右ドラッグ＝動かす
   しまう操作（短いタップ・右下の「しまう」）は前のまま。なぞる・2本指ではしまわない */
const SV_ZMIN=.7,SV_ZMAX=3,SV_ROT=.0105;   /* 回す：1px で 0.0105 ラジアン（約150px で90°） */
const _svq=new THREE.Quaternion(),_svc=new THREE.Quaternion(),_svA=new THREE.Vector3(),_svB=new THREE.Vector3();
function svOn(){return G.ph==='play'&&(TS.ph==='show'||PA.ph==='show'||HR.ph==='show'||SU.ph==='show');}
function svReset(){SV.q.identity();SV.z=1;SV.ox=0;SV.oy=0;SV.used=0;SV.rot=0;SV.zmax=1;SV.mv=0;SV.drag=null;SV.pin=null;S.dirty=true;}
function svTurn(dx,dy){_svA.set(0,1,0);_svq.setFromAxisAngle(_svA,dx*SV_ROT);_svB.set(1,0,0);_svc.setFromAxisAngle(_svB,dy*SV_ROT);_svq.multiply(_svc);SV.q.premultiply(_svq).normalize();SV.rot+=Math.hypot(dx,dy)*SV_ROT;SV.used=1;S.dirty=true;}
/* 見せる所のまんなか（画面の px）。tisShowPose・paShowPose と同じ（見える所のまんなかの少し上） */
function svC(){const w=canvas.clientWidth||1,h=canvas.clientHeight||1;return [w/2,Math.max(1,h-PANEL)*.47];}
function svClampO(){const w=canvas.clientWidth||1,hv=Math.max(1,(canvas.clientHeight||1)-PANEL);SV.ox=clamp(SV.ox,-w*.5,w*.5);SV.oy=clamp(SV.oy,-hv*.47,hv*.53);}
/* (mx,my) を中心に f 倍。その点の下にあるものは、指の下のまま */
function svZoom(mx,my,f){const z=clamp(SV.z*f,SV_ZMIN,SV_ZMAX),r=z/SV.z;if(r===1)return;const c=svC(),cx=c[0]+SV.ox,cy=c[1]+SV.oy;SV.ox=mx+(cx-mx)*r-c[0];SV.oy=my+(cy-my)*r-c[1];SV.z=z;SV.zmax=Math.max(SV.zmax,z);SV.used=1;svClampO();S.dirty=true;}
function svPan(dx,dy){SV.ox+=dx;SV.oy+=dy;if(Math.hypot(dx,dy)>.5)SV.mv=1;SV.used=1;svClampO();S.dirty=true;}
/* 見せる形（pos・q・大きさ）に、遊ぶ人の分をのせる。g＝ティッシュ・パック。base＝見せる向き（ゆれこみ） */
function svApply(g,ps,sc,base){const h=canvas.clientHeight||1;cam.getWorldDirection(_svA);const dep=Math.max(.01,_svB.subVectors(ps,cam.position).dot(_svA)),k=2*dep*Math.tan(cam.fov*Math.PI/360)/h;
  vR.setFromMatrixColumn(cam.matrixWorld,0);vUp.setFromMatrixColumn(cam.matrixWorld,1);g.position.copy(ps).addScaledVector(vR,SV.ox*k).addScaledVector(vUp,-SV.oy*k);g.scale.setScalar(sc*SV.z);
  /* 回した分は、カメラから見た向き：カメラの向き × q × カメラの向きの逆 */
  _svc.copy(cam.quaternion).multiply(SV.q).multiply(_svq.copy(cam.quaternion).invert());g.quaternion.copy(_svc).multiply(base);}
let shxOn=0;
/* 回せることを知らせる絵（#svHint、文字なし）：はじめの2回の見せ場だけ、見せはじめて3.5秒まで・回す・寄るまで。回したら、もう出さない（kakusen_svhint） */
let svhN=store.get('kakusen_svhint',0),svhOn=0,svhCnt=0;
function svHintSync(){const b=$('#svHint');if(!b)return;const k=TS.ph==='show'?TS.k:PA.ph==='show'?PA.k:HR.ph==='show'?HR.k:SU.ph==='show'?SU.k:-1;
  if(svOn()&&!svhCnt)svhCnt=1;   /* 見せはじめ：数える */
  if(!svOn()&&svhCnt){svhCnt=0;if(svhN<9){svhN++;store.set('kakusen_svhint',svhN);}}
  if(SV.used&&svhN<9){svhN=9;store.set('kakusen_svhint',9);}
  const on=svOn()&&svhN<2&&!SV.used&&k>=.35&&k<3.8;if(on){const y=(PANEL+120)+'px';if(b.style.bottom!==y)b.style.bottom=y;}if(on!==!!svhOn){svhOn=on?1:0;b.classList.toggle('on',on);}}
function showSync(){const on=G.ph==='play'&&(TS.ph==='show'||PA.ph==='show'||HR.ph==='show'||SU.ph==='show'),b=$('#shX');if(!b)return;{const w=$('#shWipe'),wo=G.ph==='play'&&HR.ph==='show'&&HR.items.length>0&&TS.ph==='idle';if(w){if(wo)w.style.bottom=(PANEL+126)+'px';if(wo!==!!w.classList.contains('on'))w.classList.toggle('on',wo);}const o=$('#shOut'),oo=G.ph==='play'&&SU.ph==='show'&&!SU.out&&SU.tank.length>0;if(o){if(oo)o.style.bottom=(PANEL+126)+'px';if(oo!==!!o.classList.contains('on'))o.classList.toggle('on',oo);}}if(on){const y=(PANEL+56)+'px';   /* 帯をたたむつまみ（#fold、高さ44）の上 */if(b.style.bottom!==y)b.style.bottom=y;}if(on!==!!shxOn){shxOn=on?1:0;b.classList.toggle('on',on);}}
/* パックが乾いたら、どこをつまめばはがれるかを絵で見せる（2026-12-04 夜、ご意見箱「剥がす所が分かりにくい・矢印がほしい」「ドラッグするとパックが動く」から）。
   めくれたはし（PA.tabE）に、つまみの形と、反対のはしへ向かう矢印（コードで描いた SVG。絵文字・文字は使わない）。乾く前のはしの丸（動かす）とは形も色も変えて、まちがえにくく。はがしはじめたら消える */
let pkTabOn=0;
function paTabMark(){const el=$('#pkTab');if(!el)return;const mk=!!(mask&&G.ph==='care'&&MK.ph==='on'&&MK.t>1.7&&!ORB.on&&CT.fin<0),on=mk||!!(pack&&pack.g.visible&&G.ph==='play'&&PA.ph==='on'&&PA.t>=PZ.DRY&&!ORB.on);   /* シートマスクのはがすはしにも、同じ印（2026-12-05） */
  if(!on){if(pkTabOn){el.classList.remove('on');pkTabOn=0;}return;}
  const r=canvas.getBoundingClientRect(),e=mk?mkEndPx():paEndPx(),i=mk?1:PA.tabE>0?1:0,a=e[i],b=e[1-i],dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)||1,ang=Math.atan2(dy,dx),f=Math.cos(ang)<0?-1:1,k=clamp(L*.62/80,.55,1.15);
  el.style.transform=`translate(${(r.left+a[0]).toFixed(1)}px,${(r.top+a[1]).toFixed(1)}px) rotate(${ang.toFixed(3)}rad) scale(1,${f})`;const g=el.querySelector('.ars');if(g){const v='scale('+k.toFixed(2)+')';if(g.getAttribute('transform')!==v)g.setAttribute('transform',v);}
  if(!pkTabOn){el.classList.add('on');pkTabOn=1;}}
/* 画面の (x,y) が、いまのパックの上か（まわり pad px まで）。パックは鼻にそって曲がっているので、パックの上の点を画面に写して近さで見る */
function paHit(x,y,pad){if(!pack||!pack.g.visible)return false;place();pack.g.updateMatrixWorld();const w=canvas.clientWidth,h=canvas.clientHeight,v=new THREE.Vector3(),W=pack.W,H=pack.H;let best=1e9,step=0;
  const pts=[];for(let a=0;a<9;a++)for(let b=0;b<5;b++){const X=(a/4-1)*W/2*.96,Y=(b/2-1)*H/2*.9;if(!pack.inside(X,Y,0))continue;paAt(X,Y,v,null);v.project(cam);pts.push([(v.x+1)/2*w,(1-v.y)/2*h]);}
  for(let i=0;i<pts.length;i++){const p=pts[i];best=Math.min(best,Math.hypot(p[0]-x,p[1]-y));if(i)step=Math.max(step,Math.hypot(p[0]-pts[i-1][0],p[1]-pts[i-1][1]));}
  return best<Math.max(pad,Math.min(step,60)*.6+pad*.5);}
/* 見せているときの絵を、いちばん多くついた1枚だけ残す（結果画像の左下に使う） */
function paShotGrab(){if(!pack||PA.ph!=='show'||PA.shot||PA.k<.35)return;PA.shot=1;const n=PA.spikes.length;if(n<(G.pkN||0))return;
  const cv=renderer.domElement,W=cv.width,H=cv.height;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;pack.g.updateMatrixWorld();
  for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){_tv.set(a*pack.W/2,b*pack.H/2,0);pack.g.localToWorld(_tv);_tv.project(cam);const px=(_tv.x+1)/2*W,py=(1-_tv.y)/2*H;x0=Math.min(x0,px);x1=Math.max(x1,px);y0=Math.min(y0,py);y1=Math.max(y1,py);}
  const cx=(x0+x1)/2,cy=(y0+y1)/2,S2=Math.max(x1-x0,y1-y0)*1.08,c=document.createElement('canvas');c.width=c.height=540;
  c.getContext('2d').drawImage(cv,cx-S2/2,cy-S2/2,S2,S2,0,0,540,540);freeCv(G.pkShot);G.pkShot=c;G.pkN=n;}
/* 音：貼る＝こもった「ぺた」、かわいた＝小さな「パリッ」、はがす＝細かい「ぺりぺり」（はやいほど多く）。高い音・長い音は使わない */
function sndPackOn(soft){if(!AU.ctx||!S.sound)return;const C=AU.ctx,t=C.currentTime,o=C.createOscillator(),g=C.createGain();o.type='sine';o.frequency.setValueAtTime(soft?120:170,t);o.frequency.exponentialRampToValueAtTime(60,t+.08);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(soft?.08:.18,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+.12);o.connect(g).connect(AU.out);o.start(t);o.stop(t+.14);}
function sndCrack(){if(!AU.ctx||!S.sound)return;for(let i=0;i<4;i++)setTimeout(()=>sndTick(.35+.3*Math.random()),i*38+Math.random()*25);}
function sndPeel(v){if(!AU.ctx)return;const t=AU.ctx.currentTime,a=S.sound?clamp(v/9,0,1)*(SNEW?.022:.07):0;AU.g.gain.setTargetAtTime(a,t,.04);AU.f.frequency.setTargetAtTime(420+v*60,t,.06);
  if(SNEW){SX.peel(v);return;}   /* 新しい音：ぺりぺり（細かい粒を、はがす速さで） */
  if(v>0&&S.sound){const dt=Math.min(.1,Math.max(0,t-AU.last));AU.last=t;AU.gt+=dt*v*3;if(AU.gt>=1){AU.gt-=1+Math.random()*.6;sndTick(.25+.35*Math.random());}}}

/* ===== 仕上げの引きしめ（2026-12-04、枝 hanakakusen-care。作者の言葉：遊ぶ人は、穴があいた状態で終わりたくない。引きしまれば、化粧水でも氷でもなんでもいい。
   ちゃんと除去して、引きしめて、「やったー」となりたい。ご意見箱にも「アフターがビフォーより汚くて萎える」「穴があいたまま終わるのでモヤモヤ」） =====
   - 「仕上げる」のあと、結果画像の前の1段（G.ph＝care）。道具は、冷やした化粧水をふくませたコットン（cotton.js）。鼻をトントンとたたく（パッティング）
   - 指を置くと1回、置いたままにすると、トントンと続けてたたく（指を動かすと、たたく所もついてくる）。マウスは、乗せると浮いたまま、ついてくる
   - たたいた所：角栓がぬけた毛穴の暗い穴が、じわっと小さく・うすくなり、赤みがひく（plugs.js の cool・tv）。角栓が残っている毛穴は、そのまま。
     肌の上にねている角栓（押し出したまま拭いていないもの）は、コットンにつく。肌にはひんやりしたつや（wet）がのって、ゆっくり落ち着く
   - 鼻ぜんぶ（毛穴の CARE_DONE＝9割）を引きしめると、光がすっと流れ、澄んだ音が鳴り、画面が少し寄って引く（文字は出さない）→ 結果へ
   - 下の帯に、進み具合の線と「おわる」（とばして結果へ）。本物では毛穴は「閉じる」のではなく、冷やして一時的に引きしまって見えるだけ（更新情報・告知で言い切らない）
   - 2026-12-04 朝、ご意見箱で大不評（約20件：「まだ穴が残っているのに勝手に終わる」「時間制限をなくして」「気がすむまでポンポンしたい」）を受けて直した：
     ・勝手に結果へ進まない。ぜんぶ引きしまっても、そのまま好きなだけたたける。結果へは「結果を見る」を押したときだけ（CT.fin：-1＝まだ、0以上＝やったーの演出中、-2＝仕上がった）
     ・数えるのは角栓がぬけた毛穴だけ（plugs.cooled）。CARE_DONE（97%）まで来たら、やったーの光といっしょに、のこりの毛穴もぜんぶ引きしめる（plugs.coolAll）＝穴が残ったまま「100%」にならない
     ・進み具合は、線ではなく「73%」の数字で出す（線だと時間制限に見えたため、作者の判断）。仕上がると焙じ茶色・太字
   - 同じ朝、作者の希望で足した：
     ・拭く：指を置いて12pxより動かすと、コットンが肌にそってすべり、なぞった所を引きしめる（CT.ph＝wipe、wipeStep。動かさずに置けば今までどおりトントン）
     ・角栓をとる画面にもどる（#careBack、careBack）。もどって角栓をとり、「仕上げる」でまた引きしめへ。引きしめた毛穴はそのまま残る */
const CARE_R=.0068,CARE_LIFT=.0085,CARE_SIDE=.012,CARE_T=[.075,.13,.25],CARE_DONE=.97,CARE_OFF=34;   /* たたく半径・浮く高さ・浮くとき手前へよける長さ・1回の時間（おりきる・はなれはじめる・上がりきる）・おわりの割合・指の上に出す px */
const CT={on:false,st:null,hit:null,hov:null,ph:'idle',pk:0,lift:1,sq:0,vis:0,vt:0,c:new THREE.Vector3(),n:new THREE.Vector3(0,0,1),t:new THREE.Vector3(1,0,0),b:new THREE.Vector3(0,1,0),
  a:new THREE.Vector3(),an:new THREE.Vector3(0,0,1),a0:new THREE.Vector3(),an0:new THREE.Vector3(0,0,1),rot:0,pats:0,t0:0,fin:-1,z0:1,demo:0,idle:0,got:0,applied:false};
let cotton=null,lotion=null,mask=null;const WET={mesh:null,a:null,fl:null,idx:null,U:{uL:LDIR,uK:{value:1},uSw:{value:-1},uSwK:{value:0}},on:false};
const _ca=new THREE.Vector3(),_cb=new THREE.Vector3(),_cm=new THREE.Matrix4(),_cq=new THREE.Quaternion(),_cz=new THREE.Vector3(0,0,1);
/* ひんやりしたつや：鼻のまわりの肌の三角形だけを写した網に、冷たい光の映りこみを足す（足し算でのせる）。aWet＝ぬれ具合（たたいた所が 1、ゆっくり 0.24 まで落ち着く） */
function wetInit(){const g=new THREE.BufferGeometry(),I=T.index,l=[],vs=new Set();for(let k=0;k<PK.length;k++){const t=PK[k];l.push(I[t],I[t+1],I[t+2]);vs.add(I[t]);vs.add(I[t+1]);vs.add(I[t+2]);}
  for(const k of ['position','normal','aSoft'])g.setAttribute(k,geo.attributes[k]);WET.a=new Float32Array(nv);const wa=new THREE.BufferAttribute(WET.a,1);wa.setUsage(THREE.DynamicDrawUsage);g.setAttribute('aWet',wa);WET.fl=new Float32Array(nv);const ma=new THREE.BufferAttribute(WET.fl,1);ma.setUsage(THREE.DynamicDrawUsage);g.setAttribute('aMo',ma);g.setIndex(l);WET.idx=Int32Array.from(vs);
  const m=new THREE.ShaderMaterial({uniforms:Object.assign({uPrC:PU.uPrC,uPrD:PU.uPrD,uPrK:PU.uPrK},WET.U),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-7,
    vertexShader:`${PRESS_PARS}attribute float aSoft,aWet,aMo;varying vec3 vW,vN;varying float vWet,vMo;
      void main(){vec3 n=normalize(normal);${pressGL('position','n','aSoft')}vec4 w=modelMatrix*vec4(position+prOff+n*.00002,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*n);vWet=aWet;vMo=aMo;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`precision highp float;uniform vec3 uL;uniform float uK,uSw,uSwK;varying vec3 vW,vN;varying float vWet,vMo;
      float hs(vec3 q){return fract(sin(dot(q,vec3(12.9898,78.233,37.719)))*43758.5453);}
      void main(){if(vWet<.004&&vMo<.004)discard;vec3 N=normalize(vN),V=normalize(cameraPosition-vW),L=normalize(uL),H=normalize(L+V);float nh=max(dot(N,H),0.),nv=max(dot(N,V),0.);
        float sp=pow(nh,140.)*.75+pow(nh,24.)*.05,fr=pow(1.-nv,3.)*.025;
        vec3 q=floor(vW*2000.),fq=fract(vW*2000.)-.5;float dr=step(.976,hs(q))*smoothstep(.36,.12,length(fq))*pow(nh,8.)*smoothstep(.45,.9,vWet)*1.1;   /* 小さな水の粒のきらめき（ぬれたばかりの所だけ） */
        float bw=uSwK*exp(-pow((vW.x+vW.y*.35-uSw)/.004,2.)),bd=bw*smoothstep(.05,.5,vWet)*exp(-pow(vW.x/.017,2.))*pow(nh,3.);   /* 鼻ぜんぶを引きしめたとき、すっと流れる光 */
        float mo=vMo*(pow(nh,24.)*.09+pow(nh,5.)*.035+fr*1.2);   /* 化粧水・シートマスクのうるおい：ゆっくり残る、やわらかいつや（2026-12-05） */
        gl_FragColor=vec4(vec3(.80,.91,1.)*((sp+fr+dr)*vWet*uK+bd*.4)+vec3(.97,.98,1.)*mo,1.);}`});
  WET.mesh=new THREE.Mesh(g,m);WET.mesh.frustumCulled=false;WET.mesh.renderOrder=1.7;WET.mesh.visible=false;scene.add(WET.mesh);}
function wetPat(c,R,mo=0){const B=P.base,a=WET.a,fl=WET.fl;let ch=false,cm=false;for(const v of WET.idx){const d=Math.hypot(B[v*3]-c.x,B[v*3+1]-c.y,B[v*3+2]-c.z);if(d>R*1.2)continue;const f=1-ss(R*.55,R*1.2,d);if(f>a[v]){a[v]=f;ch=true;}if(mo*f>fl[v]+.005){fl[v]=mo*f;cm=true;}}if(ch)WET.mesh.geometry.attributes.aWet.needsUpdate=true;if(cm)WET.mesh.geometry.attributes.aMo.needsUpdate=true;}
function wetStep(dt){if(!WET.on)return false;const a=WET.a,F=.14,k=Math.exp(-dt/2.4);let ch=false;for(const v of WET.idx){const w=a[v];if(w>F+.002){a[v]=F+(w-F)*k;ch=true;}}if(ch)WET.mesh.geometry.attributes.aWet.needsUpdate=true;return ch;}
/* うるおい（化粧水・シートマスク）を足す：その頂点の、ゆっくり残るつやの下限を m まで上げる */
function moistAt(list,m){const fl=WET.fl;let cm=false;for(const v of list)if(m>fl[v]+.004){fl[v]=m;cm=true;}if(cm)WET.mesh.geometry.attributes.aMo.needsUpdate=true;}
function wetReset(){if(!WET.a)return;WET.a.fill(0);WET.fl.fill(0);WET.mesh.geometry.attributes.aWet.needsUpdate=true;WET.mesh.geometry.attributes.aMo.needsUpdate=true;WET.on=false;WET.mesh.visible=false;WET.U.uSwK.value=0;}
/* コットンの下の肌の高さ（ティッシュと同じ tisPrep・tisH）。押してへこむ形は、肌の式（pressGL）と同じまるい形 */
const CARE_DR=.0046;
function careFrame(c,n,rot){_ca.set(0,1,0);vR.setFromMatrixColumn(cam.matrixWorld,0);CT.t.copy(vR).addScaledVector(n,-vR.dot(n));if(CT.t.lengthSq()<1e-6)CT.t.set(1,0,0).addScaledVector(n,-n.x);CT.t.normalize();CT.t.applyAxisAngle(n,rot).normalize();CT.b.crossVectors(n,CT.t);}
function careDrape(){TB.hi=.012;TB.lo=-.02;tisPrep(CT.c,CT.t,CT.b,CT.n,.016);const R2=CARE_DR*CARE_DR;cotton.drape(tisH,(x,y)=>.9*Math.exp(-(x*x+y*y)/R2));}
function careAim(x,y,type){return hitAt(x,y-(type==='mouse'?0:ofs(OBK('C'))));}
function careStart(){toolsOff();G.sec=S.t-G.t0;orbSet(0);setPh('care');fit();setView('care');
  const f=noseC();CT.on=true;CT.st=null;CT.hit=null;CT.hov=null;CT.ph='idle';CT.pk=0;CT.lift=1;CT.sq=0;CT.vis=0;CT.vt=1;CT.pats=0;CT.t0=S.t;CT.fin=-1;CT.tdone=0;CT.wd=0;CT.wsnd=0;CT.demo=.6;CT.idle=0;CT.got=0;CT.user=0;CT.w=0;cotton.setWet(0);LO.t=-1;
  CT.c.copy(f.c);CT.n.copy(f.n);CT.a.copy(f.c);CT.an.copy(f.n);CT.rot=0;place();careFrame(CT.c,CT.n,0);careDrape();cotton.shape(1,0,0);
  WET.on=true;WET.mesh.visible=true;if(plugs.cooled()>=CARE_DONE){plugs.coolAll();CT.fin=-2;}careUI();track('care_start',{again:G.careN?1:0});G.careN=(G.careN||0)+1;
  lotionPour(true);}   /* 2026-12-05：はじめに、ボトルがコットンに化粧水を注ぐ（そのあと、鼻のまんなかを1回たたいて見せる） */
/* たたきはじめる：ねらう所は、はじめた時の場所（指を動かしていれば、次の1回はそこへ） */
function patBegin(h){CT.ph='pat';CT.pk=0;CT.applied=false;CT.a0.copy(CT.a);CT.an0.copy(CT.an);CT.c.copy(h.p);CT.n.copy(h.n);CT.rot=(Math.random()-.5)*.35;place();careFrame(CT.c,CT.n,CT.rot);careDrape();}
/* ふれた瞬間：引きしめる・つやをのせる・ねている角栓をコットンにとる・音 */
function patHit(){careApply(CARE_R);CT.pats++;CT.w=Math.max(0,CT.w-.03);cotton.setWet(CT.w);ctUI();
  sndPat();   /* 2026-12-04 作者の感想：キュッキュと響く音はいらない。ポンポンの音だけ（sndCool は呼ばない） */if(navigator.vibrate)try{navigator.vibrate(5);}catch(e){}}
/* ふれた所を引きしめる（たたく・拭く共通）：引きしめ・つや・ねている角栓をコットンにとる・進み具合 */
function careApply(R){const c=CT.c;plugs.cool(c,R,lerp(.55,1,CT.w));wetPat(c,R,.24*CT.w);   /* 化粧水がしみているほど、よく引きしまり、うるおいが残る（かわいても止まらない） */
  const A=cotton.A*.85,B=cotton.B*.85,got=plugs.take((q,p)=>{if(!q.free||q.held)return false;_ca.set(p.x-c.x,p.y-c.y,p.z-c.z);const X=_ca.dot(CT.t),Y=_ca.dot(CT.b),Z=_ca.dot(CT.n);return Math.abs(Z)<.004&&(X/A)**2+(Y/B)**2<1;});CT.got+=got.length;
  careUI();if(plugs.cooled()>=CARE_DONE&&CT.fin===-1)careFinale();}
function careFinale(){CT.fin=0;CT.z0=V.zoom;CT.st=null;CT.tdone=S.t-CT.t0;plugs.coolAll();sndYatta();if(navigator.vibrate)try{navigator.vibrate([8,50,14]);}catch(e){}
  /* たたいた所を、もう一度みずみずしく */
  for(const v of WET.idx)if(WET.a[v]>.1)WET.a[v]=Math.max(WET.a[v],.5);WET.mesh.geometry.attributes.aWet.needsUpdate=true;
  careUI();track('care_done',{sec:Math.round(CT.tdone*10)/10,pats:CT.pats});}
function careUI(){const f=$('#cpct'),done=CT.fin!==-1;if(f&&plugs){const t=(done?100:Math.min(99,Math.floor(plugs.cooled()*100)))+'%';if(f.textContent!==t)f.textContent=t;}
  document.body.classList.toggle('cdone',done);const b=$('#careEnd');if(b){const t=done?'結果を見る':'おわる';if(b.dataset.t!==t){b.dataset.t=t;b.textContent=t;}}}
function careStep(dt){if(!CT.on||!cotton)return false;mkStep(dt);
  /* 「やったー」：光がすっと流れ、画面が少し寄って、引く。コットンは手前へはなれていく */
  if(CT.fin>=0){CT.fin+=dt;const f=CT.fin;WET.U.uSwK.value=ss(0,.12,f)*(1-ss(.85,1.2,f));WET.U.uSw.value=lerp(-.034,.03,ss(.05,1,f));
    V.zoom=CT.z0*(1+.1*ss(0,.45,f)-.16*ss(.5,1.6,f));CT.vt=0;CT.lift=Math.min(1,CT.lift+dt*6);CT.a.addScaledVector(_cb,dt*.05);
    renderer.toneMappingExposure=1.06*(1+.06*Math.sin(Math.PI*ss(0,1,f)));   /* ぱっと明るくなって、もどる */
    if(f>=2.1){CT.fin=-2;V.zoom=CT.z0;WET.U.uSwK.value=0;renderer.toneMappingExposure=1.06;CT.vt=1;CT.idle=0;careUI();}   /* 勝手に結果へは進まない。そのまま、好きなだけたたける */
    return true;}
  /* シートマスクのあいだは、コットンはしまう */
  if(MK.ph!=='idle'){CT.vt=0;CT.ph='idle';CT.vis+=(0-CT.vis)*(1-Math.exp(-dt*12));cotton.setVis(CT.vis);if(PU.uPrC.value.w>0)tentOff();return true;}
  const st=CT.st,h=st?st.hit:CT.hov;
  if(LO.t>=0)loStep(dt);
  if(CT.demo>0&&!st&&LO.t<0){CT.demo-=dt;if(CT.demo<=0&&CT.ph==='idle'){const f=noseC();patBegin({p:f.c,n:f.n});}}   /* はじめに1回だけ、鼻のまんなかを自分でたたいて見せる（何をするのかが分かるように） */
  if(CT.ph==='wipe'&&wipeStep(dt,st))return true;
  if(CT.ph==='idle'){CT.lift=Math.min(1,CT.lift+dt*8);CT.sq=0;
    if(h&&LO.t<0){const k=1-Math.exp(-dt*18);CT.a.lerp(h.p,k);CT.an.lerp(h.n,k).normalize();}
    if(st&&st.hit&&CT.fin<0&&LO.t<0)patBegin(st.hit);   /* 指を置いているあいだは、トントンと続ける */}
  if(CT.ph==='pat'){CT.pk+=dt;const k=CT.pk,[t0,t1,t2]=CARE_T;
    if(k<t0){const e=ss(0,t0,k);CT.lift=1-e;CT.a.lerpVectors(CT.a0,CT.c,ss(0,.8,e));CT.an.lerpVectors(CT.an0,CT.n,ss(0,.8,e)).normalize();CT.sq=0;}
    else{CT.a.copy(CT.c);CT.an.copy(CT.n);if(!CT.applied){CT.applied=true;patHit();}
      if(k<t1){CT.lift=0;CT.sq=Math.sin(Math.PI*(k-t0)/(t1-t0));}else{CT.lift=ss(t1,t2,k);CT.sq=0;}}
    if(k>=t2){CT.ph='idle';CT.lift=1;}}
  /* 見える・消える：たたいている・指を置いている・マウスが乗っているあいだは出す。はなして 0.5秒で消える */
  if(CT.fin<0){if(st||CT.hov||CT.ph==='pat'||CT.demo>0||LO.t>=0)CT.idle=0;else CT.idle+=dt;CT.vt=CT.idle<.5?1:0;}
  CT.vis+=(CT.vt-CT.vis)*(1-Math.exp(-dt*(CT.vt>CT.vis?16:CT.fin>=0?16:7)));
  /* 肌のへこみ：ふれているあいだだけ（まるい形。押しはなすと、肌の式のばねでもどる） */
  const dn=CT.ph==='pat'&&CT.lift<.02?.00012+.00012*CT.sq:CT.ph==='wipe'&&CT.lift<.05?.00016:0;
  if(dn>0){PU.uPrK.value=0;PU.uPrC.value.set(CT.c.x,CT.c.y,CT.c.z,CARE_DR);PU.uPrD.value.set(0,0,0,dn);}else if(PU.uPrC.value.w>0)tentOff();
  /* 置く：ふれる所の上。浮くときは、肌から上がりながら、画面の右上（手のほう）へ少しよける（たたいた所が見えるように） */
  cotton.setVis(CT.vis);if(CT.vis>.02){place();careFrame(CT.a,CT.an,CT.rot);vR.setFromMatrixColumn(cam.matrixWorld,0);vUp.setFromMatrixColumn(cam.matrixWorld,1);_cb.copy(vR).multiplyScalar(.55).addScaledVector(vUp,.83);_cb.addScaledVector(CT.an,-_cb.dot(CT.an)).normalize();
    const l=CT.lift,g=cotton.g;g.position.copy(CT.a).addScaledVector(CT.an,l*CARE_LIFT).addScaledVector(_cb,l*l*CARE_SIDE);_cm.makeBasis(CT.t,CT.b,CT.an);g.quaternion.setFromRotationMatrix(_cm);
    /* 浮いたぶん、手のほうへ少しかたむける */_cq.setFromAxisAngle(_ca.crossVectors(CT.an,_cb).normalize().applyQuaternion(g.quaternion.clone().invert()),-l*.32);g.quaternion.multiply(_cq);
    cotton.shape(l,CT.sq,dn>0?dn:0);}
  if(LO.t>=0)loBottle();
  return true;}
function careDown(id,x,y,type){if(CT.fin>=0)return;if(MK.ph!=='idle'){mkDown(id,x,y,type);return;}if(LO.t>=0)loSkip();CT.user=1;CT.demo=0;CT.st={id,x,y,type,x0:x,y0:y,hit:careAim(x,y,type)};if(CT.ph==='idle'&&CT.st.hit)patBegin(CT.st.hit);}   /* すぐたたきはじめる（はやいタップでも、1回はたたく） */
function careMove(id,x,y){const st=CT.st;if(!st||st.id!==id)return;if(Math.hypot(x-st.x,y-st.y)>.35){st.x=x;st.y=y;st.hit=careAim(x,y,st.type);}
  if(CT.ph!=='wipe'&&st.hit&&CT.fin<0&&Math.hypot(x-st.x0,y-st.y0)>WIPE_PX)wipeBegin(st.hit);}
/* 拭く（2026-12-04 朝、作者の希望：叩くだけでなく、拭く感じも）。指を置いて WIPE_PX より動かすと、コットンが肌にそってすべる。
   なぞった所を WIPE_GAP ごとに引きしめる（半径は叩くより少し小さい WIPE_R）。音は布ずれ（ティッシュと同じ sndWipe） */
const WIPE_PX=12,WIPE_GAP=.0026,WIPE_R=.0058;
function wipeBegin(h){CT.ph='wipe';CT.applied=true;CT.c.copy(h.p);CT.n.copy(h.n);CT.wl=h.p.clone();CT.wdp=h.p.clone();CT.rot=CT.rot||0;careFrame(CT.c,CT.n,CT.rot);careDrape();}
function wipeStep(dt,st){
  if(!st||CT.fin>=0){CT.ph='idle';sndWipe(0);CT.wsnd=0;return false;}
  const h=st.hit;let sp=0;
  if(h){const k=1-Math.exp(-dt*28),ox=CT.c.x,oy=CT.c.y,oz=CT.c.z;CT.c.lerp(h.p,k);CT.n.lerp(h.n,k).normalize();sp=Math.hypot(CT.c.x-ox,CT.c.y-oy,CT.c.z-oz)/Math.max(dt,1e-3);
    if(CT.c.distanceTo(CT.wdp)>.0004){CT.wdp.copy(CT.c);careFrame(CT.c,CT.n,CT.rot);careDrape();}
    const d=CT.c.distanceTo(CT.wl);if(d>=WIPE_GAP){CT.wd+=d;CT.wl.copy(CT.c);careApply(WIPE_R);CT.w=Math.max(0,CT.w-.008);cotton.setWet(CT.w);ctUI();}}
  CT.a.copy(CT.c);CT.an.copy(CT.n);CT.lift=Math.max(0,CT.lift-dt*10);CT.sq=.35;
  CT.wsnd+=(sp-CT.wsnd)*(1-Math.exp(-dt*12));sndWipe(Math.min(8,CT.wsnd*1000/9));
  return false;}
function careUp(id){if(CT.st&&CT.st.id===id)CT.st=null;mkUp(id);}
/* ===== 化粧水とシートマスク（2026-12-05、枝 hanakakusen-skincare。ご意見箱 B2-1「化粧水・乳液・保湿パックでケアしたい」「ゆっくり仕上げたい」から。作者と決めたこと：A＋C＋D） =====
   A 化粧水：仕上げに入ると、ボトルがコットンに化粧水を注ぐ（コットンが灰青にしみて、つやが出る）。たたく・拭くほどコットンはかわく（引きしめは少し弱くなるが、止まらない）。
     右上の「化粧水」で、いつでも注ぎなおせる。かわいてきたら、ボタンがゆっくり光る（文字は出さない）。たたいた所には、ゆっくり残るうるおいのつや（WET.fl）がのる
   C シートマスク：右上の「シートマスク」で、鼻からほおの内がわに、ぬれたシートを貼る。空気がいくつか入るので、指でなぞって押し出す。あとは待つだけ（時間の決まり・文字はない）。
     シートの下の毛穴は、ゆっくり引きしまる（空気の下はおそい）。シートはだんだんしみこんで、すきとおる。好きなときに、はし（画面の右）をつまんではがすか、もう一度ボタン（「はがす」）。
     はがすと、シートの下の肌に、しっとりしたつやが残る
   D 結果画像に「仕上げ　化粧水・シートマスク」（使ったものだけ）。「あと」の写真にも、うるおいのつやが写る
   本物では毛穴は閉じない。「引きしまって見える」まで（更新情報・告知で言い切らない） */
const LO={t:-1,T:1.7,n:0,w0:0,snd:0,air:new THREE.Vector3(),an:new THREE.Vector3(),tip:new THREE.Vector3(),tg:new THREE.Vector3(),q:new THREE.Quaternion()};
const MK={ph:'idle',k:0,t:0,c:new THREE.Vector3(),under:[],free:[],wv:[],cl:[],st:null,f:0,al:0,tab:0,tabLast:-1,n:0,done:0,auto:0,a0:new THREE.Vector3(),ad:new THREE.Vector3(),air0:0,colT:0,uiT:0,cleared:0,dirty:0,up:0};
const MK_Y=.0055,MK_RATE=1/15;   /* シートの置き場所（鼻の毛穴のまんなかから上下に m）・シートの下の毛穴が引きしまる速さ（1秒あたり。空気の下は 0.15 倍） */
const _ma=new THREE.Vector3(),_mb=new THREE.Vector3(),_mq=new THREE.Quaternion(),_mz=new THREE.Vector3(0,0,1),_mx=new THREE.Vector3(1,0,0),_my=new THREE.Vector3(0,1,0);
/* --- A 化粧水 --- */
/* 注ぐ場所：鼻の手前の宙。コットンの上の面を、上とカメラのほうへ向ける */
function loAir(){place();const f=noseC();vR.setFromMatrixColumn(cam.matrixWorld,0);vUp.setFromMatrixColumn(cam.matrixWorld,1);cam.getWorldDirection(_tv);
  LO.an.copy(vUp).multiplyScalar(.72).addScaledVector(_tv,-.69).normalize();LO.air.copy(f.c).addScaledVector(f.n,.011).addScaledVector(vUp,-.006).addScaledVector(vR,-.009);}
function lotionPour(first){if(!CT.on||MK.ph!=='idle'||CT.fin>=0||!lotion)return;LO.t=0;LO.n+=first?0:1;LO.w0=CT.w;LO.snd=0;CT.st=null;CT.demo=first?.6:0;if(CT.ph==='wipe')sndWipe(0);CT.ph='idle';tentOff();
  loAir();CT.a.copy(LO.air);CT.an.copy(LO.an);if(!first)track('lotion_pour',{n:LO.n,w:Math.round(CT.w*100)});ctUI();S.dirty=true;}
function loSkip(){LO.t=-1;lotion.show(0);CT.w=1;cotton.setWet(1);ctUI();}
function loStep(dt){LO.t+=dt;const t=LO.t;CT.a.copy(LO.air);CT.an.copy(LO.an);CT.lift=1;CT.sq=0;CT.vt=1;CT.idle=0;CT.rot=0;
  CT.w=lerp(LO.w0,1,ss(.5,1.15,t));cotton.setWet(CT.w);if(t>=.44&&!LO.snd){LO.snd=1;sndPour();}
  if(t>=LO.T){LO.t=-1;lotion.show(0);ctUI();if(CT.demo>0)CT.demo=.3;}}
/* ボトル：画面の右上から来て、かたむけて注ぎ、もどって去る */
function loBottle(){const t=LO.t;if(t<0)return;vR.setFromMatrixColumn(cam.matrixWorld,0);vUp.setFromMatrixColumn(cam.matrixWorld,1);cam.getWorldDirection(_tv);
  _ma.set(0,0,1).applyQuaternion(cotton.g.quaternion);LO.tg.copy(cotton.g.position).addScaledVector(_ma,.0024);
  const e=ss(0,.42,t)*(1-ss(1.25,1.7,t));
  LO.tip.copy(LO.tg).addScaledVector(vUp,.012+(1-e)*.028).addScaledVector(vR,.0012+(1-e)*.034);
  _mb.copy(_tv).negate();_cm.makeBasis(vR,vUp,_mb);LO.q.setFromRotationMatrix(_cm);_mq.setFromAxisAngle(_mz,2.3*ss(.06,.44,t)*(1-ss(1.12,1.48,t)));
  lotion.g.quaternion.copy(LO.q).multiply(_mq);lotion.g.position.copy(LO.tip);lotion.show(e>.005);
  lotion.flow(ss(.42,.52,t)*(1-ss(1.06,1.18,t)),LO.tip,LO.tg);}
/* --- C シートマスク --- */
function mkApply(){if(!CT.on||MK.ph!=='idle'||CT.fin>=0||!mask)return;
  if(LO.t>=0)loSkip();CT.st=null;if(CT.ph==='wipe')sndWipe(0);CT.ph='idle';tentOff();
  const f=noseC();MK.c.set(f.c.x,f.c.y+MK_Y,f.c.z);
  TB.hi=.03;TB.lo=-.045;tisPrep(MK.c,_mx,_my,_mz,.058);mask.drape(tisH);TB.hi=.012;TB.lo=-.02;
  mask.g.position.copy(MK.c);mask.g.quaternion.identity();mask.g.scale.setScalar(1);mask.setOpacity(1);
  mask.seedBubbles(4+Math.floor(prnd()*2),prnd);mask.setSoak(0);mask.shape(1);mask.g.visible=true;
  /* シートの下の毛穴：角栓はかくす（シートを突きぬけて見えないように）。はがれ目が通ったら出す */
  MK.under.length=0;for(const p of plugs.pores){const X=p.x-MK.c.x,Y=p.y-MK.c.y;if(!mask.inside(X,Y,.0004))continue;const u={p,X,Y,done:false,hid:null},q=p.plug;if(q&&!q.held&&!q.tug&&q.vis){q.vis=0;u.hid=q;}MK.under.push(u);}
  MK.free.length=0;for(const q of plugs.PL){if(!q.free||q.held||!q.p||!q.vis)continue;const X=q.p.x-MK.c.x,Y=q.p.y-MK.c.y;if(!mask.inside(X,Y,.0003))continue;q.vis=0;MK.free.push({q,X,done:false});}
  MK.wv.length=0;const B=P.base;for(const v of WET.idx)if(mask.inside(B[v*3]-MK.c.x,B[v*3+1]-MK.c.y,.0008))MK.wv.push(v);
  plugs.upload();MK.ph='in';MK.k=0;MK.t=0;MK.f=mask.W/2;MK.al=0;MK.tab=0;MK.tabLast=-1;MK.auto=0;MK.air0=mask.air();MK.cleared=0;MK.n++;MK.st=null;
  paBody();sndPackOn();ctUI();track('mask_on',{n:MK.n,pct:Math.round(plugs.cooled()*100)});S.dirty=true;}
function mkPeelStart(auto){if(MK.ph==='on'){MK.ph='peel';MK.f=mask.W/2-.003*ss(0,1,MK.tab);MK.al=Math.max(1,.9*ss(0,1,MK.tab));}if(auto){MK.auto=1;MK.st=null;}ctUI();}
function mkStep(dt){if(MK.ph==='idle'||!mask)return false;
  if(MK.ph==='in'){MK.k=Math.min(1,MK.k+dt/.55);mask.shape(1-ss(0,1,MK.k));if(MK.k>=1){MK.ph='on';MK.t=0;sndPackOn(1);}return true;}
  if(MK.ph==='on'||MK.ph==='peel'){MK.t+=dt;const sk=ss(0,16,MK.t);
    /* しみこむ：シートがすきとおっていく */MK.colT+=dt;if(MK.colT>.2){MK.colT=0;mask.setSoak(sk);if(!MK.dirty)mask.recolor();}
    /* シートの下の毛穴が、ゆっくり引きしまる（空気の下はおそい）。うるおいも、ゆっくりのる */
    const L=MK.cl;L.length=0;for(const u of MK.under){if(u.done)continue;L.push([u.p,MK_RATE*(1-.85*mask.airAt(u.X,u.Y))]);}plugs.soakCool(L,dt);moistAt(MK.wv,.1+.3*sk);
    MK.uiT+=dt;if(MK.uiT>.25){MK.uiT=0;careUI();if(plugs.cooled()>=CARE_DONE&&CT.fin===-1)careFinale();}
    if(!MK.cleared&&MK.air0>0&&mask.air()<.04){MK.cleared=1;track('mask_air',{sec:Math.round(MK.t)});}
    if(MK.ph==='on'){if(MK.t>1.2)MK.tab=Math.min(1,MK.tab+dt/.5);const tb=ss(0,1,MK.tab);if(MK.dirty||tb!==MK.tabLast){MK.dirty=0;MK.tabLast=tb;mask.shape(0,mask.W/2-.003*tb,-1,.9*tb,.0018);}}   /* はし（画面の右）が少しめくれる：はがす所の合図 */
    else{if(MK.auto)MK.f-=dt*mask.W/1.1;MK.al=Math.min(2.4,MK.al+dt*3);   /* はがれた所は、ページをめくるように折り返す（正面から見て、はがれた所の肌が見える） */
      for(const u of MK.under)if(!u.done&&u.X>MK.f+.0008){u.done=true;if(u.hid){u.hid.vis=1;u.hid=null;MK.up=1;}}
      for(const q of MK.free)if(!q.done&&q.X>MK.f){q.done=true;q.q.vis=1;MK.up=1;}
      if(MK.up){MK.up=0;plugs.upload();}
      MK.dirty=0;mask.shape(0,MK.f,-1,MK.al,.005);if(MK.f<=-mask.W/2-.002)mkAway();}
    return true;}
  if(MK.ph==='away'){MK.k=Math.min(1,MK.k+dt/.6);const e=ss(0,1,MK.k);mask.g.position.copy(MK.a0).addScaledVector(MK.ad,e);mask.setOpacity(1-ss(.3,1,MK.k));if(MK.k>=1)mkEnd();return true;}
  return false;}
/* はがし終えた：シートは手前へはなれて消える。シートの下の肌は、しっとりしたつや */
function mkAway(){for(const u of MK.under){u.done=true;if(u.hid){u.hid.vis=1;u.hid=null;}}for(const q of MK.free)q.q.vis=1;MK.free.length=0;plugs.upload();
  moistAt(MK.wv,.46);for(const v of MK.wv)WET.a[v]=Math.max(WET.a[v],.6);WET.mesh.geometry.attributes.aWet.needsUpdate=true;
  place();cam.getWorldDirection(_tv);vUp.setFromMatrixColumn(cam.matrixWorld,1);MK.a0.copy(mask.g.position);MK.ad.copy(_tv).multiplyScalar(-.03).addScaledVector(vUp,.012);
  MK.ph='away';MK.k=0;MK.st=null;MK.done++;sndPeel(0);sndPackOn(1);
  track('mask_peel',{sec:Math.round(MK.t),air:Math.round(mask.air()*100),auto:MK.auto?1:0,pct:Math.round(plugs.cooled()*100),n:MK.n});ctUI();}
function mkEnd(){mask.g.visible=false;MK.ph='idle';MK.st=null;paBody();ctUI();careUI();if(CT.on&&plugs.cooled()>=CARE_DONE&&CT.fin===-1)careFinale();S.dirty=true;}
/* すぐにしまう（角栓をとる画面にもどる・結果へ行く） */
function mkClear(){if(MK.ph==='idle'||!mask)return;for(const u of MK.under){if(u.hid){u.hid.vis=1;u.hid=null;}}for(const q of MK.free)q.q.vis=1;MK.free.length=0;plugs.upload();
  if(MK.t>3)moistAt(MK.wv,.4);mask.g.visible=false;MK.ph='idle';MK.st=null;sndPeel(0);sndWipe(0);paBody();ctUI();S.dirty=true;}
/* シートの両はし（画面の上の点）：はがすはしは右 */
function mkEndPx(){place();mask.g.updateMatrixWorld();const w=canvas.clientWidth,h=canvas.clientHeight,v=new THREE.Vector3();return [-1,1].map(s=>{mask.sample(s*mask.W/2*.9,-mask.H*.22,v);v.applyMatrix4(mask.g.matrixWorld).project(cam);return [(v.x+1)/2*w,(1-v.y)/2*h];});}
function mkDown(id,x,y){if(MK.ph!=='on'&&MK.ph!=='peel')return;const e=mkEndPx(),R=e[1];
  if(MK.ph==='peel'||(MK.t>1.2&&Math.hypot(x-R[0],y-R[1])<64)){mkPeelStart(false);MK.auto=0;MK.st={id,mode:'peel',x,y,L:e[0],R};return;}
  const h=hitAt(x,y);MK.st={id,mode:'sm',x,y,h};if(h){const X=h.p.x-MK.c.x,Y=h.p.y-MK.c.y;for(const b of mask.bubbles){if(b.h>0&&Math.hypot(X-b.X,Y-b.Y)<b.r){b.h*=.75;MK.dirty=1;}}}}
function mkMove(id,x,y){const st=MK.st;if(!st||st.id!==id)return;
  if(st.mode==='peel'){const dx=x-st.x,dy=y-st.y;st.x=x;st.y=y;const ux=st.L[0]-st.R[0],uy=st.L[1]-st.R[1],l=Math.hypot(ux,uy)||1,pr=(dx*ux+dy*uy)/l;if(pr>0){MK.f-=pr*(mask.W*.9/l);sndPeel(Math.min(9,pr*.7));}return;}
  if(Math.hypot(x-st.x,y-st.y)<.35)return;const h=hitAt(x,y);st.x=x;st.y=y;if(!h){st.h=null;sndWipe(0);return;}
  if(st.h){const X=h.p.x-MK.c.x,Y=h.p.y-MK.c.y,dX=h.p.x-st.h.p.x,dY=h.p.y-st.h.p.y,dl=Math.hypot(dX,dY);if(dl>1e-5){mkSmooth(X,Y,dX,dY,dl);sndWipe(Math.min(7,dl*1000*1.4));}}st.h=h;}
/* なぞる：指の近くの空気を、なぞった向きへ押しながら、小さくする。ふちから出るか、小さくなると消える（「ぷちゅ」） */
function mkSmooth(X,Y,dX,dY,dl){for(const b of mask.bubbles){if(b.h<=0)continue;const R=b.r*2.4+.002,d=Math.hypot(X-b.X,Y-b.Y);if(d>R)continue;const f=1-ss(b.r*.5,R,d);
    b.X+=dX*.6*f;b.Y+=dY*.6*f;b.h*=Math.exp(-dl*f*240);MK.dirty=1;
    if(!mask.inside(b.X,b.Y,.001)||b.h<.00012){b.h=0;sndPop(.85);if(navigator.vibrate)try{navigator.vibrate(4);}catch(e){}}}}
function mkUp(id){if(MK.st&&MK.st.id===id){MK.st=null;sndWipe(0);sndPeel(0);}}
/* 右上の「化粧水」「シートマスク」 */
function ctUI(){const b=$('#mskBtn'),l=$('#lotBtn');if(!b||!l)return;const on=MK.ph!=='idle',t=on?'はがす':'シートマスク',s=b.querySelector('span');b.classList.toggle('on',on);if(s&&s.dataset.t!==t){s.dataset.t=t;s.textContent=t;}
  l.disabled=on;l.classList.toggle('low',!on&&LO.t<0&&CT.on&&CT.w<.3);}
$('#lotBtn').addEventListener('click',()=>{if(G.ph!=='care'||CT.fin>=0||MK.ph!=='idle'||LO.t>=0)return;lotionPour(false);});
$('#mskBtn').addEventListener('click',()=>{if(G.ph!=='care'||CT.fin>=0)return;if(MK.ph==='idle')mkApply();else if(MK.ph==='on'||MK.ph==='peel')mkPeelStart(true);});
/* 注ぐ音：細い水の「とぽぽ」（雑音を帯にしぼって、こまかくゆらす） */
function sndPour(){if(!AU.ctx||!S.sound)return;const C=AU.ctx,t=C.currentTime,s=C.createBufferSource(),f=C.createBiquadFilter(),h=C.createGain(),m=C.createGain(),lf=C.createOscillator(),lg=C.createGain();s.buffer=noiseBuf();s.loop=true;f.type='bandpass';f.frequency.value=1300;f.Q.value=1.1;
  m.gain.value=1;lf.frequency.value=13;lg.gain.value=.4;lf.connect(lg).connect(m.gain);h.gain.setValueAtTime(.0001,t);h.gain.exponentialRampToValueAtTime(.035,t+.08);h.gain.setValueAtTime(.035,t+.55);h.gain.exponentialRampToValueAtTime(.0001,t+.78);
  s.connect(f).connect(h).connect(m).connect(AU.out);s.start(t,Math.random()*.3);s.stop(t+.8);lf.start(t);lf.stop(t+.8);}
/* 音：たたく＝ぬれた綿の、こもった「トン」。ひんやり＝ほんの小さな、澄んだしずくの音と、うすい冷たい息。やったー＝澄んだ和音（高い音は小さく・短く） */
function noiseBuf(){if(AU.nb)return AU.nb;const C=AU.ctx,n=Math.floor(C.sampleRate*.5),b=C.createBuffer(1,n,C.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;return AU.nb=b;}
function sndPat(){if(!AU.ctx||!S.sound)return;const C=AU.ctx,t=C.currentTime,o=C.createOscillator(),g=C.createGain();o.type='sine';o.frequency.setValueAtTime(150+Math.random()*25,t);o.frequency.exponentialRampToValueAtTime(70,t+.06);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.16,t+.005);g.gain.exponentialRampToValueAtTime(.0001,t+.09);o.connect(g).connect(AU.out);o.start(t);o.stop(t+.1);
  const s=C.createBufferSource(),f=C.createBiquadFilter(),h=C.createGain();s.buffer=noiseBuf();f.type='lowpass';f.frequency.value=900;h.gain.setValueAtTime(.0001,t);h.gain.exponentialRampToValueAtTime(.07,t+.004);h.gain.exponentialRampToValueAtTime(.0001,t+.05);s.connect(f).connect(h).connect(AU.out);s.start(t,Math.random()*.4);s.stop(t+.06);}
function sndCool(){if(!AU.ctx||!S.sound)return;const C=AU.ctx,t=C.currentTime+.03,o=C.createOscillator(),g=C.createGain();o.type='sine';const f0=2300+Math.random()*700;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f0*1.18,t+.12);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.022,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+.22);o.connect(g).connect(AU.out);o.start(t);o.stop(t+.24);
  const s=C.createBufferSource(),f=C.createBiquadFilter(),h=C.createGain();s.buffer=noiseBuf();f.type='bandpass';f.frequency.value=5200;f.Q.value=1.4;h.gain.setValueAtTime(.0001,t);h.gain.exponentialRampToValueAtTime(.012,t+.03);h.gain.exponentialRampToValueAtTime(.0001,t+.2);s.connect(f).connect(h).connect(AU.out);s.start(t,Math.random()*.25);s.stop(t+.22);}
function sndYatta(){if(!AU.ctx||!S.sound)return;const C=AU.ctx,t=C.currentTime;[[523.25,0,.06],[659.25,.07,.05],[783.99,.14,.05],[1046.5,.22,.045],[1318.5,.3,.03]].forEach(([fq,d,a])=>{const o=C.createOscillator(),g=C.createGain();o.type='sine';o.frequency.value=fq;g.gain.setValueAtTime(.0001,t+d);g.gain.exponentialRampToValueAtTime(a,t+d+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d+1.5);o.connect(g).connect(AU.out);o.start(t+d);o.stop(t+d+1.6);});
  const s=C.createBufferSource(),f=C.createBiquadFilter(),h=C.createGain();s.buffer=noiseBuf();s.loop=true;f.type='highpass';f.frequency.value=6500;h.gain.setValueAtTime(.0001,t);h.gain.exponentialRampToValueAtTime(.014,t+.15);h.gain.exponentialRampToValueAtTime(.0001,t+.9);s.connect(f).connect(h).connect(AU.out);s.start(t);s.stop(t+1);}
/* 角栓をとる画面にもどる（2026-12-04 朝、作者の希望）。引きしめた毛穴・つやはそのまま。また「仕上げる」で引きしめへ（新しく角栓をとった毛穴は、まだ引きしまっていない） */
function careBack(){if(G.ph!=='care'||CT.fin>=0)return;track('care_back',{sec:Math.round((S.t-CT.t0)*10)/10,pct:Math.round(plugs.cooled()*100),pats:CT.pats,wipe:Math.round(CT.wd*1000)});
  mkClear();if(LO.t>=0){LO.t=-1;lotion.show(0);}
  CT.on=false;CT.st=null;CT.hov=null;CT.ph='idle';cotton.setVis(0);tentOff();sndStop();document.body.classList.remove('cdone');renderer.toneMappingExposure=1.06;WET.U.uSwK.value=0;
  setPh('play');fit();setView('front');toolUI();S.dirty=true;}
$('#careBack').addEventListener('click',careBack);
$('#careCam').addEventListener('click',()=>{if(G.ph!=='care')return;CT.st=null;CT.demo=0;orbSet(!ORB.on);track('care_cam',{on:ORB.on?1:0});});
$('#careEnd').addEventListener('click',()=>{if(G.ph!=='care'||CT.fin>=0)return;const sec=Math.round((S.t-CT.t0)*10)/10;
  if(CT.fin===-2)track('care_result',{sec,more:Math.round((S.t-CT.t0-CT.tdone)*10)/10,pats:CT.pats,wipe:Math.round(CT.wd*1000)});else track('care_skip',{sec,pct:Math.round(plugs.cooled()*100),pats:CT.pats,wipe:Math.round(CT.wd*1000)});finish();});

/* ===== ヘラ（2026-12-05、技術試作1。枝 hanakakusen-hera。ご意見箱の整理 12-04 夜の B2-2「一気に出す道具」（ヘラ・スパチュラ、今回6人＋前回5人）と「ウォーターピーリング」（2人）から） =====
   平たいステンレスのヘラ（hera.js）を肌にそわせてすべらせると、刃先が通った所の角栓が、まとめて押し出されて、刃の上にすくわれてたまっていく。
   - 刃は、すべらせる向きに刃先が向く（手もと＝柄は、うしろからついてくる。HR.hd。引かれる台車のように、動いた分だけ向きが変わる）。刃先を前にして進んだときだけ、こそげる（lead）
   - 押しつけ方：置いてすぐは中くらい。ゆっくり・止めぎみに動かすと、ぐっと押しつける（HR.gt。指の広さ・圧が分かる端末では、それも）。速くはらうと、浮いて頭だけなでる。
     押しつけるほど、刃が寝て（HR.th）、肌が広く沈み（肌の式 pressGL を、まるい形・広め・浅めで使う。輪の形は切る）、白くなる。肌は進む向きへ少し引きずられる
   - 角栓：刃先の少し前（A0）に入った毛穴の角栓は、刃先が近づくにつれて押し出される（歯みがきのチューブを根元からしごくのと同じ。どこまで出るかは heraGain：押しつけ・かたさ・種類）。
     刃先が通りすぎたとき、根元まで出ていたら刃の上にすくう（plugs.hlift）。途中までなら、出ていた分だけ刃先でこそげとって刃にのせ、のこりは毛穴の中（plugs.hsnap。もう1回通ると、また出る）。
     はじめは「出た分だけ立ったまま残す」にしたが、刃が上を通るとき、立った角栓が刃を突き抜けて見えたのでやめた。
     白くてやわらかい＝弱い力で長く出きる／毛まじり＝毛ごと／かたい・大物＝1回では出きらず残りやすい。肌にねている角栓（プッシャーで出したもの）も、すくえる
   - 振動（ウォーターピーリング、HR.vib）：同じヘラの「振動」。刃がこまかくふるえ、刃先から水のしぶき、通った所がぬれて光る。弱い力でも出やすい（かたいものも）。音はジー
   - たまった分は、右上の「見る」で見せ場へ（ティッシュ・パックと同じ：回す・寄る SV、アルバム、しまう）。しまうと、刃はきれいになる
   得点・残りの数・時間は足していない。カメラは動かさない。遊んでいるあいだの文字もなし（右上の小さな札だけ） */
const OFF_H=40,HR_TRAIL=.007,HR_A0=.0017;
/* 出るための「ゆっくり」（技術試作2、2026-12-05 夕。作者の「わりと速く『さっ』とやってもポロポロ取れる。本物は圧迫して、ゆっくりやって、はじめて取れる」から）。
   肌の上の速さ（m/秒）が lo より遅いと出る・hi より速いとほとんど出ない（HR.E。押しつけ HR.P とは別に持つので、肌の沈み・刃のねかた・音は前のまま）。
   ゆっくり（lo より遅い）なら HR.E＝1 で、出る量は前と同じ。前は「12〜40mm/秒より遅いとゆっくり」で、押しつけの土台 0.5 があったので、40〜50mm/秒（ふつうになぞる速さ、約300px/秒）でも出ていた。
   手ざわりは作者が触って決める：確認用の画面（本番以外）だけ「調整」の「ヘラの取れやすさ」で切りかえ（スマホに kakusen_hera_gate3、#hg=0〜3 でも。0 さらにゆるめ・1 ゆるめ・2 ふつう（標準）・3 きびしい）。本番はいつも HR_G0。
   技術試作3（2026-12-05 夜、作者の「ふつうでも取りにくい。ゆるめよりもう少しゆるいのが、ふつうくらい」）：さらにゆるめ（12〜30mm/秒、番号3）を足して標準に。番号は 0 ゆるめ・1 ふつう・2 きびしい・3 さらにゆるめ（並びの見た目は ゆるい順）
   振動の境目は作者に聞いている（「振動の境目」同じ｜ゆるい｜関係なし。本番は HR_V0） */
const HR_GATES=[[.005,.015],[.004,.0125],[.003,.01],[.0025,.008]],HR_G0=2,HR_VGK=[1,1.6,0],HR_V0=1;
let HR_G=HR_G0,HR_VG=HR_V0;
{const g=LOCAL&&HP.has('hg')?+HP.get('hg'):store.get('kakusen_hera_gate3',HR_G0),v=LOCAL&&HP.has('hvg')?+HP.get('hvg'):store.get('kakusen_hera_vg',HR_V0);if(g>=0&&g<4)HR_G=g|0;if(v>=0&&v<3)HR_VG=v|0;}
function heraGateT(spd){const [lo,hi]=HR_GATES[HR_G];if(!HR.vib)return 1-ss(lo,hi,spd);const k=HR_VGK[HR_VG];return k?1-ss(lo*k,hi*k,spd):1;}   /* 指から刃先までの px（道具の位置のつまみが効く）・柄がついてくる長さ・刃先の前で押し出しがはじまる長さ */
const HR={mode:false,vib:store.get('kakusen_hera_vib',0)?1:0,ph:'idle',k:0,has:false,ok:false,live:false,c:new THREE.Vector3(),n:new THREE.Vector3(0,0,1),tc:new THREE.Vector3(),tn:new THREE.Vector3(0,0,1),lp:new THREE.Vector3(),vs:new THREE.Vector3(),
  hd:new THREE.Vector3(1,0,0),f:new THREE.Vector3(),ey:new THREE.Vector3(),P:0,E:0,gt:0,fb:0,was:false,al:1,s0:new THREE.Vector3(),a:0,v:0,dr:new THREE.Vector3(),th:.55,z:0,show:0,lift:1,lead:0,spd:0,wet:0,wetS:0,wd:0,
  items:[],seen:new Map(),gapH:new Array(13).fill(null),zE:0,shown:0,vibUsed:0,sc:1,sc1:1,p0:new THREE.Vector3(),q0:new THREE.Quaternion(),q1:new THREE.Quaternion(),ps:new THREE.Vector3(),a0:new THREE.Vector3(),ad:new THREE.Vector3(),th0:.5,shot:0,alb:0,vis:-1};
let hstroke=null,hera=null;
const _ha=new THREE.Vector3(),_hb=new THREE.Vector3(),_hc=new THREE.Vector3(),_hn=new THREE.Vector3(),_hx=new THREE.Vector3(),_hy=new THREE.Vector3(),_hq=new THREE.Quaternion(),_hm=new THREE.Matrix4();
function heraAim(x,y,type){return hitAt(x,y-(type==='mouse'?0:ofs(OBK('H'))));}
/* はじめの柄の向き：画面の右下（手もと）へ、肌の面にそって */
function heraHome(n,out){vR.setFromMatrixColumn(cam.matrixWorld,0);vUp.setFromMatrixColumn(cam.matrixWorld,1);out.copy(vR).multiplyScalar(.5).addScaledVector(vUp,-.86);out.addScaledVector(n,-out.dot(n));if(out.lengthSq()<1e-8)out.set(1,0,0).addScaledVector(n,-n.x);return out.normalize();}
/* 刃先の線の上（まんなかから Y）の、刃先と肌のすきま（m）。もとの形の肌（沈む前）で見る：まっすぐな刃先を丸い鼻に当てると、両はしは肌からはなれる。押しつけるほど（沈みの深さ HR.a）、当たる幅が広がる。
   沈んだあとの肌で見ると、沈みはまんなかが深い丸い形なので、刃先が沈みのふちにのって、まんなかが浮いたことになり、何も出なかった（2026-12-05、小鼻の大物で） */
function heraGap(Y){const W=hera.W*.96,f=clamp((Y/W+.5)*12,0,11.999),i=Math.floor(f),a=HR.gapH[i],b=HR.gapH[i+1];if(a===null&&b===null)return 1;const h=a===null?b:b===null?a:a+(b-a)*(f-i);return Math.max(0,HR.zE-h-HR.a*.8);}
/* この1回で、どこまで出るか（外に出た割合 0〜1）。wc＝刃先が肌に当たっている具合 */
function heraGain(q,wc){const vb=HR.vib,going=q.e>q.e0+.04,Pe=HR.P*wc*HR.E*(vb?1.2:1),th=(.16+.5*q.hard)*(q.stub?.9:1)*(going?.75:1)*(vb?.6:1),kk=q.kind==='soft'?3.2:q.big?.8:2.2,jit=.85+.3*((q.seed*97.13)%1);
  const e=Math.min(1,q.e+clamp((Pe-th)*kk*jit,0,1.4));return e>.93?1:e;}
/* 刃の上にのせる */
function heraTake(q,p,Y,piece){const W2=hera.W/2,L=S.look,hs=lerp(.6,1.3,L.size),by=clamp(Y,-W2+.0012,W2-.0012)+(Math.random()-.5)*.0007,lv=hera.level(.0016,by),soft=q.kind==='soft';
  const bx=.0007+Math.random()*.0013+Math.min(lv,.001)*2.4,up=hera.level(bx,by)*.8+q.r*hs*.8;
  hera.deposit(bx+.0003,by,q.r*hs*(soft?1.5:1.1),soft?.0013:.001,.0009);
  HR.items.push({q,bx,by,up,ang:(Math.random()-.5)*(soft?3:2.7),sg:Math.random()<.5?-1:1,t:0,fx:p.x+p.nx*q.L*.5,fy:p.y+p.ny*q.L*.5,fz:p.z+p.nz*q.L*.5});
  if(SNEW)SX.shot(piece?(q.hard>.5?'puchi':'nuchi'):soft?'nupo':(q.big||q.hard>.5)?'puchi':'nuchi',(piece?.3:.55)+.25*Math.random(),.04);else if(piece)sndTick(.6);else sndPop(clamp((q.r-.00013)/.00028,0,1)*.6);S.pop=S.t;}
/* 刃の上の角栓を置く（毎コマ）。sc＝ヘラの大きさ（見せ場で寄った分も） */
function heraItems(dt,sc){if(!HR.items.length)return;const sz=lerp(.8,1.15,S.look.size),vis=hera.g.visible?1:0;
  for(const it of HR.items){const q=it.q;q.vis=vis;if(!vis)continue;hera.top(it.bx,it.by,it.up,_ha,_hn,_hx,_hy);const Lw=q.L*sz*sc;
    _hb.copy(_hx).multiplyScalar(Math.cos(it.ang)).addScaledVector(_hy,Math.sin(it.ang));_hc.crossVectors(_hn,_hb).multiplyScalar(it.sg);_ha.addScaledVector(_hb,-Lw*.15);
    if(it.t<1){it.t=Math.min(1,it.t+dt/.14);const e=ss(0,1,it.t);_ha.set(lerp(it.fx,_ha.x,e),lerp(it.fy,_ha.y,e),lerp(it.fz,_ha.z,e));}
    q.at={x:_ha.x,y:_ha.y,z:_ha.z,nx:_hb.x,ny:_hb.y,nz:_hb.z};q.tx=_hc.x;q.ty=_hc.y;q.tz=_hc.z;q.ph=0;q.e=1;q.Ld=q.L*sc;q.rs=sc;q.kd=Math.min(q.kap,260)/sc;}
  plugs.upload();}
function heraHide(){if(hera.g.visible){hera.g.visible=false;if(HR.items.length){for(const it of HR.items)it.q.vis=0;plugs.upload();}}HR.ok=false;}
/* 肌の上にのせる：刃先の線（13か所）の肌のいちばん高い所に刃先をのせ、刃の下の面が肌に当たるなら、そのぶん刃を起こす */
function heraPose(on){const W=hera.W;PR.c.copy(HR.c);PR.n.copy(HR.n);let z=-1e9,zc=null;
  /* 1回目：沈む前の肌で、刃先の線の高さ（当たっている幅を見るため） */
  {const pc=PU.uPrC.value,w0=pc.w;pc.w=0;surfPrep(HR.hd);pc.w=w0;let m=-1e9;for(let i=0;i<13;i++){const h=surfH(0,(i/12-.5)*W*.96);HR.gapH[i]=h;if(h!==null&&h>m)m=h;}HR.zE=m<-1e8?0:m;}
  /* 2回目：いまの肌（沈んだあと）の上に、刃先をのせる。まんなかの沈みの底にのせ、沈みのふちには 0.3mm まで食いこませる（ふちにのせると、まんなかが浮いて見える） */
  surfPrep(HR.hd);for(let i=0;i<13;i++){const h=surfH(0,(i/12-.5)*W*.96);if(h===null)continue;if(h>z)z=h;if(i===6)zc=h;}if(z<-1e8)z=-HR.a*.4;if(zc!==null)z=Math.max(zc,z-.0003);z-=.00005;
  let th=lerp(.64,.38,HR.P);for(const x of [.003,.006,.01,.015,.021,.028])for(const yk of [-.4,0,.4]){const h=surfH(x,yk*W*(x<.012?1:.7));if(h===null)continue;const s=(h+.00016-z-hera.bow(x))/x;if(s>Math.sin(th))th=Math.asin(Math.min(.86,s));}
  if(!HR.ok){HR.z=z;HR.th=th;HR.ok=true;}else{HR.z+=(z-HR.z)*.5;HR.th+=(th-HR.th)*.3;}
  _ha.copy(HR.c).addScaledVector(HR.n,HR.z+HR.lift*.003);
  if(HR.vib){const j=on?.00005:.000028;_ha.addScaledVector(HR.hd,j*Math.sin(S.t*377)).addScaledVector(HR.ey,j*.6*Math.sin(S.t*311+1));}   /* 振動：刃がこまかくふるえる（0.05mm ほど） */
  hera.g.scale.setScalar(1);hera.place(_ha,HR.n,HR.hd,HR.th);hera.g.visible=true;}
function heraStep(dt){if(!hera)return false;const ms=hera.mistStep(dt);heraUI();
  if(HR.ph!=='idle')return heraShowStep(dt)||ms;
  const st=hstroke,tg=HR.mode&&G.ph==='play'?(st?st.hit:(hover&&!touch&&!ORB.on?hover:null)):null,on=!!(HR.mode&&st&&st.hit);
  if(tg){HR.tc.copy(tg.p);HR.tn.copy(tg.n);if(!HR.has){HR.c.copy(HR.tc);HR.n.copy(HR.tn);HR.lp.copy(HR.c);HR.vs.set(0,0,0);heraHome(HR.n,HR.hd);HR.has=true;HR.ok=false;HR.lift=1;}}
  if(!HR.has){if(HR.live){HR.live=false;tentOff();}heraSnd(false,0);return ms;}
  if(on&&!HR.was&&HR.c.distanceToSquared(HR.tc)>1e-6){HR.c.copy(HR.tc);HR.lp.copy(HR.tc);HR.vs.set(0,0,0);}   /* 前のなぞりの終わりから離れた所に置きなおしたら、刃はそこへ（すべって行かない） */
  const k=1-Math.exp(-dt*(on?22:34));HR.c.lerp(HR.tc,k);HR.n.lerp(HR.tn,k).normalize();
  _ha.subVectors(HR.c,HR.lp);const mv=_ha.length();if(dt>0){_hb.copy(_ha).divideScalar(dt);if(_hb.length()<1)HR.vs.lerp(_hb,.35);}
  /* 柄は、うしろからついてくる（前の刃先から HR_TRAIL うしろの点を、引きずる） */
  _hb.copy(HR.lp).addScaledVector(HR.hd,HR_TRAIL).sub(HR.c);_hb.addScaledVector(HR.n,-_hb.dot(HR.n));if(_hb.lengthSq()>1e-10)HR.hd.copy(_hb).normalize();
  /* 技術試作2：なぞりはじめに、指が 0.6mm 動いたら、柄をその反対へ向けなおす（刃先を進む向きへ）。柄がついてくるだけだと、向きがそろうまでに 7mm 進む要り、
     ゆっくりなぞると 2秒ほど何も出なかった（はじめの柄の向きと逆へなぞったとき・前のなぞりの終わりから離れた所に置きなおしたとき） */
  if(on&&!HR.was){HR.s0.copy(HR.tc);HR.al=0;}HR.was=on;
  if(on&&!HR.al){_hb.subVectors(HR.s0,HR.tc);_hb.addScaledVector(HR.n,-_hb.dot(HR.n));if(_hb.lengthSq()>3.6e-7){HR.hd.copy(_hb).normalize();HR.al=1;}}
  HR.lp.copy(HR.c);HR.f.copy(HR.hd).negate();HR.ey.crossVectors(HR.n,HR.hd);
  const spd=HR.vs.length(),lead=spd>.002?clamp(HR.vs.dot(HR.f)/spd,0,1):0;HR.spd=spd;HR.lead=lead;
  /* 押しつけ */
  const slow=1-ss(.012,.04,spd),fast=ss(.05,.13,spd),fbT=on?fingerBoost(st):0;HR.fb+=(fbT-HR.fb)*(1-Math.exp(-dt*12));
  HR.gt=on?clamp(HR.gt+dt*(slow>.5?1.7+2*HR.fb:-1.3*fast-.15),0,1):0;
  const Pt=on?(.5+.5*Math.max(HR.gt,HR.fb))*(1-.45*fast):0;HR.P+=(Pt-HR.P)*(1-Math.exp(-dt*(Pt>HR.P?9:16)));
  /* 出るための「ゆっくり」：遅いあいだに 0.2秒ほどでたまり、速くすると 0.08秒ほどでぬける（止めて、ぐっと押してから、さっとはらっても、出るのははじめの少しだけ） */
  {const Et=on?heraGateT(spd):0;HR.E+=(Et-HR.E)*(1-Math.exp(-dt*(Et>HR.E?5:12)));}
  /* 肌の沈み（まるい形・広め）と、引きずり */
  {const tgD=on?(.00034+.00076*HR.P)*(HR.vib?1+.04*Math.sin(S.t*240):1):0,w=on?30:26,zt=on?.85:.4,h=dt/4;for(let i=0;i<4;i++){HR.v+=(w*w*(tgD-HR.a)-2*zt*w*HR.v)*h;HR.a+=HR.v*h;}
    _ha.copy(HR.vs).multiplyScalar(on?.02*lead:0);const L=_ha.length();if(L>.0007)_ha.multiplyScalar(.0007/L);HR.dr.lerp(_ha,1-Math.exp(-dt*(on?14:9)));
    const live=on||Math.abs(HR.a)>2e-6||Math.abs(HR.v)>2e-5||HR.dr.lengthSq()>1e-12,was=HR.live;HR.live=live;
    if(live){PU.uPrK.value=0;const o=.0011;PU.uPrC.value.set(HR.c.x+HR.f.x*o,HR.c.y+HR.f.y*o,HR.c.z+HR.f.z*o,.003+.0009*HR.P);PU.uPrD.value.set(HR.dr.x,HR.dr.y,HR.dr.z,HR.a);}   /* 沈みのまんなかは、刃先の少し前（刃にかくれず、押されて白くなるのが見えるように） */else{HR.a=HR.v=0;HR.dr.set(0,0,0);if(was)tentOff();}}
  const want=on?1:(tg?1:0);HR.show+=(want-HR.show)*(1-Math.exp(-dt*(want?30:10)));HR.lift+=((on?0:1)-HR.lift)*(1-Math.exp(-dt*20));
  if(HR.show>.02)heraPose(on);else{heraHide();if(!tg&&!HR.live){HR.has=false;HR.seen.clear();heraSnd(false,0);return ms;}}
  /* こそげる */
  let wet=0,wsoft=0;
  if(on&&hera.g.visible){const c=HR.c,f=HR.f,ey=HR.ey,n=HR.n,W2=hera.W/2-.0002;
    for(const q of plugs.PL){if(q.held||q.tug||(q.vis===0&&!(q.dp>0)))continue;const p=q.p,dx=p.x-c.x,dy=p.y-c.y,dz=p.z-c.z,Y=dx*ey.x+dy*ey.y+dz*ey.z;if(Y>W2||Y<-W2)continue;
      const Z=dx*n.x+dy*n.y+dz*n.z;if(Z>.004||Z<-.006)continue;const X=dx*f.x+dy*f.y+dz*f.z;
      if(q.free){if(X<.0006&&X>-.0012&&lead>.25&&heraGap(Y)<.0012&&plugs.hscoop(q))heraTake(q,p,Y);continue;}
      if(p.plug!==q)continue;const A=q.kind==='soft'?HR_A0*1.7:HR_A0;let s=HR.seen.get(p);
      if(X>A||X<-.0012){if(s&&X<-.0012)HR.seen.delete(p);continue;}
      if(X>0){if(!s){if(lead<.3)continue;const wc=1-ss(.00035,.0011,heraGap(Y));if(wc<.15)continue;s={e0:q.e,eT:heraGain(q,wc)};HR.seen.set(p,s);}
        const d=plugs.hsqueeze(p,s.e0+(s.eT-s.e0)*ss(0,1,1-X/A));wet+=d;if(q.kind==='soft')wsoft+=d;}
      else{if(s){wet+=plugs.hsqueeze(p,s.eT);HR.seen.delete(p);}
        /* 刃先が通りすぎた：根元まで出ていたら、すくう。途中までなら、出ていた分（0.3mm より長いとき）だけ、こそげとる */
        if(lead>.25&&heraGap(Y)<.0011){if(q.e>=.999){if(plugs.hlift(p)){heraTake(q,p,Y);ui();}}else if(q.e*q.L>.0003){const pc=plugs.hsnap(p);if(pc)heraTake(pc,p,Y,true);}}}}
    /* 振動：水のしぶきと、ぬれた光 */
    if(HR.vib){HR.vibUsed=1;const nn=Math.min(6,Math.floor(dt*(110+spd*6500)+Math.random()));if(nn){_ha.copy(c).addScaledVector(n,HR.z+.00025);hera.spray(_ha,f,ey,n,nn);}
      HR.wd+=mv;if(HR.wd>.0014||!WET.on){HR.wd=0;WET.on=true;WET.mesh.visible=true;wetPat(c,.0052);}}}
  else if(!st&&HR.seen.size)HR.seen.clear();
  HR.wetS+=(Math.min(1,dt>0?wet/dt/.012:0)-HR.wetS)*(1-Math.exp(-dt*14));HR.wsS=(HR.wsS||0)+(Math.min(1,dt>0?wsoft/dt/.012:0)-(HR.wsS||0))*(1-Math.exp(-dt*12));
  heraSnd(on,clamp(spd/.035,0,1)*lead);heraItems(dt,1);
  return HR.live||HR.show>.02||on||ms;}
/* ヘラの音：すべらせているあいだ「ぬるーっ」（角栓が出ているほど大きく）、白い角栓が出ているあいだ「にゅるる」、振動のあいだ「ジー」（肌に当てているあいだだけ） */
function heraSnd(on,act){if(!SX.ready){if(!on&&HR.sndOn){HR.sndOn=0;sndWipe(0);}else if(on){HR.sndOn=1;sndWipe(Math.min(6,act*5));}return;}
  /* いつもの音のときも、ぬるーっ・ジーは鳴らす（前の音にないため）。前の音に調子を合わせて、少し控えめに。にゅるるは新しい音のときだけ */
  if(!on&&!HR.sndOn)return;HR.sndOn=on?1:0;const k=SNEW?1:.7;SX.level('nuruu',on?act*(.4+.6*HR.wetS)*k:0,HR.P);SX.level('nyuru',on&&SNEW?HR.wsS:0,act);SX.level('jii',on&&HR.vib?k:0,on?.4+.6*act:0);}
function setSnd(v){v=!!v;if(v===SNEW)return;SNEW=v;store.set('kakusen_snd',v?'new':'old');sndStop();HR.sndOn=0;SU.sndOn=0;sndKindUI();track('snd_kind',{kind:v?'new':'old'});}
function sndKindUI(){for(const b of document.querySelectorAll('#sndRow button'))b.classList.toggle('on',(b.dataset.snd==='new')===SNEW);}
/* --- 見せ場：たまった角栓を、カメラの前で見る（ティッシュ・パックと同じ。回す・寄る・アルバム） --- */
function heraSee(w){if(!hera||HR.ph!=='idle'||!HR.items.length||G.ph!=='play')return;hstroke=null;hover=null;if(ORB.on)orbSet(0);menuSet(false);heraSnd(false,0);HR.seen.clear();
  if(!HR.has||!hera.g.visible){const f=noseC();HR.c.copy(f.c);HR.n.copy(f.n);place();heraHome(HR.n,HR.hd);HR.ey.crossVectors(HR.n,HR.hd);HR.th=.5;hera.g.scale.setScalar(1);hera.place(_ha.copy(f.c).addScaledVector(f.n,.006),HR.n,HR.hd,.5);hera.g.visible=true;}
  HR.live=false;HR.a=HR.v=0;HR.dr.set(0,0,0);tentOff();HR.has=false;HR.show=0;HR.P=0;HR.E=0;HR.gt=0;
  HR.p0.copy(hera.g.position);HR.q0.copy(hera.g.quaternion);HR.th0=HR.th;HR.ph='fly';HR.k=0;HR.shot=0;HR.alb=0;if(!w){HR.shown++;track('hera_show',{n:HR.items.length,vib:HR.vib,times:HR.shown});}heraUI();S.dirty=true;}
/* 見せる場所：カメラと鼻のあいだ、画面の見える所のまんなか。刃の上の面をカメラへ、刃先を上・柄を下へ */
function heraShowPose(){place();const w=canvas.clientWidth||1,h=canvas.clientHeight||1,hv=Math.max(1,h-PANEL);vR.setFromMatrixColumn(cam.matrixWorld,0);vUp.setFromMatrixColumn(cam.matrixWorld,1);cam.getWorldDirection(_tv);
  const d=Math.max(.045,cam.position.distanceTo(HR.p0)*.5);_rc.setFromCamera(ndc(w/2,hv*.47),cam);const dir=_rc.ray.direction;HR.ps.copy(cam.position).addScaledVector(dir,d/Math.max(.2,dir.dot(_tv)));
  const tv=Math.tan(cam.fov*Math.PI/360),visW=2*d*tv*w/h,visH=2*d*tv*hv/h;HR.sc1=Math.min(.8*visW/(hera.W*1.12),.52*visH/.016);
  _hx.copy(vUp).negate();_hn.copy(_tv).negate();_hy.crossVectors(_hn,_hx);_hm.makeBasis(_hx,_hy,_hn);HR.q1.setFromRotationMatrix(_hm);}
function heraShowStep(dt){const g=hera.g;
  if(HR.ph==='fly'){HR.k=Math.min(1,HR.k+dt/.95);const k=HR.k,e=ss(0,1,k),er=ss(.08,1,k);heraShowPose();
    _ha.copy(HR.p0).addScaledVector(HR.n,.012).lerp(HR.ps,.25);_hb.copy(HR.p0).lerp(_ha,e).lerp(_hc.copy(_ha).lerp(HR.ps,e),e);g.position.copy(_hb);g.quaternion.slerpQuaternions(HR.q0,HR.q1,er);
    HR.sc=lerp(1,HR.sc1,e);g.scale.setScalar(HR.sc);hera.showPose(e);heraItems(dt,HR.sc);if(k>=1){HR.ph='show';HR.k=0;svReset();SV.w=1;if(HR.wipeQ){HR.wipeQ=0;heraWipeStart();}}return true;}
  if(HR.ph==='show'){HR.k+=dt;heraShowPose();HR.sc=HR.sc1;SV.w+=((SV.used?0:1)-SV.w)*(1-Math.exp(-dt*4));
    const t=HR.k,wb=SV.w;_hq.setFromAxisAngle(_tx,Math.sin(t*.9)*.2*wb);_svq.copy(HR.q1).multiply(_hq);_hq.setFromAxisAngle(_ty,Math.sin(t*.7+.8)*.1*wb);_svq.multiply(_hq);
    hera.showPose(1);svApply(g,HR.ps,HR.sc,_hq.copy(_svq));heraItems(dt,HR.sc*SV.z);return true;}
  if(HR.ph==='wipe')return heraWipeStep(dt);
  if(HR.ph==='away'){HR.k=Math.min(1,HR.k+dt/.42);const e=ss(0,1,HR.k);g.position.copy(HR.a0).addScaledVector(HR.ad,e*e);heraItems(dt,g.scale.x);if(HR.k>=1){if(HR.items.length)heraPark();else heraClear();}return true;}
  return false;}
function heraAway(){if(HR.ph!=='show'&&HR.ph!=='fly')return;place();vUp.setFromMatrixColumn(cam.matrixWorld,1);const d=cam.position.distanceTo(hera.g.position),vh=2*d*Math.tan(cam.fov*Math.PI/360);HR.ph='away';HR.k=0;HR.a0.copy(hera.g.position);HR.ad.copy(vUp).multiplyScalar(-vh*1.1);S.dirty=true;}
/* 見たあとにしまう（技術試作3、2026-12-05 夜）：刃の上の角栓はそのまま（前はしまうときれいになっていた。きれいにするのは「拭く」） */
function heraPark(){svReset();if(hera){hera.g.visible=false;hera.g.scale.setScalar(1);hera.showPose(0);}for(const it of HR.items)it.q.vis=0;plugs.upload();HR.ph='idle';HR.has=false;HR.ok=false;HR.show=0;heraUI();S.dirty=true;}
/* ===== 拭く（技術試作3、2026-12-05 夜。作者の「ヘラがずっと汚いまま。拭き取りたい人も、拭いたものをじっくり見たい人もいる」から） =====
   「拭く」：刃が手前に来て（見るのと同じ）、ウェットティッシュが刃の上を横へなでる。通った所の角栓がティッシュにうつり、ペーストも消える。
   なで終えると、刃はさがり、ティッシュが裏返って見せ場へ（ふつうのティッシュと同じ：回す・寄る・アルバム・タップか「しまう」）。見せ場の途中で「拭く」を押しても同じ */
function heraWipe(){if(!hera||!tis||!HR.items.length||G.ph!=='play'||TS.ph!=='idle')return;
  if(HR.ph==='idle'){heraSee(1);HR.wipeQ=1;}else if(HR.ph==='fly')HR.wipeQ=1;else if(HR.ph==='show')heraWipeStart();else return;
  track('hera_wipe',{n:HR.items.length,from:HR.ph==='show'?'show':'play'});S.dirty=true;}
function heraWipeStart(){HR.ph='wipe';HR.k=0;HR.gk=0;HR.wn=0;HR.wp=null;showSync();TS.shot=0;TS.alb=0;TS.has=true;TS.dist=0;TS.sp=0;tis.clear();tis.drape(()=>0).shape(0);tis.g.visible=true;sndStop();S.dirty=true;}
function heraWipeStep(dt){const g=hera.g;HR.k=Math.min(1,HR.k+dt/1.1);const k=HR.k;heraShowPose();HR.sc=HR.sc1;hera.showPose(1);svApply(g,HR.ps,HR.sc,_hq.copy(HR.q1));g.updateMatrixWorld(true);
  const W2=hera.W/2,in_=ss(0,.18,k),sc=g.scale.x,ts=sc*.55,u=lerp(-1-tis.W*.55/hera.W,1+tis.W*.55/hera.W,ss(.1,.92,k)),by=u*W2;
  hera.top(.0016,clamp(by,-W2,W2),0,_ha,_hn,_hx,_hy);
  /* ティッシュ：刃の上の面にそって、刃の幅の向き（_hy）へなでる。はじめは上から下りてくる */
  _hc.crossVectors(_hn,_hy);_hm.makeBasis(_hy,_hc,_hn);tis.g.quaternion.setFromRotationMatrix(_hm);
  tis.g.position.copy(_ha).addScaledVector(_hy,(by-clamp(by,-W2,W2))*sc).addScaledVector(_hn,(.0009+(1-in_)*.006)*sc);tis.g.scale.setScalar(ts);
  /* 通った所の角栓を、ティッシュへうつす */
  const L=S.look,col=[],keep=[];for(const it of HR.items){if(in_>.6&&it.by<by){const q=it.q;
      const body=[0,1,2].map(i=>{const cr=[.97,.94,.82][i],ye=[.95,.83,.5][i],am=[.86,.64,.33][i];let v=lerp(cr,ye,L.col*.85);v=lerp(v,q.col[i],.1);return lerp(v,am,L.tint*.8);});
      if(q.kind==='soft'){const w=[.985,.97,.92],t=[.95,.86,.66];for(let i=0;i<3;i++)body[i]=lerp(w[i],t[i],L.tint*.3);}
      col.push({X:tis.RX*lerp(-.85,.55,Math.random()),Y:tis.RY*(Math.random()-.5)*1.4,ang:Math.PI+(Math.random()-.5)*.9,r:q.r*lerp(.6,1.3,L.size),L:q.L*lerp(.8,1.15,L.size),ox:q.ox*L.col,col:body,soft:q.kind==='soft'?1:0,hair:q.hair||null});
      plugs.drop(q);}else keep.push(it);}
  if(col.length){HR.items=keep;tis.add(col);HR.wn+=col.length;plugs.upload();heraUI();}
  if(in_>.6)tis.smear(.5,1,0);if(!HR.gk&&k>.6){HR.gk=1;hera.clearGunk();}
  heraItems(dt,sc);sndWipe(in_>.6&&k<.95?4:0);
  if(k>=1){sndWipe(0);for(const it of HR.items)plugs.drop(it.q);HR.items.length=0;
    /* 刃はさがり、ティッシュは裏返って見せ場へ */
    TS.p0.copy(tis.g.position);TS.q0.copy(tis.g.quaternion);TS.n0.copy(_hn);_tq.setFromAxisAngle(_tx,Math.PI/2);TS.qm.copy(TS.q0).multiply(_tq);TS.s0=ts;TS.ph='fly';TS.k=0;
    place();vUp.setFromMatrixColumn(cam.matrixWorld,1);const d=cam.position.distanceTo(g.position),vh=2*d*Math.tan(cam.fov*Math.PI/360);HR.ph='away';HR.k=0;HR.a0.copy(g.position);HR.ad.copy(vUp).multiplyScalar(-vh*1.1);heraUI();showSync();}
  return true;}
/* しまう：刃の上の角栓とペーストを消す（数えた数はそのまま） */
function heraClear(){svReset();for(const it of HR.items)plugs.drop(it.q);HR.items.length=0;HR.seen.clear();if(hera){hera.clearGunk();hera.g.visible=false;hera.g.scale.setScalar(1);hera.showPose(0);}HR.ph='idle';HR.has=false;HR.ok=false;HR.show=0;heraUI();S.dirty=true;}
/* 途中でやめる（仕上げる・もう一度・つめなおす）：すぐ片づける */
function heraKill(){hstroke=null;if(!hera)return;HR.wipeQ=0;if(HR.ph==='wipe'&&tis){tis.g.visible=false;tis.clear();TS.has=false;sndWipe(0);}if(HR.live){HR.live=false;HR.a=HR.v=0;HR.dr.set(0,0,0);tentOff();}heraSnd(false,0);hera.mistClear();heraClear();}
/* 右上の札（#hrBox）：ヘラを持っていて、見せていないあいだ。「ふつう｜振動」と「見る」（刃の上に角栓があるときだけ押せる） */
function heraUI(){const on=!!(HR.mode&&HR.ph==='idle'&&G.ph==='play'&&TS.ph==='idle');if(on!==HR.uiOn){HR.uiOn=on;document.body.classList.toggle('hridle',on);}const has=HR.items.length>0;if(has!==HR.uiHas){HR.uiHas=has;for(const id of ['#hrSee','#hrWipe']){const b=$(id);if(b)b.classList.toggle('has',has);}}
  if(HR.vib!==HR.uiVib){HR.uiVib=HR.vib;for(const b of document.querySelectorAll('#hrMode button'))b.classList.toggle('on',(b.dataset.v==='1')===!!HR.vib);if(hera)hera.setVibe(HR.vib);}tminiHr();}
function heraVib(v){v=v?1:0;if(v===HR.vib)return;HR.vib=v;store.set('kakusen_hera_vib',v);heraUI();if(SNEW&&v)SX.shot('putsu',.35);track('hera_vib',{on:v});S.dirty=true;}
function heraShotGrab(){if(!hera||HR.ph!=='show')return;const n=HR.items.length;
  if(!HR.shot&&HR.k>=.2){HR.shot=1;if(n>=(G.hrN||0)){freeCv(G.hrShot);G.hrShot=cropOf(hera.g,.0165,hera.W*1.3,1.04,540);G.hrN=n;}}
  if(!HR.alb&&HR.k>=.3){HR.alb=1;if(n)try{albumAdd(cropOf(hera.g,.0165,hera.W*1.3,1.06,480),{k:'hera',who:WHO});}catch(e){}}}

/* ===== 吸引器（2026-12-07、技術試作1。枝 hanakakusen-suction。ご意見箱でいちばん多い道具の声・22人。記録はプロジェクトの「角栓除去_吸引器_技術試作1.md」） =====
   先が丸い透明なノズル（suction.js）を肌に当てて、ゆっくり動かすと、ノズルの中の毛穴の角栓が吸い出されて、管の中へ消える。
   - 機械まかせで全部取れると、この作品の売りの操作感がなくなるので、ヘラと同じく「ゆっくり」のときだけ吸える（SU.E。肌の上の速さが SU_GATE の lo より遅いと 1・hi より速いと 0。
     止めて当てているのも「ゆっくり」）。ふつうになぞる速さ（40mm/秒）では、ほとんど吸えない
   - 1本を吸い出すのにかかる時間は、角栓の硬さ・種類で決まる（sucTime）。白くてやわらかい＝すぐ・大物＝長く当てる
   - 肌：いまの沈みの式を、まるい形（uPrK＝0）・マイナスの深さで使う＝ノズルの中の肌が吸いこまれてふくらむ（ピンセットで引っぱるときと同じ使い方。シェーダーは変えていない）
   - 吸われた角栓は、角栓の絵のまま（q.at で宙に置く）、管のまんなかの道（suc.path）をのぼって消える
   - 吸引器を持っていなければ、この処理は1行も回らない（sim）。赤くなる・得点・数字・時間制限は入れていない */
const SU_GATE=[.004,.012];
/* 吸う強さ（段4）：弱い｜ふつう｜強い（「調整」の「吸引器の強さ」、スマホに kakusen_suc_pw）。SU_PWK＝吸う速さ・ふくらみの高さ・音の倍率。
   強いときは、6割出た所で「スポッ」と一気に抜けて、管を速くのぼる（SU_POP）。強くても、ゆっくり当てないと吸えないのは同じ */
/* 2026-12-07 作者の希望：前の「強い」を新しい「ふつう」に。それより強いもの・弱めのものを足した。スポッと抜けるのはふつう・強い（SU_POP＝抜ける出具合、null＝抜けない）。スマホに覚える名前も変えた（前の値は読まない＝ふつうから） */
const SU_PWK=[[1.15,1.12,1.05],[1.7,1.32,1.25],[2.6,1.5,1.4]],SU_POPS=[null,.6,.45];let SU_PW=1;
/* 当てつづけたときの硬い・埋まった角栓（2026-12-08 夜、作者の「止まって吸っているのに吸えない角栓がある」から）。
   前は、硬い角栓は「当てるたびに1/3」で、吸引器は当てたままなので1/3で止まっていた。いまは当てたまま ra ミリ秒ごとに次の1/3（ゴリッ）。
   弱い：硬い角栓・大物は SU_CAP0 まで出たところで止まる（吸えない。強さを上げると吸える＝本物のよう）。ふつう：硬いのも約3秒で出る。強い：約1.5秒 */
const SU_HO=[{ra:0,dk:.5},{ra:900,dk:1},{ra:420,dk:1.8}],SU_CAP0=.42;
{const v=LOCAL&&HP.has('sp')?+HP.get('sp'):store.get('kakusen_suc_pw2',1);if(v>=0&&v<3)SU_PW=v|0;}
const SU={mode:false,has:false,live:false,was:false,c:new THREE.Vector3(),n:new THREE.Vector3(0,0,1),tc:new THREE.Vector3(),tn:new THREE.Vector3(0,0,1),lp:new THREE.Vector3(),vs:new THREE.Vector3(),hd:new THREE.Vector3(1,0,0),
  E:0,P:0,a:0,v:0,z:0,ok:false,show:0,lift:1,spd:0,items:[],tank:[],tv:0,got:0,used:0,sndOn:0,
  ph:'idle',k:0,sc:1,sc1:1,p0:new THREE.Vector3(),q0:new THREE.Quaternion(),q1:new THREE.Quaternion(),ps:new THREE.Vector3(),a0:new THREE.Vector3(),ad:new THREE.Vector3(),shown:0,shot:0,alb:0,uiOn:-1,uiHas:-1,out:0,pour:[],onP:[],L:null,outN:0};
const SU_DOWN=new THREE.Vector3(0,-1,0),_sg=new THREE.Vector3();
let sstroke=null,suc=null,paper=null;
function sucAim(x,y,type){return hitAt(x,y-(type==='mouse'?0:ofs(OBK('S'))));}
/* 1本を根元まで吸い出すのにかかる秒（いちばんよく吸えているとき） */
function sucTime(q){return q.big?1.5+1.3*q.hard:(.28+.95*q.hard)*(q.kind==='soft'?.5:1)*(q.stub?.8:1);}   /* 大物は、硬さによらず長く当てる（ゆっくり、にゅるーっと出てくるのが見せ場） */
function sucTake(q,p,pop){const L=q.L;SU.items.push({q,t:0,fx:p.x+p.nx*L*.5,fy:p.y+p.ny*L*.5,fz:p.z+p.nz*L*.5,ox:(Math.random()-.5)*.0016,oy:(Math.random()-.5)*.0016,rot:Math.random()*6.28,dur:pop?.24+Math.random()*.1:.5+Math.random()*.25});SU.got++;
  if(pop)SU.v+=.012;   /* スポッ：肌が、ぷるっとはねかえる */
  if(SNEW&&SX.ready)SX.shot(pop||q.big?'nupo':'nuchi',pop?.8:.5,.05);else sndTick(pop?1.3:q.big?1.1:.7);ui();}
/* タンク（段2）：管をのぼりきった角栓は、手もとの透明なタンクにたまる。角栓の絵のまま（毛穴にあった数だけ。増やさない）。
   山は、重力の向き（画面の下）のすみへ寄る：1本ずつ、決まった「山の中の場所」（ax・ay・az、半径1の球の中）を持ち、山の半径は本数の3乗根でふくらむ。タンクのかべの中におさめる。
   ノズルを傾けると、ゆっくり流れる。ノズルを見せていないあいだは、角栓も隠す（数はそのまま） */
function sucToTank(q){let ax,ay,az;do{ax=Math.random()*2-1;ay=Math.random()*2-1;az=Math.random()*2-1;}while(ax*ax+ay*ay+az*az>1);
  const a=Math.random()*6.28,c=(Math.random()-.5)*1.2,sc=Math.sqrt(1-Math.min(1,c*c));SU.tank.push({q,x:.0008,y:0,z:0,ax,ay,az,dx:c,dy:Math.cos(a)*sc,dz:Math.sin(a)*sc,vy:0});}
function sucTank(dt,sc=1){const T=SU.tank;if(!T.length)return false;const vis=suc.g.visible?1:0;
  if(!vis){if(SU.tv){SU.tv=0;for(const it of T)it.q.vis=0;plugs.upload();}return false;}SU.tv=1;
  suc.toTankDir(SU_DOWN,_sg);const TR=suc.TR-.0005,TL=suc.TL,gx=_sg.x,gy=_sg.y,gz=_sg.z,gr=Math.hypot(gy,gz),R=.00105*Math.cbrt(T.length)+.0005;
  const cx=TL*(.5+.5*clamp(gx*3,-1,1)),cy=gr>1e-5?gy/gr*TR*Math.min(1,gr*2.5):0,cz=gr>1e-5?gz/gr*TR*Math.min(1,gr*2.5):0,k=1-Math.exp(-dt*5),sz=lerp(.8,1.15,S.look.size);let mv=false;
  for(const it of T){const q=it.q;let x=cx+R*(it.ax-gx*.55),y=cy+R*(it.ay-gy*.55),z=cz+R*(it.az-gz*.55);
    const m=q.r+.0003;x=clamp(x,m,TL-m);const rr=Math.hypot(y,z),rm=TR-m;if(rr>rm){y*=rm/rr;z*=rm/rr;}
    if(Math.abs(x-it.x)+Math.abs(y-it.y)+Math.abs(z-it.z)>2e-6)mv=true;it.x+=(x-it.x)*k;it.y+=(y-it.y)*k;it.z+=(z-it.z)*k;
    suc.fromTank(it.x,it.y,it.z,_ha);suc.fromTankDir(it.dx,it.dy,it.dz,_hb);const Lw=Math.min(q.L*sz,.006)*sc;_ha.addScaledVector(_hb,-Lw*.5);
    _hn.crossVectors(_hb,SU.n);if(_hn.lengthSq()<1e-8)_hn.copy(SU.hd);_hn.normalize();
    q.vis=1;q.at={x:_ha.x,y:_ha.y,z:_ha.z,nx:_hb.x,ny:_hb.y,nz:_hb.z};q.tx=_hn.x;q.ty=_hn.y;q.tz=_hn.z;q.ph=0;q.e=1;q.Ld=Lw/sz;q.rs=sc;q.kd=Math.min(q.kap,260)/sc;}
  plugs.upload();return mv;}
function sucClear(){for(const it of SU.tank)plugs.drop(it.q);SU.tank.length=0;SU.tv=0;sucUI();}
/* 吸われた角栓を、管の道にそって動かす。道の終わり（管の奥）で、タンクへ */
function sucItems(dt){if(!SU.items.length)return false;const sz=lerp(.8,1.15,S.look.size),vis=suc.g.visible?1:0,keep=[];
  for(const it of SU.items){const q=it.q;it.t+=dt/it.dur;if(it.t>=1||!vis){sucToTank(q);continue;}keep.push(it);
    const k=it.t,u=ss(.12,1,k)*1.1,side=1-ss(.1,.55,k);suc.path(u,_ha);suc.axis(u,_hb);
    _hn.crossVectors(_hb,SU.n);if(_hn.lengthSq()<1e-8)_hn.copy(SU.hd);_hn.normalize();_hc.crossVectors(_hb,_hn);
    _ha.addScaledVector(_hn,it.ox*side).addScaledVector(_hc,it.oy*side);
    if(k<.3){const e=ss(0,.3,k);_ha.set(lerp(it.fx,_ha.x,e),lerp(it.fy,_ha.y,e),lerp(it.fz,_ha.z,e));}
    _hx.copy(_hn).multiplyScalar(Math.cos(it.rot+k*5)).addScaledVector(_hc,Math.sin(it.rot+k*5));
    const Lw=q.L*sz;_ha.addScaledVector(_hb,-Lw*.5);
    q.vis=1;q.at={x:_ha.x,y:_ha.y,z:_ha.z,nx:_hb.x,ny:_hb.y,nz:_hb.z};q.tx=_hx.x;q.ty=_hx.y;q.tz=_hx.z;q.ph=0;q.e=1;q.Ld=q.L;q.rs=1;q.kd=Math.min(q.kap,260);}
  SU.items=keep;plugs.upload();return true;}
function sucHide(){if(suc.g.visible)suc.g.visible=false;SU.ok=false;if(SU.items.length){for(const it of SU.items)sucToTank(it.q);SU.items.length=0;}sucTank(0);}
/* ノズルの先を、肌にのせる：先のふちの円の下の肌（沈む前の形）の高さを見て、ふちが肌にめりこまない高さに */
/* 手もとの向き：画面の上・少し右へ（作者の参考動画と同じ向き。指の下に入らないので、管とタンクが指で隠れない） */
function sucHome(n,out){vR.setFromMatrixColumn(cam.matrixWorld,0);vUp.setFromMatrixColumn(cam.matrixWorld,1);out.copy(vR).multiplyScalar(.3).addScaledVector(vUp,.95);out.addScaledVector(n,-out.dot(n));if(out.lengthSq()<1e-8)out.set(0,1,0).addScaledVector(n,-n.y);return out.normalize();}
function sucPose(on){PR.c.copy(SU.c);PR.n.copy(SU.n);sucHome(SU.n,_hb);if(!SU.ok)SU.hd.copy(_hb);else SU.hd.lerp(_hb,.2).normalize();
  const pc=PU.uPrC.value,w0=pc.w;pc.w=0;surfPrep(SU.hd);pc.w=w0;let mx=-1e9,sm=0,nn=0;const R=(suc.RI+suc.RO)/2;
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2,h=surfH(Math.cos(a)*R,Math.sin(a)*R);if(h===null)continue;sm+=h;nn++;if(h>mx)mx=h;}
  const z=nn?lerp(sm/nn,mx,.55):0;if(!SU.ok){SU.z=z;SU.ok=true;}else SU.z+=(z-SU.z)*.5;
  _ha.copy(SU.c).addScaledVector(SU.n,SU.z+.00005+SU.lift*.0035);
  if(on){const j=.000018*SU.P;_ha.addScaledVector(SU.n,j*Math.sin(S.t*251));}
  suc.place(_ha,SU.n,SU.hd);suc.setOn(SU.P);suc.g.visible=true;}
/* 見る（段3）：右上の「見る」で、タンクが手前に来る。ティッシュ・パック・ヘラと同じ SV（1本指で回す・2本指で寄る・ずらす、タップか「しまう」でしまう）。
   回すと、中の角栓の山が低いほうへ流れる。しまっても、タンクの中身はそのまま（仕上げる・もう一度で片づく）。アルバムに1枚 */
function sucCenter(pos,f=.5){const g=suc.g;g.position.set(0,0,0);g.updateMatrixWorld(true);suc.fromTank(suc.TL*f,0,0,_hc);g.position.copy(pos).sub(_hc);g.updateMatrixWorld(true);}   /* タンクの軸の上の点（f＝0 受け口〜1 手もと）を pos に。見せ場では、山のある下寄り（.3）をまんなかに：寄ったときに山が画面から出ないように */
/* 吸引器をえらんだとき、ななめ前から小鼻に寄る（2026-12-07）。→ 同じ日の夜、作者の判断でやめた（勝手に右へ回るのがかえって迷わせるため）。いまは呼ばない。残してあるだけ。
   見るまんなかは、こちらから見て右の小鼻の毛穴のまんなか。yaw・pitch・span は SU_VIEW */
const SU_VIEW=[52,2,.042];
function sucView(){let x=0,y=0,z=0,n=0;if(plugs)for(const p of plugs.pores){if(p.zone==='ala'&&p.x>0){x+=p.x;y+=p.y;z+=p.z;n++;}}
  const tg=n?new THREE.Vector3(x/n,y/n+.003,z/n).lerp(NOSE,.2):NOSE.clone();
  camTo={yaw:SU_VIEW[0],pitch:SU_VIEW[1],span:SU_VIEW[2],tgt:tg,t:0,from:{yaw:V.yaw,pitch:V.pitch,span:V.span/V.zoom,tgt:V.tgt.clone()}};S.view='';for(const b of document.querySelectorAll('#views button'))b.classList.remove('on');S.dirty=true;}
function sucSee(){if(!suc||SU.ph!=='idle'||!(SU.tank.length+SU.items.length)||G.ph!=='play')return;sstroke=null;hover=null;if(ORB.on)orbSet(0);menuSet(false);sucSnd(false);
  if(!SU.has||!suc.g.visible){const f=noseC();SU.c.copy(f.c);SU.n.copy(f.n);place();sucHome(SU.n,SU.hd);_ha.copy(SU.c).addScaledVector(SU.n,.004);suc.place(_ha,SU.n,SU.hd);suc.g.visible=true;}
  for(const it of SU.items)sucToTank(it.q);SU.items.length=0;
  if(SU.live){SU.live=false;tentOff();}SU.a=SU.v=0;SU.has=false;SU.show=0;SU.P=0;SU.E=0;SU.was=false;suc.setOn(0);
  suc.g.updateMatrixWorld(true);suc.tankC.getWorldPosition(SU.p0);SU.q0.copy(suc.g.quaternion);SU.ph='fly';SU.k=0;SU.shot=0;SU.alb=0;SU.shown++;track('suc_show',{n:SU.tank.length});S.dirty=true;}
function sucShowPose(){place();const w=canvas.clientWidth||1,h=canvas.clientHeight||1,hv=Math.max(1,h-PANEL);vR.setFromMatrixColumn(cam.matrixWorld,0);vUp.setFromMatrixColumn(cam.matrixWorld,1);cam.getWorldDirection(_tv);
  const d=Math.max(.045,cam.position.distanceTo(SU.p0)*.5);_rc.setFromCamera(ndc(w/2,hv*.47),cam);const dir=_rc.ray.direction;SU.ps.copy(cam.position).addScaledVector(dir,d/Math.max(.2,dir.dot(_tv)));
  const tv=Math.tan(cam.fov*Math.PI/360),visW=2*d*tv*w/h,visH=2*d*tv*hv/h;SU.sc1=Math.min(.56*visW/(suc.TR*2),.46*visH/suc.TL);
  /* タンクの軸を画面の上へ（手もとが上・受け口が下＝山が底にたまる）、少しこちらへ倒して、中をのぞく */
  _hn.copy(_tv).negate();_hy.copy(vUp).multiplyScalar(.93).addScaledVector(_hn,.36).normalize();_hx.crossVectors(_hy,_hn).normalize();_hn.crossVectors(_hx,_hy);_hm.makeBasis(_hx,_hy,_hn);
  SU.q1.setFromRotationMatrix(_hm).multiply(_hq.copy(suc.tankC.quaternion).invert());}
function sucShowStep(dt){const g=suc.g;
  if(SU.ph==='fly'){SU.k=Math.min(1,SU.k+dt/.9);const k=SU.k,e=ss(0,1,k);sucShowPose();SU.sc=lerp(1,SU.sc1,e);g.quaternion.slerpQuaternions(SU.q0,SU.q1,ss(.05,1,k));g.scale.setScalar(SU.sc);
    _ha.copy(SU.p0).addScaledVector(SU.n,.012).lerp(SU.ps,.25);_hb.copy(SU.p0).lerp(_ha,e).lerp(_hx.copy(_ha).lerp(SU.ps,e),e);sucCenter(_hb,lerp(.5,.3,e));sucTank(dt,SU.sc);if(k>=1){if(SU.out)outStart();else{SU.ph='show';SU.k=0;svReset();SV.w=1;}}return true;}
  if(SU.ph==='outpull'||SU.ph==='outpour')return outStep(dt);
  if(SU.ph==='show'&&SU.out){SU.k+=dt;SV.w+=((SV.used?0:1)-SV.w)*(1-Math.exp(-dt*4));_hq.setFromAxisAngle(_ty,Math.sin(SU.k*.8)*.1*SV.w);_svq.copy(SU.L.qP).premultiply(_hq);svApply(paper.g,SU.L.Pc,SU.L.sc,_hq.copy(_svq));outPaper();return true;}
  if(SU.ph==='away'&&SU.out){SU.k=Math.min(1,SU.k+dt/.42);const e=ss(0,1,SU.k);paper.g.position.copy(SU.a0).addScaledVector(SU.ad,e*e);outPaper();if(SU.k>=1)sucPark();return true;}
  if(SU.ph==='show'){SU.k+=dt;sucShowPose();SU.sc=SU.sc1;SV.w+=((SV.used?0:1)-SV.w)*(1-Math.exp(-dt*4));
    const t=SU.k,wb=SV.w;_hq.setFromAxisAngle(_ty,Math.sin(t*.8)*.22*wb);_svq.copy(SU.q1);_svq.premultiply(_hq.copy(_hq));
    svApply(g,SU.ps,SU.sc,_hq.copy(_svq));_hb.copy(g.position);sucCenter(_hb,.3);sucTank(dt,SU.sc*SV.z);return true;}
  if(SU.ph==='away'){SU.k=Math.min(1,SU.k+dt/.42);const e=ss(0,1,SU.k);_hb.copy(SU.a0).addScaledVector(SU.ad,e*e);sucCenter(_hb,.3);sucTank(dt,g.scale.x);if(SU.k>=1)sucPark();return true;}
  return false;}
function sucAway(){if(SU.ph!=='show'&&SU.ph!=='fly')return;if(SU.out&&SU.ph==='show'){place();vUp.setFromMatrixColumn(cam.matrixWorld,1);SU.a0.copy(paper.g.position);const d=cam.position.distanceTo(SU.a0),vh=2*d*Math.tan(cam.fov*Math.PI/360);SU.ph='away';SU.k=0;SU.ad.copy(vUp).multiplyScalar(-vh*1.1);S.dirty=true;return;}place();vUp.setFromMatrixColumn(cam.matrixWorld,1);suc.g.updateMatrixWorld(true);suc.fromTank(suc.TL*.3,0,0,SU.a0);const d=cam.position.distanceTo(SU.a0),vh=2*d*Math.tan(cam.fov*Math.PI/360);SU.ph='away';SU.k=0;SU.ad.copy(vUp).multiplyScalar(-vh*1.1);S.dirty=true;}
function sucPark(){svReset();outClean();suc.g.visible=false;suc.g.scale.setScalar(1);SU.ph='idle';SU.has=false;SU.ok=false;SU.show=0;sucTank(0);sucUI();S.dirty=true;}
/* ===== 取り出す（2026-12-08、作者の希望：角栓がつまった吸引器をずっと持っているのが気持ち悪い人がいる） =====
   右上の「取り出す」（#suOut）か、タンクを見ているときの「取り出す」（#shOut）で：タンクが手前に来る → 本体が外れて、ガラスの頭（ノズルとタンク）だけになる（suc.detach）
   → 紙（paper.js）が下から出てくる → タンクを傾けて、中の角栓を紙の上に出す（1本ずつ落ちて、油じみ）→ ガラスの頭は上へ去る → 紙の見せ場（SV：1本指で回す・2本指で寄る・ずらす、タップか「しまう」でしまう）。
   タンクはきれいになる（SU.tank は空）。アルバムに1枚。結果画像の数（吸った本数など）は変えない。段（SU.ph）：fly → outpull → outpour → show（SU.out）→ away
   角栓は角栓の絵のまま（q.at）。紙の上の場所は紙の中の座標（u・v・向き a）で持ち、紙を回すとついてくる（outPaper） */
const _oa=new THREE.Vector3(),_ob=new THREE.Vector3(),_oc=new THREE.Vector3(),_od=new THREE.Vector3(),_oq=new THREE.Quaternion(),_om=new THREE.Matrix4();
function sucOut(){if(!suc||!paper||G.ph!=='play'||!(SU.tank.length+SU.items.length))return;const from=SU.ph;
  if(SU.ph==='idle'){sucSee();if(SU.ph!=='fly')return;SU.out=1;}else if(SU.ph==='show'&&!SU.out){for(const it of SU.items)sucToTank(it.q);SU.items.length=0;SU.out=1;outStart();}else return;
  SU.outN++;track('suc_out',{n:SU.tank.length,from:from==='show'?'show':'play',who:WHO});showSync();S.dirty=true;}
function outLayout(){place();const w=canvas.clientWidth||1,h=canvas.clientHeight||1,hv=Math.max(1,h-PANEL);vR.setFromMatrixColumn(cam.matrixWorld,0);vUp.setFromMatrixColumn(cam.matrixWorld,1);cam.getWorldDirection(_tv);
  const d=Math.max(.045,cam.position.distanceTo(SU.p0)*.5);_rc.setFromCamera(ndc(w/2,hv*.5),cam);const dir=_rc.ray.direction,ps=cam.position.clone().addScaledVector(dir,d/Math.max(.2,dir.dot(_tv)));
  const tv=Math.tan(cam.fov*Math.PI/360),visW=2*d*tv*w/h,visH=2*d*tv*hv/h,sc=Math.min(.84*visW/paper.W,.5*visH/paper.H);
  /* 紙：机の上の紙を、ななめ上から見る（紙の上の向きを、こちらとカメラの上のあいだに） */
  const toC=_tv.clone().negate(),n=toC.clone().multiplyScalar(.74).addScaledVector(vUp,.67).normalize(),xp=vR.clone().addScaledVector(n,-vR.dot(n)).normalize(),yp=new THREE.Vector3().crossVectors(n,xp);
  const qP=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(xp,yp,n)),Pc=ps.clone().addScaledVector(vUp,-.13*visH);
  /* 傾けたタンク：口（タンクの手もと側のはし）を、紙のまんなかの少し右上へ向けて下へ */
  const a=vUp.clone().multiplyScalar(-.86).addScaledVector(vR,-.32).addScaledVector(toC,.3).normalize(),Po=Pc.clone().addScaledVector(vUp,.2*visH).addScaledVector(vR,.08*visW).addScaledVector(toC,.01*sc);
  return {ps,Pc,qP,sc,a,Po,visW,visH,n,vUp:vUp.clone(),vR:vR.clone()};}
function outStart(){svReset();SV.w=0;const L=SU.L=outLayout(),g=suc.g;g.updateMatrixWorld(true);
  SU.q0.copy(g.quaternion);SU.s0=g.scale.x;suc.fromTank(suc.TL*.5,0,0,SU.p0);suc.fromTankDir(1,0,0,_oa).normalize();_oq.setFromUnitVectors(_oa,L.a);SU.q1.copy(_oq).multiply(g.quaternion);
  paper.clear();paper.g.visible=true;paper.g.scale.setScalar(L.sc);paper.g.quaternion.copy(L.qP);paper.g.position.copy(L.Pc).addScaledVector(L.vUp,-L.visH);
  SU.pour.length=0;SU.onP.length=0;SU.rel=0;SU.click=0;SU.endT=null;SU.ph='outpull';SU.k=0;S.dirty=true;}
/* 紙の上の、角栓の落ちる所（紙の中の座標）：注ぐ口の真下のまわりに、だんだん広がる小山 */
function outLand(q){const L=SU.L;_oa.copy(L.Po);paper.g.updateMatrixWorld(true);paper.g.worldToLocal(_oa);const n=SU.onP.length+SU.pour.length,R=.0026+.0011*Math.sqrt(n),a=Math.random()*6.283,r=R*Math.sqrt(Math.random());
  const u=clamp(_oa.x*.6+Math.cos(a)*r,-paper.W*.4,paper.W*.4),v=clamp(_oa.y*.6-.002+Math.sin(a)*r*.8,-paper.H*.38,paper.H*.38);return {u,v,a:Math.random()*6.283};}
function outPlace(q,u,v,a,sc,out){const sz=lerp(.8,1.15,S.look.size),Lw=Math.min(q.L*sz,.03)*sc;_oa.set(u,v,paper.hAt(u,v)+q.r*.9*sz);paper.g.localToWorld(_oa);_ob.set(Math.cos(a),Math.sin(a),0).transformDirection(paper.g.matrixWorld);_oc.set(-Math.sin(a),Math.cos(a),0).transformDirection(paper.g.matrixWorld);
  _oa.addScaledVector(_ob,-Lw*.5);out.at={x:_oa.x,y:_oa.y,z:_oa.z,nx:_ob.x,ny:_ob.y,nz:_ob.z};out.tx=_oc.x;out.ty=_oc.y;out.tz=_oc.z;out.ph=0;out.e=1;out.Ld=Lw/sz;out.rs=sc;out.kd=Math.min(out.kap,260)/sc;out.vis=1;}
function outPaper(){if(!SU.onP.length)return;paper.g.updateMatrixWorld(true);const sc=paper.g.scale.x;for(const it of SU.onP)outPlace(it.q,it.u,it.v,it.a,sc,it.q);plugs.upload();}
function outStep(dt){const L=SU.L,g=suc.g;
  if(SU.ph==='outpull'){SU.k=Math.min(1,SU.k+dt/.7);const k=SU.k,e=ss(.12,.75,k);
    suc.detach(e*e*.11);if(!SU.click&&k>.14){SU.click=1;sndTick(1.4);}   /* 本体が手もとへ抜ける（かちっ） */
    g.scale.setScalar(lerp(SU.s0,L.sc,ss(0,1,k)));sucCenter(SU.p0,.5);
    paper.g.position.copy(L.Pc).addScaledVector(L.vUp,-L.visH*(1-ss(.25,1,k)));sucTank(dt,g.scale.x);
    if(k>=1){SU.ph='outpour';SU.k=0;suc.fromTank(suc.TL*.5,0,0,SU.p0);}return true;}
  /* outpour：傾けながら注ぐ口へ。傾きが半分をこえたら、口に近いものから1本ずつ落とす */
  SU.k+=dt;const k1=Math.min(1,SU.k/.95),e=ss(0,1,k1);g.quaternion.slerpQuaternions(SU.q0,SU.q1,e);g.scale.setScalar(L.sc);suc.detach(.11);
  _ob.copy(L.Po).addScaledVector(L.a,-suc.TL*L.sc*.5);_oc.copy(SU.p0).lerp(_ob,e);
  const lv=SU.tank.length||SU.pour.length?0:Math.max(0,SU.k-SU.endT);   /* ぜんぶ落ちたら、ガラスの頭は右上へ去る */
  if(lv>.2){const f=ss(.2,.65,lv);_oc.addScaledVector(L.vUp,L.visH*1.1*f*f).addScaledVector(L.vR,L.visW*.5*f*f);}
  sucCenter(_oc,.5);g.updateMatrixWorld(true);sucTank(dt,L.sc);
  if(k1>.5&&SU.tank.length&&SU.k>=SU.rel){SU.rel=SU.k+clamp(1.5/Math.max(1,SU.tank.length+SU.onP.length+SU.pour.length),.018,.06)*(.7+Math.random()*.6);let bi=0;for(let i=1;i<SU.tank.length;i++)if(SU.tank[i].x>SU.tank[bi].x)bi=i;const it=SU.tank.splice(bi,1)[0],q=it.q;
    const sz=lerp(.8,1.15,S.look.size),Lw=Math.min(q.L*sz,.006)*L.sc;suc.fromTank(it.x,it.y,it.z,_oa);suc.fromTankDir(it.dx,it.dy,it.dz,_ob);const p0=_oa.clone().addScaledVector(_ob,-Lw*.5);
    const ld=outLand(q);SU.pour.push({q,p0,d0:_ob.clone(),t:0,dur:.3+Math.random()*.14,...ld,sp:(Math.random()-.5)*.004});}
  if(SU.pour.length){paper.g.updateMatrixWorld(true);const keep=[];for(const it of SU.pour){it.t+=dt/it.dur;const q=it.q;
      if(it.t>=1){SU.onP.push({q,u:it.u,v:it.v,a:it.a});paper.stain(it.u,it.v,it.a,q.L,q.r,q.kind==='soft'?.6:1);if(SU.onP.length%2===1)sndTick(.35+Math.random()*.25);continue;}
      keep.push(it);outPlace(q,it.u,it.v,it.a,L.sc,_tmpQ);const t=it.t,f=t*t;_oa.set(_tmpQ.at.x,_tmpQ.at.y,_tmpQ.at.z);_od.copy(it.p0).lerp(_oa,f);
      _ob.copy(it.d0).lerp(_oc.set(_tmpQ.at.nx,_tmpQ.at.ny,_tmpQ.at.nz),ss(0,1,t)).normalize();
      q.at={x:_od.x,y:_od.y,z:_od.z,nx:_ob.x,ny:_ob.y,nz:_ob.z};q.tx=_tmpQ.tx;q.ty=_tmpQ.ty;q.tz=_tmpQ.tz;q.ph=0;q.e=1;q.Ld=lerp(Math.min(q.L*lerp(.8,1.15,S.look.size),.006)*L.sc,_tmpQ.Ld*lerp(.8,1.15,S.look.size),ss(.5,1,t))/lerp(.8,1.15,S.look.size);q.rs=L.sc;q.kd=Math.min(q.kap,260)/L.sc;q.vis=1;}
    SU.pour=keep;}
  outPaper();if(!SU.tank.length&&!SU.pour.length&&SU.endT==null)SU.endT=SU.k;
  if(lv>=.7){g.visible=false;suc.detach(0);g.scale.setScalar(1);SU.ph='show';SU.k=0;svReset();SV.w=1;sucUI();showSync();}
  return true;}
const _tmpQ={at:null,kap:0};
/* 片づける：紙の上の角栓と、落ちている途中の角栓を消し（数えた数はそのまま）、本体をもとにもどす */
function outClean(){if(!SU.out&&!SU.onP.length&&!SU.pour.length)return;for(const it of SU.onP)plugs.drop(it.q);for(const it of SU.pour)plugs.drop(it.q);SU.onP.length=0;SU.pour.length=0;if(paper){paper.g.visible=false;paper.clear();}if(suc)suc.detach(0);SU.out=0;SU.L=null;SU.endT=null;}
/* 右上の札を、1回押すとまとめて出す・しまう（2026-12-08、作者の希望）。しまっているときは小さな札（#suTog・#hrTog）だけ。
   小さな札：吸引器＝いまの吸引力（3本の棒・短い字）とタンクのたまり具合、ヘラ＝振動のあり・なしと、刃の上に角栓があるか。出しているかはスマホに kakusen_tbox_open（ヘラと吸引器で同じ。はじめは出す） */
let TBOX=store.get('kakusen_tbox_open',1)?1:0;const TM={pw:-1,f:-1,v:-1,h:-1};
function tboxSet(on,where){TBOX=on?1:0;store.set('kakusen_tbox_open',TBOX);for(const id of ['#suBox','#hrBox']){const x=$(id);if(x)x.classList.toggle('open',!!TBOX);}for(const id of ['#suTog','#hrTog']){const b=$(id);if(b)b.setAttribute('aria-expanded',TBOX?'true':'false');}if(where)track('tbox',{on:TBOX,where});S.dirty=true;}
function tminiSu(){const b=$('#suTog');if(!b)return;if(SU_PW!==TM.pw){TM.pw=SU_PW;for(let i=0;i<3;i++){const r=b.querySelector('.b'+i);if(r)r.classList.toggle('f',i<=SU_PW);}const t=b.querySelector('.lv');if(t)t.textContent=['弱い','ふつう','強い'][SU_PW];}
  const n=SU.tank.length+SU.items.length,f=n?Math.round(Math.min(1,.18+Math.cbrt(n/40)*.82)*12)/12:0;if(f!==TM.f){TM.f=f;const r=b.querySelector('.tf');if(r){r.setAttribute('height',(12.3*f).toFixed(2));r.setAttribute('y',(15.3-12.3*f).toFixed(2));}}}
function tminiHr(){const b=$('#hrTog');if(!b)return;const v=HR.vib?1:0,h=HR.items.length?1:0;if(v!==TM.v){TM.v=v;b.classList.toggle('vib',!!v);const t=b.querySelector('.lv');if(t)t.textContent=v?'振動あり':'振動なし';}if(h!==TM.h){TM.h=h;b.classList.toggle('has',!!h);}}
function sucUI(){const on=!!(SU.mode&&SU.ph==='idle'&&G.ph==='play')?1:0;if(on!==SU.uiOn){SU.uiOn=on;document.body.classList.toggle('suidle',!!on);}
  {const nd=SU.stuck&&S.t-SU.stuck>1.6&&SU_PW<2?1:0;if(nd!==SU.uiNd){SU.uiNd=nd;const g=$('#suPw');if(g)g.classList.toggle('nudge',!!nd);{const x=$('#suBox');if(x)x.classList.toggle('nudge',!!nd);}if(nd&&!SU.ndK){SU.ndK=1;track('suc_nudge',{game_id:'hanakakusen',p:SU_PW,who:WHO});}}}const has=SU.tank.length+SU.items.length>0?1:0;if(has!==SU.uiHas){SU.uiHas=has;for(const id of ['#suSee','#suOut']){const b=$(id);if(b)b.classList.toggle('has',!!has);}}tminiSu();}
function sucShotGrab(){if(!suc||SU.ph!=='show')return;if(SU.out){const n=SU.onP.length;
    if(!SU.shot&&SU.k>=.2){SU.shot=1;if(n>=(G.suN||0)){freeCv(G.suShot);G.suShot=cropOf(paper.g,paper.W,paper.H,1.04,540);G.suN=n;}}
    if(!SU.alb&&SU.k>=.3){SU.alb=1;if(n)try{albumAdd(cropOf(paper.g,paper.W,paper.H,1.06,480),{k:'suc',who:WHO});}catch(e){}}return;}
  const n=SU.tank.length;
  if(!SU.shot&&SU.k>=.2){SU.shot=1;if(n>=(G.suN||0)){freeCv(G.suShot);G.suShot=cropOf(suc.tankC,suc.TR*2.5*SU.sc,suc.TL*1.35*SU.sc,1.04,540);G.suN=n;}}
  if(!SU.alb&&SU.k>=.3){SU.alb=1;if(n)try{albumAdd(cropOf(suc.tankC,suc.TR*2.5*SU.sc,suc.TL*1.35*SU.sc,1.06,480),{k:'suc',who:WHO});}catch(e){}}}
/* 音：当てているあいだ「すーっ」（sound.js の suu）。いつもの音のときも鳴らす（前の音にないため。ヘラのぬるーっと同じく、少し控えめに 0.7倍）。よく吸えているほど大きく・高く */
function sucSnd(on){if(!on&&!SU.sndOn)return;SU.sndOn=on?1:0;if(!SX.ready){sndWipe(on?1.6+2.2*SU.E:0);return;}SX.level('suu',on?(.45+.55*SU.E)*SU_PWK[SU_PW][2]*(SNEW?1:.7):0,SU.E*.6+(SU_PW-1)*.2);}
function sucStep(dt){if(!suc)return false;sucUI();
  if(SU.ph!=='idle')return sucShowStep(dt);
  const st=sstroke,tg=SU.mode&&G.ph==='play'?(st?st.hit:(hover&&!touch&&!ORB.on?hover:null)):null,on=!!(SU.mode&&st&&st.hit);
  if(tg){SU.tc.copy(tg.p);SU.tn.copy(tg.n);if(!SU.has){SU.c.copy(SU.tc);SU.n.copy(SU.tn);SU.lp.copy(SU.c);SU.vs.set(0,0,0);SU.has=true;SU.ok=false;}}
  if(!SU.has){if(SU.live){SU.live=false;tentOff();}sucSnd(false);const it=sucItems(dt);return sucTank(dt)||it;}
  if(on&&!SU.was&&SU.c.distanceToSquared(SU.tc)>1e-6){SU.c.copy(SU.tc);SU.n.copy(SU.tn);SU.lp.copy(SU.tc);SU.vs.set(0,0,0);}   /* 前の所から離れた所に置きなおしたら、そこへ飛ぶ（すべって行かない） */
  SU.was=on;
  const k=1-Math.exp(-dt*(on?22:34));SU.c.lerp(SU.tc,k);SU.n.lerp(SU.tn,k).normalize();
  _ha.subVectors(SU.c,SU.lp);if(dt>0){_hb.copy(_ha).divideScalar(dt);if(_hb.length()<1)SU.vs.lerp(_hb,.35);}SU.lp.copy(SU.c);
  const spd=SU.vs.length();SU.spd=spd;
  /* ゆっくり＝吸える */
  {const Et=on?1-ss(SU_GATE[0],SU_GATE[1],spd):0;SU.E+=(Et-SU.E)*(1-Math.exp(-dt*(Et>SU.E?4:12)));}
  {const Pt=on?.35+.65*SU.E:0;SU.P+=(Pt-SU.P)*(1-Math.exp(-dt*(Pt>SU.P?8:14)));}
  /* 肌：ノズルの中が、吸いこまれてふくらむ（深さがマイナス）。ばねで、ぷるっと */
  {const tgD=on?-(.00028+.00085*SU.P)*SU_PWK[SU_PW][1]*(1+.035*Math.sin(S.t*63)):0,w=on?24:26,zt=on?.7:.42,h=dt/4;for(let i=0;i<4;i++){SU.v+=(w*w*(tgD-SU.a)-2*zt*w*SU.v)*h;SU.a+=SU.v*h;}
    const live=on||Math.abs(SU.a)>2e-6||Math.abs(SU.v)>2e-5,was=SU.live;SU.live=live;
    if(live){PU.uPrK.value=0;PU.uPrC.value.set(SU.c.x,SU.c.y,SU.c.z,suc.RI*.86);PU.uPrD.value.set(0,0,0,SU.a);}else{SU.a=SU.v=0;if(was)tentOff();}}
  const want=on?1:(tg?1:0);SU.show+=(want-SU.show)*(1-Math.exp(-dt*(want?30:10)));SU.lift+=((on?0:1)-SU.lift)*(1-Math.exp(-dt*18));
  if(SU.show>.02)sucPose(on);else{sucHide();if(!tg&&!SU.live){SU.has=false;sucSnd(false);return false;}}
  /* 吸う */
  if(on&&suc.g.visible&&SU.E>.03){SU.used=1;const c=SU.c,n=SU.n,R2=suc.RI*suc.RI;
    for(const q of plugs.PL){if(q.held||q.tug||(q.vis===0&&!(q.dp>0)))continue;const p=q.p,dx=p.x-c.x,dy=p.y-c.y,dz=p.z-c.z,Z=dx*n.x+dy*n.y+dz*n.z;if(Z>.004||Z<-.005)continue;
      const r2=dx*dx+dy*dy+dz*dz-Z*Z;if(r2>R2)continue;
      if(q.free){if(SU.E>.3&&plugs.sscoop(q))sucTake(q,p);continue;}
      if(p.plug!==q)continue;const wc=1-.45*Math.sqrt(r2/R2);
      const e0=q.e,eT=SU_PW===0&&(q.big||q.hd)?Math.min(SU_CAP0,q.e+dt*SU.E*SU_PWK[0][0]*wc*(1+.5*q.e)/sucTime(q)):q.e+dt*SU.E*SU_PWK[SU_PW][0]*wc*(1+(q.big?.5:1.8)*q.e)/sucTime(q);
      plugs.hsqueeze(p,Math.max(q.e,eT),SU_HO[SU_PW]);if(q.e>e0+1e-5||(q.hd&&q.lo<1&&SU_PW>0)||q.dp>0){SU.prog=S.t;SU.stuck=0;}else if(r2<R2*.5)SU.stuck=SU.stuck||S.t;   /* 出てきた分だけ、つかまれて速くなる（出かかったまま残りにくいように） */
      if(SU_POPS[SU_PW]!=null&&q.e>=SU_POPS[SU_PW]&&q.e<.999){if(plugs.slift(p))sucTake(q,p,1);}else if(q.e>=.999&&plugs.slift(p))sucTake(q,p,0);}}
  if(!on)SU.stuck=0;
  sucSnd(on);const it=sucItems(dt),tk=sucTank(dt);
  return SU.live||SU.show>.02||on||it||tk;}
function sucKill(){sstroke=null;if(!suc)return;if(SU.ph!=='idle')sucPark();if(SU.live){SU.live=false;tentOff();}SU.a=SU.v=0;SU.has=false;SU.show=0;SU.P=0;SU.E=0;SU.was=false;sucHide();sucSnd(false);}

/* ===== 指・マウス ===== */
const pts=new Map();let pinch=null,drag=null;
function cpt(e){const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];}
function strokeKill(){stroke=null;hstroke=null;sstroke=null;CT.st=null;if(MK.st){MK.st=null;sndPeel(0);}if(tstroke){tstroke=null;tisEnd();}if(PA.st){PA.st=null;sndPeel(0);}paLayCancel();}
canvas.addEventListener('pointerdown',e=>{if(!S.ready)return;e.preventDefault();if(G.ph==='steam'){if(ST.on&&ST.t>ST_MIN)towelOff();return;}if(G.ph!=='play'&&G.ph!=='care')return;G.worked=1;audioOn();if(AU.ctx&&AU.ctx.state==='suspended')try{const _p=AU.ctx.resume();if(_p&&_p.catch)_p.catch(()=>{});}catch(e){}
  if(e.isPrimary&&pts.size)resetPts();const pt=ptype(e);if(pt!==e.pointerType&&!S.ptK){S.ptK=1;track('ptr_kind',{pt:e.pointerType||'none',coarse:matchMedia('(pointer:coarse)').matches?1:0});}   /* 指なのに mouse と届いた（2026-12-06）。1回の表示で1回だけ知らせる */   /* 前の指の記録が残っていたら捨てる */
  try{canvas.setPointerCapture(e.pointerId);}catch(err){}const p=cpt(e);pts.set(e.pointerId,p);
  if(pts.size===2){strokeKill();drag=null;showTap=null;SV.drag=null;const [a,b]=[...pts.values()];pinch={sv:svOn(),d:Math.max(20,Math.hypot(a[0]-b[0],a[1]-b[1])),m:[(a[0]+b[0])/2,(a[1]+b[1])/2]};coach(false);S.dirty=true;return;}
  if(pts.size>2)return;
  if(e.pointerType==='mouse'&&e.button!==0){drag={mode:svOn()?'svpan':e.button===1||e.shiftKey?'pan':'orbit',x:p[0],y:p[1]};return;}   /* 見せ場では、右ドラッグでティッシュ・パックを動かす */
  if(G.ph==='care'){if(ORB.on){drag={mode:'orbit',x:p[0],y:p[1]};S.dirty=true;return;}careDown(e.pointerId,p[0],p[1],pt);S.dirty=true;return;}   /* 仕上げのあいだも「カメラ」で回せる（2026-12-04、ご意見箱から） */   /* 仕上げの引きしめ：1本指＝コットンでたたく */
  /* 見せ場（ティッシュを裏返した所・はがしたパックの裏）は、遊ぶ人が閉じるまで残す（2026-12-04 夜、ご意見箱「拭いたティッシュ・はがしたパックがすぐ消える」から）。
     前は、浮いて裏返っているとちゅう（fly）でも、どこかを押した瞬間にしまっていたので、続けて拭こうとして押すと、見る前に消えていた。2本指で寄ろうとしても、1本目の指でしまっていた。
     いまは、見せきってから（show）、1本指で「タップ」（動かさずに短く押してはなす）したときと、右下の「しまう」でだけしまう。なぞる・長押し・2本指（ずらす・寄り引き）ではしまわない */
  if(TS.ph==='show'||TS.ph==='fly'||PA.ph==='show'||PA.ph==='fly'||HR.ph==='show'||HR.ph==='fly'||HR.ph==='wipe'||SU.ph==='show'||SU.ph==='fly'||HR.ph==='away'&&TS.ph==='fly'){showTap={id:e.pointerId,x:p[0],y:p[1],t:performance.now()};SV.drag=svOn()?{id:e.pointerId,x:p[0],y:p[1]}:null;hover=null;return;}   /* 見せきったら、1本指でなぞると回る（SV） */
  if(ORB.on&&(!TS.mode||TS.ph==='idle')&&(PA.ph==='idle'||PA.ph==='on')){drag={mode:'orbit',x:p[0],y:p[1]};hover=null;S.dirty=true;return;}   /* カメラのあいだは1本指で回る（パックは乾くのを待っているあいだも回せる。はがすのはカメラを切ってから） */
  if(HR.ph!=='idle'||SU.ph!=='idle')return;
  if(SU.mode&&!(ORB.on)){hover=null;sstroke={id:e.pointerId,type:pt,x:p[0],y:p[1],hit:sucAim(p[0],p[1],pt)};S.dirty=true;return;}   /* 吸引器：1本指＝当てる・ゆっくり動かす */
  if(HR.mode&&!(ORB.on)){hover=null;hstroke={id:e.pointerId,type:pt,x:p[0],y:p[1],hit:heraAim(p[0],p[1],pt),t0:performance.now(),w0:0,w:0,pr:0,pr0:0,prVar:0};fingerRead(hstroke,e);S.dirty=true;return;}   /* ヘラ：1本指＝すべらせる */
  if(PA.mode||PA.ph!=='idle'){hover=null;paDown(e.pointerId,p[0],p[1]);return;}
  if(TS.mode){hover=null;if(TS.ph==='show'){tisAway();return;}if(TS.ph!=='idle')return;tstroke={id:e.pointerId,type:pt,x:p[0],y:p[1],hit:aimAt(p[0],p[1],pt)};tisBegin();S.dirty=true;return;}
  if(TW.ph==='show'||TW.ph==='away'){if(TW.q){plugs.drop(TW.q);TW.q=null;}TW.ph='idle';TW.lock=false;S.dirty=true;}   /* 抜いた1本を見せているときに押したら、すぐしまって、そのまま次をつまめる */
  const pad=pt!=='mouse'&&AIM.mode==='b';if(pad&&!PAD.has)padHome();
  stroke={id:e.pointerId,type:pt,x:p[0],y:p[1],pad,fx:p[0],fy:p[1],spd:0,mt:S.t,dn:false,st0:0,t0:performance.now(),w0:0,w:0,pr:0,pr0:0,prVar:0};stroke.hit=aimTool(stroke);fingerRead(stroke,e);if(pt!=='mouse')S.fw=[stroke.w0,stroke.w,stroke.pr];hover=null;S.dirty=true;});
canvas.addEventListener('pointermove',e=>{const p=cpt(e);
  if(ptype(e)==='mouse'&&!pts.size&&S.ready&&G.ph==='care'){CT.hov=careAim(p[0],p[1],'mouse');S.dirty=true;}
  if(ptype(e)==='mouse'&&!pts.size&&S.ready&&G.ph==='play'&&!TS.mode&&!ORB.on&&!PA.mode&&PA.ph==='idle'){hover=aimAt(p[0],p[1],'mouse');S.dirty=true;}
  const q=pts.get(e.pointerId);if(!q)return;q[0]=p[0];q[1]=p[1];
  if(showTap&&showTap.id===e.pointerId&&Math.hypot(p[0]-showTap.x,p[1]-showTap.y)>14)showTap=null;
  if(pinch&&pts.size===2&&pinch.sv){const [a,b]=[...pts.values()],d=Math.max(20,Math.hypot(a[0]-b[0],a[1]-b[1])),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(svOn()){svPan(m[0]-pinch.m[0],m[1]-pinch.m[1]);svZoom(m[0],m[1],d/pinch.d);}pinch.d=d;pinch.m=m;return;}   /* 見せ場：2本指でずらす＝動かす、つまむ＝寄る・はなれる（カメラは動かさない） */
  if(pinch&&pts.size===2){const [a,b]=[...pts.values()],d=Math.max(20,Math.hypot(a[0]-b[0],a[1]-b[1])),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];zoomAt(m[0],m[1],d/pinch.d);panPx(m[0]-pinch.m[0],m[1]-pinch.m[1]);   /* 2026-12-03：2本指でなぞる＝ずらす、つまむ＝寄り引き。一度「なぞると回る」にしたが、作者の判断でずらすにもどした（寄ったまま横へずらせないのが気持ち悪い）。回すのは「カメラ」で1本指 */pinch.d=d;pinch.m=m;return;}
  if(SV.drag&&SV.drag.id===e.pointerId&&pts.size===1){if(showTap)return;const dx=p[0]-SV.drag.x,dy=p[1]-SV.drag.y;SV.drag.x=p[0];SV.drag.y=p[1];if(svOn())svTurn(dx,dy);return;}   /* 14px より動いたら（タップでなくなったら）回す。動いた分ははじめから効くように、x・y は押した所から */
  if(drag){const dx=p[0]-drag.x,dy=p[1]-drag.y;drag.x=p[0];drag.y=p[1];if(drag.mode==='svpan'){if(svOn())svPan(dx,dy);}else if(drag.mode==='pan')panPx(dx,dy);else orbit(dx,dy);return;}
  if(CT.st&&CT.st.id===e.pointerId){careMove(e.pointerId,p[0],p[1]);S.dirty=true;return;}
  if(MK.st&&MK.st.id===e.pointerId){mkMove(e.pointerId,p[0],p[1]);S.dirty=true;return;}
  if(PA.st&&PA.st.id===e.pointerId){paMove(e.pointerId,p[0],p[1]);return;}
  if(sstroke&&sstroke.id===e.pointerId){if(Math.hypot(p[0]-sstroke.x,p[1]-sstroke.y)>.35){sstroke.x=p[0];sstroke.y=p[1];const h=sucAim(p[0],p[1],sstroke.type);if(h)sstroke.hit=h;}S.dirty=true;return;}
  if(hstroke&&hstroke.id===e.pointerId){fingerRead(hstroke,e);if(Math.hypot(p[0]-hstroke.x,p[1]-hstroke.y)>.35){hstroke.x=p[0];hstroke.y=p[1];const h=heraAim(p[0],p[1],hstroke.type);if(h)hstroke.hit=h;}S.dirty=true;return;}
  if(tstroke&&tstroke.id===e.pointerId){if(Math.hypot(p[0]-tstroke.x,p[1]-tstroke.y)>.35){tstroke.x=p[0];tstroke.y=p[1];const h=aimAt(p[0],p[1],tstroke.type);if(h)tstroke.hit=h;}S.dirty=true;return;}
  if(stroke&&stroke.id===e.pointerId){fingerRead(stroke,e);
    if(stroke.pad){const dx=p[0]-stroke.fx,dy=p[1]-stroke.fy,dd=Math.hypot(dx,dy);if(dd>.35){stroke.fx=p[0];stroke.fy=p[1];padMove(dx,dy);if(dd>2)stroke.mv=1;const now=S.t;stroke.spd+=(dd/Math.max(.008,now-stroke.mt)-stroke.spd)*.5;stroke.mt=now;stroke.hit=aimTool(stroke);}S.fw=[stroke.w0,stroke.w,stroke.pr];S.dirty=true;return;}
    /* 指の広さが変わっただけ（場所は同じ）のときは、当てている所を動かさない */
    if(Math.hypot(p[0]-stroke.x,p[1]-stroke.y)>.35){stroke.x=p[0];stroke.y=p[1];const h=aimTool(stroke);if(h)stroke.hit=h;}S.fw=[stroke.w0,stroke.w,stroke.pr];S.dirty=true;}});
const up=e=>{if(SV.drag&&SV.drag.id===e.pointerId)SV.drag=null;if(showTap&&showTap.id===e.pointerId){const ok=e.type==='pointerup'&&performance.now()-showTap.t<450&&pts.size===1;showTap=null;if(ok)showClose('tap');}
  if(!pts.has(e.pointerId))return;pts.delete(e.pointerId);if(pts.size<2)pinch=null;if(!pts.size)drag=null;if(stroke&&stroke.id===e.pointerId)strokeKill();if(hstroke&&hstroke.id===e.pointerId)hstroke=null;if(sstroke&&sstroke.id===e.pointerId)sstroke=null;if(tstroke&&tstroke.id===e.pointerId){tstroke=null;tisEnd();}paUp(e.pointerId);careUp(e.pointerId);S.dirty=true;};
canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);
/* 指をはなした知らせ（pointerup・pointercancel）が届かないことがある。記録が残ると、つぎの1本指が2本指あつかいになる（アイメイクで直した不具合。引っ越し一覧の表0）。
   新しく最初の1本が置かれたとき・指のつかまえが外れたとき・画面を離れたときに、残った記録と、押しかけを捨てる */
function resetPts(){showTap=null;SV.drag=null;strokeKill();pts.clear();pinch=null;drag=null;S.dirty=true;}
canvas.addEventListener('lostpointercapture',e=>{if(pts.has(e.pointerId))up(e);});
window.addEventListener('blur',()=>{if(pts.size)resetPts();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(pts.size)resetPts();sndStop();}});
canvas.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){hover=null;CT.hov=null;S.dirty=true;}});
canvas.addEventListener('wheel',e=>{e.preventDefault();const p=cpt(e);if(svOn()){svZoom(p[0],p[1],Math.exp(-e.deltaY*.0016));return;}zoomAt(p[0],p[1],Math.exp(-e.deltaY*.0016));},{passive:false});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
for(const ev of ['gesturestart','gesturechange'])document.addEventListener(ev,e=>e.preventDefault(),{passive:false});

/* ===== 画面の部品 ===== */
/* 2026-12-03 作者の判断：遊んでいるあいだの文字（「途中で折れた」・案内・数えた数）は、一切出さない。数は、こまかく を開いたときの小さい字にだけ出す */
function coach(){}
function ui(){stats();cntUI();}
/* 見た目の強さ：all（まとめて）を動かすと、色の濃さ・大きさ・皮脂の量がいっしょに動く。こまかく、で1つずつ */
function applyLook(){if(PU)PU.uNR.value=nrVal();if(plugs&&plugs.setDeep)plugs.setDeep(Math.pow(2,(lk5(S.look.dp)-.5)*2));const L=S.look;if(plugs){plugs.setLook(lerp(.6,1.3,L.size),lerp(.8,1.15,L.size),L.col,L.oil);plugs.setTint(L.tint,L.opa);}if(skin){skin.U.uRough.value=lerp(1.04,.8,L.oil);skin.U.uPoreK.value=lerp(1.05,1.4,L.oil);}
  for(const k of ['all','col','size','oil','tint','opa','dens']){const i=$('#lk_'+k);if(i){i.value=Math.round(L[k]*100);const o=$('#lv_'+k);if(o)o.textContent=Math.round(L[k]*100);}}S.dirty=true;}
for(const k of ['all','col','size','oil','tint','opa']){const i=$('#lk_'+k);i.addEventListener('input',()=>{const v=i.value/100;if(k==='all'){S.look.all=S.look.col=S.look.size=S.look.oil=v;}else S.look[k]=v;applyLook();store.set('kakusen_look5',S.look);});}
for(const b of document.querySelectorAll('#views button'))b.addEventListener('click',()=>setView(b.dataset.v));
/* 段階3のつまみ（2026-12-08）：肌（赤ら鼻・テカリ）はすぐ、角栓（黒さ・長さ・硬さ・新しい種類）は毛穴の密度と同じで、遊びはじめたあとは つめなおす・次にはじめたときから */
function tnUI(){for(const k of ['nr','shine','dirt','len','hrd','dp','nk','hair']){const v=Math.round(lk5(S.look[k])*100),i=$('#lk_'+k),o=$('#lv_'+k);if(i)i.value=v;if(o)o.textContent=v;}}
let shineT=0;function rebake(){if(!skin||!geo)return;try{skinTex=skin.bake(HEADW,geo,P.H.meta,skinTex,bakeOver());skin.use(skinTex);S.dirty=true;}catch(e){console.warn('テカリ',e);}}
function nrSync(){if(nrUse()&&mesh&&!mesh.material.__nr){mesh.material.__nr=1;mesh.material.needsUpdate=true;}applyLook();S.dirty=true;}
for(const k of ['nr','shine','dirt','len','hrd','dp','nk','hair']){const i=$('#lk_'+k);if(!i)continue;i.addEventListener('input',()=>{$('#lv_'+k).textContent=i.value;if(k==='nr'){S.look.nr=i.value/100;nrSync();}if(k==='dp'){S.look.dp=i.value/100;applyLook();}});
  i.addEventListener('change',()=>{S.look[k]=i.value/100;store.set('kakusen_look5',S.look);track('tune_set',{game_id:'hanakakusen',k,v:+i.value,who:WHO});
    if(k==='shine'){clearTimeout(shineT);shineT=setTimeout(rebake,60);}else if(k==='nr')nrSync();else if(k==='dp')applyLook();
    else if(plugs){if(G.worked){G.densPend=1;$('#densNote').hidden=false;}else if(TS.ph==='idle'&&PA.ph==='idle')makePlugs();}});}
onPress($('#tnReset'),()=>{const pl=['dirt','len','hrd','nk','hair'].some(k=>Math.abs(lk5(S.look[k])-.5)>.004),sh=Math.abs(lk5(S.look.shine)-.5)>.004;for(const k of ['nr','shine','dirt','len','hrd','dp','nk','hair'])S.look[k]=.5;store.set('kakusen_look5',S.look);tnUI();nrSync();if(sh)rebake();
  if(pl&&plugs){if(G.worked){G.densPend=1;$('#densNote').hidden=false;}else if(TS.ph==='idle'&&PA.ph==='idle')makePlugs();}track('tune_reset',{game_id:'hanakakusen',who:WHO});});
tnUI();
{const i=$('#lk_dens');i.addEventListener('input',()=>{$('#lv_dens').textContent=i.value;});i.addEventListener('change',()=>{S.look.dens=i.value/100;store.set('kakusen_look5',S.look);if(!plugs)return;
  /* 2026-12-03 ご意見箱「半分くらいとった所で調整をいじったら最初からになった」：遊びはじめたあと（G.worked）は作り直さず、つめなおす・次にはじめたときに作り直す */
  if(G.worked){G.densPend=1;$('#densNote').hidden=false;}else if(TS.ph==='idle'&&PA.ph==='idle')makePlugs();});}
/* 道具の持ちかえ（右上の #swap）。2026-12-03 アップデートで道具が3つ（プッシャー・ピンセット・ウェットティッシュ）になったので、
   札を押すと3つの札が横に並び（#toolMenu）、えらんだものに持ちかえる（順ぐりに回すと、ほしい道具まで2回押すことがあるため）。
   手前の札＝いま持っている道具、奥の札＝その前に持っていた道具 */
const toolNow=()=>TS.mode&&TS.ph!=='away'?'wipe':TW.mode?'tw':PA.mode?'pack':HR.mode?'hera':SU.mode?'suc':'push';let toolPrev='wipe';
function menuSet(on){const m=$('#toolMenu');if(!m)return;m.hidden=!on;$('#swap').setAttribute('aria-expanded',on?'true':'false');if(on)for(const b of m.querySelectorAll('button'))b.classList.toggle('on',b.dataset.t===toolNow());}
function toolSwap(){if(!plugs||!tis)return;if(paOn()){menuSet(false);return;}if(PA.ph==='show')paAway();if(TW.ph==='show')twAway();if(HR.ph==='show'||HR.ph==='fly')heraAway();if(SU.ph==='show'||SU.ph==='fly')sucAway();if(TS.ph==='show'||TS.ph==='fly'){tisAway();toolUI();}menuSet($('#toolMenu').hidden);}
function setTool(t){menuSet(false);if(ORB.on)orbSet(0);if(!plugs||!tis)return;const from=toolNow();if(t===from)return;if(TS.ph==='wipe'||paOn())return;
  if(PA.ph==='show'||PA.ph==='away'){if(PA.ph==='show')paAway();PA.keep=t==='pack';PA.mode=false;}else PA.mode=t==='pack';
  stroke=null;hover=null;PR.has=false;PR.g=0;PUSH.k=0;sndStop();
  /* ヘラ：持つ・はなすとき、肌の沈みをもどす。持つときは、プッシャーをしまう（ヘラのあいだは pressStep を回さないため） */
  hstroke=null;if(HR.ph==='show'||HR.ph==='fly')heraAway();if(from==='hera'||t==='hera'){HR.live=false;HR.a=HR.v=0;HR.dr.set(0,0,0);HR.has=false;HR.show=0;HR.P=0;HR.E=0;HR.gt=0;heraHide();PR.a=PR.v=0;PR.live=false;PR.show=0;PR.dr.set(0,0,0);if(pusher)pusher.g.visible=false;if(AO.mesh)AO.mesh.visible=false;tentOff();}
  /* 吸引器：持つ・はなすとき、肌のふくらみをもどす。持つときは、プッシャーをしまう */
  if(from==='suc'||t==='suc'){sucKill();PR.a=PR.v=0;PR.live=false;PR.show=0;PR.dr.set(0,0,0);if(pusher)pusher.g.visible=false;if(AO.mesh)AO.mesh.visible=false;tentOff();}
  HR.mode=t==='hera';SU.mode=t==='suc';
  if(from==='tw'||t!=='tw')twReset();
  if(TS.ph==='show'||TS.ph==='fly'){tisAway();TS.keep=t==='wipe';}else if(TS.ph==='away')TS.keep=t==='wipe';else TS.mode=t==='wipe';
  if(t==='pack'&&!(PA.ph==='show'||PA.ph==='away'))PA.mode=true;
  TW.mode=t==='tw';orbSet(0);toolPrev=from;toolUI(true);pkIdleSync();heraUI();track('tool_swap',{to:t==='tw'?'tweezer':t,from:from==='tw'?'tweezer':from});S.dirty=true;}
function toolUI(spin){const sw=$('#swap');if(!sw)return;const now=toolNow(),bk=toolPrev!==now?toolPrev:(now==='push'?'tw':'push');
  for(const t of sw.querySelectorAll('.tl')){t.classList.toggle('fr',t.dataset.t===now);t.classList.toggle('bk',t.dataset.t===bk);}if(spin)sw.classList.toggle('turn');}
$('#swap').addEventListener('click',toolSwap);
for(const b of document.querySelectorAll('#toolMenu button'))b.addEventListener('click',()=>setTool(b.dataset.t));
['pointerdown','pointermove','pointerup','touchstart','touchmove'].forEach(ev=>{$('#swap').addEventListener(ev,e=>e.stopPropagation(),{passive:true});$('#toolMenu').addEventListener(ev,e=>e.stopPropagation(),{passive:true});});
document.addEventListener('pointerdown',()=>menuSet(false));
/* 道具の出し方（調整の中。指のときだけ出す） */
/* 音の種類（いつもの｜新しい）。ヘラの取れやすさ・振動のときの取れやすさ（2026-12-05 夜から本番でも、遊ぶ人がえらべる） */
sndKindUI();for(const b of document.querySelectorAll('#sndRow button'))b.addEventListener('click',()=>setSnd(b.dataset.snd==='new'));
/* 吸引器の強さ（段4） */
{const bs=[...document.querySelectorAll('#spRow button,#suPw button')];const sync=()=>{for(const b of bs)b.classList.toggle('on',+b.dataset.sp===SU_PW);};sync();for(const b of bs)b.addEventListener('click',()=>{SU_PW=+b.dataset.sp;store.set('kakusen_suc_pw2',SU_PW);sync();SU.stuck=0;track('suc_power',{p:SU_PW,where:b.closest('#suPw')?'box':'fine'});});}
{const gr=document.getElementById('hgRow'),vr=document.getElementById('hvgRow'),nt=document.getElementById('hgNote');if(gr){gr.hidden=false;vr.hidden=false;nt.hidden=false;
  const sync=()=>{for(const b of gr.querySelectorAll('button'))b.classList.toggle('on',+b.dataset.hg===HR_G);for(const b of vr.querySelectorAll('button'))b.classList.toggle('on',+b.dataset.hvg===HR_VG);};sync();
  for(const b of gr.querySelectorAll('button'))b.addEventListener('click',()=>{HR_G=+b.dataset.hg;store.set('kakusen_hera_gate3',HR_G);sync();track('hera_gate',{g:HR_G});});
  for(const b of vr.querySelectorAll('button'))b.addEventListener('click',()=>{HR_VG=+b.dataset.hvg;store.set('kakusen_hera_vg',HR_VG);sync();track('hera_vg',{g:HR_VG});});}}
for(const b of document.querySelectorAll('#liteRow button')){b.classList.toggle('on',(b.dataset.lite==='1')===LITE);b.addEventListener('click',()=>{const v=b.dataset.lite==='1'?1:0;if((v===1)===LITE)return;store.set('kakusen_lite',v);track('lite_set',{on:v});setTimeout(()=>location.reload(),60);});}
{const i=$('#lk_off');if(i){const sh=()=>{i.value=AIMK;$('#lv_off').textContent=AIMK;};sh();i.addEventListener('input',()=>{AIMK=clamp(Math.round(+i.value),0,100);store.set('kakusen_off',AIMK);sh();S.dirty=true;});i.addEventListener('change',()=>track('tool_off',{off:AIMK}));}}
if(DEV)document.documentElement.classList.add('dev');{const c=$('#cnt');if(c)c.addEventListener('animationend',()=>c.classList.remove('lng'));}   /* 開発用の数字（#stat）は確認用の画面だけ */
for(const b of document.querySelectorAll('#cntRow button'))b.addEventListener('click',()=>{const v=b.dataset.cnt==='1';if(v===CNT_ON)return;cntSet(v);track('cnt_set',{on:v?1:0});});cntSet(CNT_ON);
for(const b of document.querySelectorAll('#aimRow button'))b.addEventListener('click',()=>{aimSet(b.dataset.aim);PAD.has=false;track('aim_mode',{mode:AIM.mode});});aimSet(AIM.mode);
if(touch)document.body.classList.add('touch');
{const r=$('#obRow');if(r&&LOCAL){r.hidden=false;const sync=()=>{for(const b of r.querySelectorAll('button'))b.classList.toggle('on',+b.dataset.ob===OB);};sync();
  for(const b of r.querySelectorAll('button'))b.addEventListener('click',()=>{OB=+b.dataset.ob;store.set('kakusen_offbase',OB);sync();S.dirty=true;});}}   /* 道具の位置の初期値（確認用の画面だけ） */
let rsArm=0;onPress($('#redo'),()=>{if(!plugs)return;if(S.t>rsArm){rsArm=S.t+2.5;$('#redo').textContent='もう一度押す';return;}rsArm=0;$('#redo').textContent='つめなおす';paKill();heraKill();if(G.densPend)densApply();else plugs.reset();ui();S.dirty=true;});
function doneLbl(a){const b=$('#done');if(!b)return;b.classList.toggle('arm',!!a);const t=b.querySelector('.bl');if(t)t.textContent=a?'もう一度押す':'ケアへ';}
const sndUI=()=>{{const b=$('#snd'),t=b.querySelector('.bl');if(t)t.textContent=sndOn()?'音あり':'音なし';b.classList.toggle('off',!sndOn());}const i=$('#lk_vol');if(i){i.value=VOL;$('#lv_vol').textContent=VOL;}};
$('#snd').addEventListener('click',()=>{S.sound=sndOn()?0:1;if(S.sound&&!VOL){VOL=100;store.set('kakusen_vol',VOL);}store.set('kakusen_sound',S.sound);if(S.sound){if(AU.ctx)audioRebuild('btn');else audioOn();}else sndStop();volApply();sndUI();});
/* 音の大きさ（調整の中）。動かすと、音なしのときでも音ありにもどる。0 にすると音なし */
{const i=$('#lk_vol');if(i){i.addEventListener('input',()=>{VOL=clamp(Math.round(+i.value),0,150);store.set('kakusen_vol',VOL);if(VOL>0&&!S.sound){S.sound=1;store.set('kakusen_sound',1);}if(!sndOn())sndStop();audioOn();audioWake();volApply();sndUI();});
  i.addEventListener('change',()=>{track('sound_vol',{vol:VOL});sndTick(1);});}}
sndUI();
function fit(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;const pr=renderer.getPixelRatio();if(canvas.width!==Math.round(w*pr)||canvas.height!==Math.round(h*pr))renderer.setSize(w,h,false);const pn=$('#panel');PANEL=pn?(document.body.classList.contains('fold')&&G.ph==='play'?0:pn.offsetHeight):150;S.dirty=true;}
/* 2026-12-03 ご意見箱「顔が動いたあと固定され、その後動かない。取れない部分ができる」：前は、ピンセット・ティッシュのときにカメラを押すとプッシャーに持ちかわり、
   ピンセットにもどすとカメラが切れたので、ピンセット・ティッシュでは顔を回せなかった。いまはカメラを押しても道具はそのまま。道具をえらぶとカメラは切れる */
$('#shX').addEventListener('click',e=>{e.stopPropagation();showClose('button');});
/* ヘラの札（右上）：ふつう｜振動、見る */
for(const b of document.querySelectorAll('#hrMode button'))b.addEventListener('click',e=>{e.stopPropagation();heraVib(b.dataset.v==='1');});
{for(const [id,f] of [['#hrWipe',heraWipe],['#shWipe',heraWipe]]){const b=$(id);if(b)['pointerdown','pointerup'].forEach(ev=>b.addEventListener(ev,e=>e.stopPropagation()));if(b)b.addEventListener('click',e=>{e.stopPropagation();f();});}}
tboxSet(TBOX);for(const id of ['#suTog','#hrTog']){const b=$(id);if(b)b.addEventListener('click',e=>{e.stopPropagation();tboxSet(!TBOX,id==='#suTog'?'suc':'hera');});}
{const b=$('#suSee');if(b)b.addEventListener('click',e=>{e.stopPropagation();sucSee();});}
{for(const id of ['#suOut','#shOut']){const b=$(id);if(b){['pointerdown','pointerup'].forEach(ev=>b.addEventListener(ev,e=>e.stopPropagation()));b.addEventListener('click',e=>{e.stopPropagation();sucOut();});}}const x=$('#suBox');if(x)['pointerdown','pointermove','pointerup','touchstart'].forEach(ev=>x.addEventListener(ev,e=>e.stopPropagation()));}
{const b=$('#hrSee');if(b)b.addEventListener('click',e=>{e.stopPropagation();heraSee();});const x=$('#hrBox');if(x)['pointerdown','pointermove','pointerup','touchstart','touchmove'].forEach(ev=>x.addEventListener(ev,e=>e.stopPropagation(),{passive:true}));}
$('#camBtn').addEventListener('click',()=>{$('#orb').click();track('cam_btn',{on:ORB.on?1:0});});
$('#orb').addEventListener('click',()=>{orbSet(!ORB.on);if(ORB.on&&TW.mode)twReset();if(ORB.on){hstroke=null;sstroke=null;if(SU.ph==='show'||SU.ph==='fly')sucAway();if(HR.ph==='show'||HR.ph==='fly')heraAway();}if(ORB.on&&PA.ph==='show')paAway();if(ORB.on&&(TS.ph==='show'||TS.ph==='fly')){tisAway();toolUI();}});
addEventListener('resize',fit);/* 設定（2026-12-08、作者の OK：帯は 設定・ケアへ・音 の3つ、設定は 道具／見た目／肌と角栓／音／表示 のまとまり。中身のつまみ・覚え方は前の「調整」のまま） */
const SETG=['tool','look','skin','snd','view'];let setG=store.get('kakusen_set_g','tool');if(!SETG.includes(setG))setG='tool';
function setTab(g,ui){if(!SETG.includes(g))return;setG=g;const b=$('#fineBox');b.dataset.g=g;for(const x of document.querySelectorAll('#setTabs button')){const on=x.dataset.g===g;x.classList.toggle('on',on);x.setAttribute('aria-selected',on?'true':'false');}const bd=$('#setBody');if(bd)bd.scrollTop=0;if(ui){store.set('kakusen_set_g',g);track('set_tab',{game_id:'hanakakusen',g,who:WHO});}}
function fineSet(open,how){const b=$('#fineBox');if(b.hidden===!open)return;b.hidden=!open;$('#fine').classList.toggle('on',open);document.body.classList.toggle('fine',open);if(open){setTab(setG);track('set_open',{game_id:'hanakakusen',g:setG,how:how||'band',who:WHO});}fit();}
setTab(setG);for(const x of document.querySelectorAll('#setTabs button'))x.addEventListener('click',()=>setTab(x.dataset.g,1));
$('#fine').addEventListener('click',()=>fineSet($('#fineBox').hidden,'band'));$('#setX').addEventListener('click',()=>fineSet(false));


/* ===== ゲームの流れ（技術試作6、2026-12-03 作者の「ゲームの形にする」から）=====
   タイトル → 蒸しタオル（あたためると角栓がやわらかくなり、押し出しやすい） → 押す・ふきとる（いままでどおり） → 仕上げる（2回押し） → 結果画像
   遊んでいるあいだ、顔の上に文字は出さない（下の板のボタンだけ） */
/* ことば（i18n.js。読めなければ日本語） */
const HK=window.HK||null,HKL=HK?HK.lang:'ja',TT=s=>HK?HK.t(s):s,TL=HKL==='th';
const NAME='鼻の角栓除去',TAG='#鼻の角栓除去',SITE='https://oichikonnyaku.com/hanakakusen/',QUOTE_POST='https://x.com/oichi_konnyaku/status/2128448325892612219';   /* 告知ポスト（2026-12-03 20時）。結果のポストはこの引用になる */
const G={ph:'',t0:0,sec:0,before:null,after:null,tisShot:null,tisN:-1,doneArm:0,steamK:0};
/* GA4（本番のドメインでだけ送る。送る先は index.html の window.track）。game_id は URL と同じ hanakakusen */
const track=(n,p)=>{try{window.track&&window.track(n,Object.assign({game_id:'hanakakusen',lang:HKL},p||{}));}catch(e){}};
let tries=store.get('kakusen_tries',0)|0;
const lookP=()=>({look:Math.round(S.look.all*100),dens:Math.round(S.look.dens*100),who:WHO});
function setPh(ph){G.ph=ph;document.body.dataset.ph=ph;S.dirty=true;pkIdleSync();}
/* 下の帯をたたむ（右上の小さなつまみ）。たたむと顔が画面のまんなかに来る。蒸しタオルのあいだは、たたまない */
function foldSet(on,quiet){on=!!on;const B=document.body;if(B.classList.contains('fold')===on)return;B.classList.toggle('fold',on);const b=$('#fold');b.setAttribute('aria-expanded',on?'false':'true');b.setAttribute('aria-label',on?'帯を開く':'帯をたたむ');if(on){foldSet.pp=PANEL;fit();}else{PANEL=foldSet.pp==null?PANEL:foldSet.pp;S.dirty=true;}if(!quiet)track('panel_fold',{on:on?1:0});}
$('#fold').addEventListener('click',()=>foldSet(!document.body.classList.contains('fold')));
/* 鼻のまんなかと向き（毛穴の平均） */
function noseC(){const c=new THREE.Vector3(),n=new THREE.Vector3();let k=0;for(const p of plugs.pores){if(p.zone==='acne'||p.zone==='cheek'||p.zone==='fore'||p.zone==='chin'||p.zone==='jaw')continue;c.x+=p.x;c.y+=p.y;c.z+=p.z;n.x+=p.nx;n.y+=p.ny;n.z+=p.nz;k++;}if(!k)k=1;c.divideScalar(k);n.normalize();return {c,n};}
/* --- 蒸しタオル --- */
const ST_MIN=2.5,ST_FULL=5;   /* 秒：とれるようになるまで／いちばんやわらかくなるまで */
const ST={on:false,t:0,ph:'',k:0,c:new THREE.Vector3(),n:new THREE.Vector3(),q:new THREE.Quaternion(),pts:null,P:[],emit:0};
function steamInit(){const N=70,g=new THREE.BufferGeometry(),pos=new Float32Array(N*3),col=new Float32Array(N*4);g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(col,4));
  const cv=document.createElement('canvas');cv.width=cv.height=64;const x=cv.getContext('2d'),gr=x.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(.5,'rgba(255,255,255,.35)');gr.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=gr;x.fillRect(0,0,64,64);
  const m=new THREE.PointsMaterial({size:.016,map:new THREE.CanvasTexture(cv),vertexColors:true,transparent:true,depthWrite:false,sizeAttenuation:true});
  ST.pts=new THREE.Points(g,m);ST.pts.frustumCulled=false;ST.pts.renderOrder=6;ST.pts.visible=false;scene.add(ST.pts);for(let i=0;i<N;i++)ST.P.push({life:0,x:0,y:0,z:0,vx:0,vy:0,vz:0,L:1});}
function densApply(){G.densPend=0;$('#densNote').hidden=true;makePlugs();}
function startSteam(){G.worked=0;if(G.densPend)densApply();setView('front');camTo=null;V.yaw=0;V.pitch=0;V.span=VIEWS.front[2];V.zoom=1;V.tgt.copy(NOSE);place();
  freeCv(G.before);G.before=shoot();setPh('steam');const f=noseC();ST.c.copy(f.c);ST.n.copy(f.n);
  const t=new THREE.Vector3(1,0,0).addScaledVector(ST.n,-ST.n.x).normalize(),b=new THREE.Vector3().crossVectors(ST.n,t);
  TB.hi=.03;TB.lo=-.03;tisPrep(ST.c,t,b,ST.n,.05);towel.drape(tisH).shape(0);TB.hi=.012;TB.lo=-.02;_tm.makeBasis(t,b,ST.n);ST.q.setFromRotationMatrix(_tm);towel.g.quaternion.copy(ST.q);towel.g.scale.setScalar(1);
  ST.on=true;ST.t=0;ST.ph='in';ST.k=0;ST.emit=0;towel.g.visible=true;ST.pts.visible=true;for(const p of ST.P)p.life=0;$('#towelOff').classList.remove('on');$('#sfill').style.width='0';}
function towelOff(){if(!ST.on||ST.ph==='off')return;G.steamK=Math.min(1,ST.t/ST_FULL);ST.ph='off';ST.k=0;
  /* あたためた分だけ、角栓がやわらかく（押し出しやすく）、肌が少し赤らむ */
  for(const p of plugs.pores){const q=p.plug;if(q)q.hard*=1-.45*G.steamK;p.red=Math.min(1,p.red+.18*G.steamK);}plugs.upload();}
function steamStep(dt){if(!ST.on)return false;ST.t+=dt;ST.k+=dt;const g=towel.g;
  if(ST.ph==='in'){const e=ss(0,1,ST.k/.45);g.position.copy(ST.c).addScaledVector(ST.n,.03*(1-e));if(ST.k>=.45)ST.ph='on';}
  else if(ST.ph==='on'){g.position.copy(ST.c);const f=Math.min(1,ST.t/ST_FULL);$('#sfill').style.width=(f*100).toFixed(1)+'%';$('#towelOff').classList.toggle('on',ST.t>ST_MIN);}
  else if(ST.ph==='off'){const e=ss(0,1,ST.k/.5);g.position.copy(ST.c).addScaledVector(ST.n,.05*e).addScaledVector(_ty,.06*e*e);
    if(ST.k>=.5){g.visible=false;ST.on=false;ST.pts.visible=false;setPh('play');G.t0=S.t;}}
  /* 湯気：タオルの上から、ゆらゆら立ちのぼって消える */
  const pa=ST.pts.geometry.attributes.position,ca=ST.pts.geometry.attributes.color;ST.emit+=dt*(ST.ph==='off'?6:22);
  for(let i=0;i<ST.P.length;i++){const p=ST.P[i];
    if(p.life<=0&&ST.emit>=1&&ST.ph!=='off'){ST.emit-=1;_tv.set((Math.random()-.5)*towel.W*.8,(Math.random()-.5)*towel.H*.7,0);const h=towel.hAt(_tv.x,_tv.y);_tv.z=h+.002;g.localToWorld(_tv);
      p.x=_tv.x;p.y=_tv.y;p.z=_tv.z;p.vx=(Math.random()-.5)*.004+ST.n.x*.006;p.vy=.012+Math.random()*.008;p.vz=ST.n.z*.006;p.L=1.6+Math.random()*1.2;p.life=p.L;}
    if(p.life>0){p.life-=dt;p.x+=p.vx*dt+Math.sin(S.t*2+i)*.0015*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;}
    const a=p.life>0?Math.sin(Math.PI*(1-p.life/p.L))*.3:0;pa.setXYZ(i,p.x,p.y,p.z);ca.setXYZW(i,1,1,1,a);}
  pa.needsUpdate=true;ca.needsUpdate=true;return true;}
$('#towelOff').addEventListener('click',()=>{if(ST.on&&ST.t>ST_MIN)towelOff();});
/* --- 写真（まえ・あと）：鼻を正面から、いつも同じ写し方で。道具・ティッシュは写さない --- */
/* 使い終わった絵（canvas）を、すぐ手放す（2026-12-06、ご意見箱「長くやると固まる」から）。iPhone の Safari は canvas の中身のメモリを、ページが捨てても
   すぐには返さず、ぜんぶで決まった量をこえると描けなくなる。大きさを 0 にすると、その場で返る。差しかえる前の写真・アルバムに残したあとの切りぬき */
function freeCv(c){try{if(c&&c.getContext&&c.width){c.width=0;c.height=0;}}catch(e){}}
function shoot(){const w=540,h=400,pc=new THREE.PerspectiveCamera(12,w/h,.05,6),f=plugs?noseC():{c:NOSE},tg=f.c.clone(),D=(.034/2)/Math.tan(6*Math.PI/180);
  pc.position.set(tg.x,tg.y+.003,tg.z+D);pc.lookAt(tg);pc.updateMatrixWorld();
  const hid=[pusher&&pusher.g,AO.mesh,tis&&tis.g,towel&&towel.g,ST.pts,pack&&pack.g,cotton&&cotton.g,tweez&&tweez.g,lotion&&lotion.g,lotion&&lotion.stream,mask&&mask.g,hera&&hera.g,hera&&hera.mist,suc&&suc.g].filter(Boolean).map(o=>[o,o.visible]);for(const [o] of hid)o.visible=false;
  rig.position.copy(tg);rig.quaternion.copy(pc.quaternion);rig.updateMatrixWorld(true);LDIR.value.copy(key.position).normalize().applyQuaternion(pc.quaternion);renderer.shadowMap.needsUpdate=true;
  const pr=renderer.getPixelRatio(),sz=renderer.getSize(new THREE.Vector2());renderer.setPixelRatio(1);renderer.setSize(w,h,false);renderer.render(scene,pc);
  const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(renderer.domElement,0,0,w,h);
  renderer.setPixelRatio(pr);renderer.setSize(sz.x,sz.y,false);for(const [o,v] of hid)o.visible=v;place();renderer.shadowMap.needsUpdate=true;S.vsig='';S.dirty=true;return c;}
/* ティッシュを見せているときの絵を、いちばん多くとれた1枚だけ残す（描いた直後に画面から切りぬく） */
function tisShotGrab(){if(!tis||TS.ph!=='show'||TS.shot||TS.k<.15)return;TS.shot=1;if(tis.got.length<G.tisN)return;
  const cv=renderer.domElement,W=cv.width,H=cv.height;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;tis.g.updateMatrixWorld();
  for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){_tv.set(a*tis.W/2,b*tis.H/2,0);tis.g.localToWorld(_tv);_tv.project(cam);const px=(_tv.x+1)/2*W,py=(1-_tv.y)/2*H;x0=Math.min(x0,px);x1=Math.max(x1,px);y0=Math.min(y0,py);y1=Math.max(y1,py);}
  const cx=(x0+x1)/2,cy=(y0+y1)/2,S2=Math.max(x1-x0,y1-y0)*1.04,c=document.createElement('canvas');c.width=c.height=540;
  c.getContext('2d').drawImage(cv,cx-S2/2,cy-S2/2,S2,S2,0,0,540,540);freeCv(G.tisShot);G.tisShot=c;G.tisN=tis.got.length;}
/* 見返せるアルバム（2026-12-05）：見せるたびに、その絵を1枚スマホに残す（album.js。何も取れていないティッシュ・パックは残さない）。描いた直後に画面から正方形に切りぬく */
function cropOf(g,W2,H2,pad,N){const cv=renderer.domElement,W=cv.width,H=cv.height;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;g.updateMatrixWorld();
  for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,1]]){_tv.set(a*W2/2,b*H2/2,0);g.localToWorld(_tv);_tv.project(cam);const px=(_tv.x+1)/2*W,py=(1-_tv.y)/2*H;x0=Math.min(x0,px);x1=Math.max(x1,px);y0=Math.min(y0,py);y1=Math.max(y1,py);}
  /* 正方形が画面からはみ出す所（たてに長いパックの左右など）は黒くなるので、先に地の色でぬって、画面にある所だけ写す */
  const S2=Math.max(x1-x0,y1-y0)*pad,cx=(x0+x1)/2,cy=(y0+y1)/2,c=document.createElement('canvas');c.width=c.height=N;const x=c.getContext('2d');x.fillStyle='#d9d3ca';x.fillRect(0,0,N,N);
  const sx=Math.max(0,cx-S2/2),sy=Math.max(0,cy-S2/2),ex=Math.min(W,cx+S2/2),ey=Math.min(H,cy+S2/2),k=N/S2;if(ex>sx&&ey>sy)x.drawImage(cv,sx,sy,ex-sx,ey-sy,(sx-(cx-S2/2))*k,(sy-(cy-S2/2))*k,(ex-sx)*k,(ey-sy)*k);return c;}
function albumGrab(){try{
  if(tis&&TS.ph==='show'&&!TS.alb&&TS.k>=.15){TS.alb=1;if(tis.got.length)albumAdd(cropOf(tis.g,tis.W,tis.H,1.06,480),{k:'wipe',who:WHO});}
  if(pack&&PA.ph==='show'&&!PA.alb&&PA.k>=.35){PA.alb=1;if(PA.spikes.length)albumAdd(cropOf(pack.g,pack.W,pack.H,1.08,480),{k:'pack',who:WHO});}}catch(e){}}
/* --- 仕上げる → 結果 --- */
/* お客さまをえらぶ：スマホに覚えて読みこみ直す（URL の who は外す） */
document.querySelectorAll('#who button').forEach(b=>{b.classList.toggle('on',b.dataset.w===WHO);b.addEventListener('click',()=>{const w=b.dataset.w;if(w===WHO||!WHOS.includes(w))return;
  store.set('kakusen_who',w);track('who_pick',{game_id:'hanakakusen',who:w,from:WHO});
  try{const u=new URL(location.href),h=new URLSearchParams(u.hash.slice(1));u.searchParams.delete('who');h.delete('who');u.hash=h.toString();busy.classList.add('on');history.replaceState(null,'',u.toString());}catch(e){}location.reload();});});
$('#go').addEventListener('click',()=>{audioOn();startSteam();tries++;store.set('kakusen_tries',tries);track('game_start',Object.assign({tries,gpu:GPU,lite:LITE?1:0},lookP()));});
/* ボタンを押す（2026-12-06、ご意見箱「iPhone の Safari で『仕上げる』を押しても仕上げに行けない」2人から）。
   「仕上げる」は2回押す。iPhone の Safari は、続けてすばやく2回たたくと2回目の click を出さないことがある（ダブルタップのあつかい）。指で押したときは、
   その場ではなした（pointerup、24px まで）ことで押したことにし、あとから来る click（800ms 以内）は数えない。マウス・キーボードは今までどおり click */
function onPress(el,fn){if(!el)return;let pd=null,last=0;
  el.addEventListener('pointerdown',e=>{pd=e.pointerType==='mouse'?null:{id:e.pointerId,x:e.clientX,y:e.clientY};});
  el.addEventListener('pointercancel',()=>{pd=null;});
  el.addEventListener('pointerup',e=>{const d=pd;pd=null;if(!d||d.id!==e.pointerId||Math.hypot(e.clientX-d.x,e.clientY-d.y)>24)return;last=performance.now();fn(e);});
  el.addEventListener('click',e=>{if(performance.now()-last<800)return;fn(e);});}
onPress($('#done'),()=>{if(G.ph!=='play')return;if(!G.doneArm){G.doneArm=S.t+2.5;doneLbl(1);return;}G.doneArm=0;doneLbl(0);
  try{careStart();}catch(err){try{track('care_fail',{msg:String(err&&err.message||err).slice(0,90)});}catch(e2){}console.warn('仕上げ',err);try{finish();}catch(e3){}}});   /* 仕上げの準備でつまずいても、止まらずに結果へ（つまずいた所は GA4 の care_fail と js_error に） */   /* 2026-12-04：結果の前に、仕上げの引きしめの段 */
/* 道具をぜんぶしまう（仕上げの引きしめに入るとき・結果へ行くとき） */
function toolsOff(){svReset();if(TS.ph!=='idle'||TS.mode){tstroke=null;tis.g.visible=false;tis.clear();TS.ph='idle';TS.mode=false;toolUI();}if(PA.ph==='show'||PA.ph==='away')paClear();else paKill();PA.mode=false;PA.keep=false;twReset();TW.mode=false;TWZ.k=0;heraKill();HR.mode=false;sucKill();SU.mode=false;heraUI();menuSet(false);toolUI();
  stroke=null;hover=null;PR.has=false;PR.g=0;PUSH.k=0;if(pusher)pusher.g.visible=false;if(AO.mesh)AO.mesh.visible=false;sndStop();}
/* 結果へ（引きしめのあと。確かめ用に、遊んでいる途中から直接よんでもよい） */
function finish(){const care=G.ph==='care';toolsOff();document.body.classList.remove('cdone');if(!care)G.sec=S.t-G.t0;
  G.fin=[];if(care){if(CT.user)G.fin.push('化粧水');if(MK.done||(MK.ph!=='idle'&&MK.t>3))G.fin.push('シートマスク');}   /* 結果画像の「仕上げ」：使ったものだけ */
  mkClear();if(LO.t>=0){LO.t=-1;lotion.show(0);}
  if(CT.on){CT.on=false;CT.st=null;CT.hov=null;cotton.setVis(0);tentOff();renderer.toneMappingExposure=1.06;WET.U.uSwK.value=0;}G.care=plugs.cooled();
  freeCv(G.after);G.after=shoot();setPh('end');drawCert().catch(e=>{console.warn('結果の絵',e);});
  {const r=stat();track('game_finish',Object.assign({out:r.out,wiped:r.wiped,broke:r.broke,left:r.left,all:r.all,sec:Math.round(r.sec),steam:Math.round(G.steamK*100),tries,tw:r.tw,long:r.mm,pack:r.pkAll,pack_out:r.pk,sheets:r.sheets,hera:r.hr,suc:r.su,suc_show:SU.shown,suc_out:SU.outN,suc_pw:SU_PW,hera_vib:HR.vibUsed?1:0,hera_show:HR.shown,snd:SNEW?'new':'old',hera_gate:HR_G,hera_vg:HR_VG,aim:touch?AIM.mode:'mouse',off:touch?AIMK:-1,vol:sndOn()?VOL:0,care:Math.round(G.care*100),lotion:G.fin.includes('化粧水')?1+LO.n:0,mask:MK.done||0},lookP()));}}
/* いちばん長い1本（mm）：根元まで抜けたもの（プッシャー・ピンセット・ティッシュ）。見た目の大きさのつまみの分も入れる（画面で見えている長さ） */
function stat(){const st=plugs.st;return {out:st.out,broke:st.broke,wiped:TS.got,left:plugs.left(),all:plugs.pores.length,sec:G.sec,tw:st.tw,pk:st.pk,pkAll:st.pk+st.pkHead,hr:st.hr||0,su:st.su||0,sheets:PA.sheets,fin:G.fin||[],mm:Math.round(st.long*1000*lerp(.8,1.15,S.look.size)*10)/10};}
async function drawCert(){const c=$('#cert'),x=c.getContext('2d'),r=stat(),F='"Zen Kaku Gothic New","Noto Sans KR","Noto Sans TC","Noto Sans Thai",sans-serif',INK='#2A2521';
  /* 2026-12-09 不具合：フォント待ちが返ってこないと、結果のカードが真っ白のままだった。
     先に地を塗り、フォント待ちは 0.8 秒で打ち切る（あとから描きなおしてもよい） */
  x.fillStyle='#ECE8E1';x.fillRect(0,0,1080,1080);x.fillStyle=INK;x.textBaseline='alphabetic';
  try{await Promise.race([Promise.all([document.fonts.load('300 40px "Zen Kaku Gothic New"'),document.fonts.load('500 40px "Zen Kaku Gothic New"')]),new Promise(res=>setTimeout(res,800))]);}catch(e){}
  x.fillStyle='#ECE8E1';x.fillRect(0,0,1080,1080);x.fillStyle=INK;x.textBaseline='alphabetic';
  const sp=(t,X,Y,ls,al)=>{if('letterSpacing' in x)x.letterSpacing=ls+'px';x.textAlign=al||'left';x.fillText(t,X,Y);if('letterSpacing' in x)x.letterSpacing='0px';};
  x.font='300 24px '+F;const bn=TT(WNAME[WHO]+'の鼻');sp(bn,1032,76,TL?0:6,'right');const bw=x.measureText(bn).width+(TL?0:6*bn.length);{let fs=44;const nm=TT(NAME),ls=TL?0:(HKL==='ja'||HKL==='zh-hant'?10:3);for(;fs>24;fs-=2){x.font='500 '+fs+'px '+F;if(x.measureText(nm).width+ls*nm.length<1032-bw-48-40)break;}x.fillStyle=INK;sp(nm,48,78,ls);}
  const ph=(img,X,lab)=>{x.fillStyle='#d8d2c8';x.fillRect(X,104,490,363);if(img)x.drawImage(img,X,104,490,363);x.fillStyle=INK;x.font='300 22px '+F;sp(lab,X+2,500,TL?0:8);};
  ph(G.before,40,TT('まえ'));ph(G.after,550,TT('あと'));
  x.strokeStyle='rgba(42,37,33,.25)';x.lineWidth=1;x.strokeRect(40.5,540.5,440,440);
  let shot=G.pkShot&&(!G.tisShot||(G.pkN||0)>=Math.max(0,G.tisN))?G.pkShot:G.tisShot;   /* パックとティッシュの、たくさんついたほう */
  if(G.hrShot&&(G.hrN||0)>=Math.max(shot===G.pkShot?(G.pkN||0):0,shot===G.tisShot?G.tisN:0,1))shot=G.hrShot;   /* ヘラ（2026-12-05）も、いちばん多くのったものを */
  {const cur=shot===G.hrShot?(G.hrN||0):shot===G.pkShot?(G.pkN||0):shot===G.tisShot?G.tisN:0;if(G.suShot&&(G.suN||0)>=Math.max(cur,1))shot=G.suShot;}   /* 吸引器のタンク（2026-12-07）も。「見る」で見たときの1枚 */
  if(shot)x.drawImage(shot,41,541,439,439);else{x.font='300 22px '+F;x.fillStyle='rgba(42,37,33,.55)';sp(TT('ティッシュは使わなかった'),260,770,TL?0:4,'center');}
  x.fillStyle=INK;x.font='300 26px '+F;sp(TT('とれた角栓'),530,590,TL?0:6);
  x.font='300 150px '+F;sp(String(r.out),524,742,0);const nw=x.measureText(String(r.out)).width;x.font='300 40px '+F;sp(HK?HK.unit():'本',534+nw,742,0);
  x.font='300 25px '+F;const C=n=>HK?HK.cnt(n):n+'本',rows=[[TT('いちばん長い1本'),r.mm?r.mm.toFixed(1)+' mm':'—'],...(r.pkAll?[[TT('パックについた'),C(r.pkAll)]]:[]),...(r.hr?[[TT('ヘラにのった'),C(r.hr)]]:[]),...(r.su?[[TT('吸引器で吸った'),C(r.su)]]:[]),...((r.hr||r.su)&&!r.wiped?[]:[[TT('ティッシュにのった'),C(r.wiped)]]),[TT('途中で折れた'),C(r.broke)],[TT('のこり'),r.left+' / '+r.all],[TT('かかった時間'),HK?HK.time(Math.floor(r.sec/60),Math.floor(r.sec%60)):Math.floor(r.sec/60)+'分'+String(Math.floor(r.sec%60)).padStart(2,'0')+'秒'],[TT('蒸しタオル'),TT(G.steamK>=.99?'しっかり':G.steamK>.6?'ほどよく':'さっと')],...(r.fin.length?[[TT('仕上げ'),r.fin.map(TT).join(HKL==='ja'||HKL==='zh-hant'?'・':', ')]]:[])];
  const gy=rows.length>9?23:rows.length>8?25:rows.length>7?28:rows.length>6?31:34,y0=rows.length>9?782:rows.length>8?784:rows.length>7?788:rows.length>6?796:800;if(rows.length>8)x.font='300 22px '+F;rows.forEach(([a,b],i)=>{const Y=y0+i*gy;sp(a,532,Y,TL?0:3);sp(b,1036,Y,TL?0:2,'right');x.fillStyle='rgba(42,37,33,.15)';x.fillRect(532,Y+12,504,1);x.fillStyle=INK;});
  x.font='300 22px '+F;sp('大市こんにゃく',42,1042,4);sp('oichikonnyaku.com/hanakakusen',1036,1042,1,'right');}
function shareText(){const r=stat();const l1=HK?HK.share(r.out,r.wiped,WHO):`${WNAME[WHO]}の鼻から、角栓を${r.out}本とった${r.wiped?`（ティッシュに${r.wiped}本）`:''}`,l2=r.mm?'\n'+(HK&&HK.longest?HK.longest(r.mm.toFixed(1)):`いちばん長い1本は${r.mm.toFixed(1)}mm`):'';return `${l1}${l2}\n${TAG}\n${HK?HK.by():'作：@oichi_konnyaku'}\n${QUOTE_POST?SITE+'\n'+QUOTE_POST:SITE}`;}
$('#rShare').addEventListener('click',()=>{$('#cert').toBlob(async b=>{if(!b)return;const f=new File([b],'hanakakusen.png',{type:'image/png'});
  try{if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],text:shareText()});track('share',{method:'share_sheet'});return;}}catch(e){if(e&&e.name==='AbortError')return;}
  const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='hanakakusen.png';document.body.appendChild(a);a.click();track('share',{method:'download'});setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);},'image/png');});
$('#rX').addEventListener('click',()=>{track('share',{method:'x_post'});window.open('https://x.com/intent/post?text='+encodeURIComponent(shareText()),'_blank','noopener');});
$('#rFollow').addEventListener('click',()=>track('follow_click',{where:'result'}));
$('#rAgain').addEventListener('click',()=>{wetReset();CT.on=false;mkClear();MK.n=0;MK.done=0;LO.n=0;G.fin=[];twReset();paKill();heraKill();HR.mode=false;sucKill();sucClear();SU.mode=false;SU.got=0;SU.used=0;SU.shown=0;SU.outN=0;freeCv(G.suShot);G.suShot=null;G.suN=0;HR.shown=0;HR.vibUsed=0;freeCv(G.hrShot);G.hrShot=null;G.hrN=0;PA.mode=false;PA.sheets=0;PAD.has=false;S.seed=newSeed();G.densPend=0;$('#densNote').hidden=true;makePlugs();TS.got=0;freeCv(G.tisShot);G.tisShot=null;G.tisN=-1;freeCv(G.pkShot);G.pkShot=null;G.pkN=0;freeCv(G.before);freeCv(G.after);G.before=G.after=null;G.steamK=0;orbSet(0);setView('front');setPh('title');ui();});

/* ===== まわす ===== */
let last=performance.now(),acc=0,accN=0,frames=0,fpsT=0;
function sim(dt){S.t+=dt;newKinds();camStep(dt);padStep(dt);place();
  /* 角栓・ニキビがとれるたびに、涙 1〜2 滴と「ウッ…」（0.9 秒あけつ）。道具の種類は問わない（plugs.st.out が増えたら） */
  {const O=plugs?plugs.st.out:0;if(O!==lastOut){if(O>lastOut&&S.t-cryT>.9){cryT=S.t;cryReact();}lastOut=O;}}if(steamStep(dt))S.dirty=true;if(TW.mode){if(twStep(dt))S.dirty=true;}else{if(twStep(dt))S.dirty=true;if(!HR.mode&&!SU.mode&&pressStep(dt))S.dirty=true;}if((SU.mode||SU.has||SU.items.length||SU.ph!=='idle')&&sucStep(dt))S.dirty=true;if((HR.mode||HR.ph!=='idle'||HR.has||(hera&&hera.mist.visible))&&heraStep(dt))S.dirty=true;   /* ヘラを持っているあいだは、プッシャーの押す処理は回さない（肌の沈みは、ヘラが決める）。持っていなければ、ヘラの処理は1行も回らない */if(tisStep(dt))S.dirty=true;if(paStep(dt))S.dirty=true;if(careStep(dt))S.dirty=true;if(wetStep(dt))S.dirty=true;if(plugs.step(dt))S.dirty=true;}
function frame(now){requestAnimationFrame(frame);if(now-last>1500&&AU.ctx)AU.bad=1;   /* 画面の書きかえが 1.5秒以上とまった＝ほかのアプリへ行っていた（音の仕組みを、次に触ったとき作り直す） */
  const dt=Math.min(.05,(now-last)/1000);last=now;if(!S.ready)return;
  pkIdleSync();heraUI();sucUI();showSync();svHintSync();cntUI();{const n=/^(fly|show|away)$/;SV.near=(n.test(TS.ph)||n.test(PA.ph)||n.test(HR.ph)||n.test(SU.ph)||SU.ph.startsWith('out'))?1:0;}
  frames++;if(now-fpsT>1000){S.fps=frames*1000/(now-fpsT);frames=0;fpsT=now;stats();}
  if(!S.manual)sim(dt);
  if(rsArm&&S.t>rsArm){rsArm=0;$('#redo').textContent='つめなおす';}if(G.doneArm&&S.t>G.doneArm){G.doneArm=0;doneLbl(0);}
  if(!S.dirty)return;S.dirty=false;place();
  {const sg=V.yaw.toFixed(2)+','+V.pitch.toFixed(2)+','+(V.span/V.zoom).toFixed(5)+','+V.tgt.x.toFixed(4)+','+V.tgt.y.toFixed(4)+','+V.tgt.z.toFixed(4);if(sg!==S.vsig){S.vsig=sg;renderer.shadowMap.needsUpdate=true;}}
  const t0=performance.now();renderer.render(scene,cam);tisShotGrab();paShotGrab();heraShotGrab();sucShotGrab();albumGrab();paHandles();paTabMark();acc+=performance.now()-t0;accN++;if(accN>=20){S.ms=acc/accN;acc=0;accN=0;}}
/* のこりの本数（2026-12-07、ご意見箱の「のこりの本数を知りたい」から）：遊ぶ人向けに、左上に「のこり◯本」「抜けた◯本」だけを小さく。
   いちばん長い1本は、更新したときだけ少し出す。最初から出す・「調整」の「のこりの本数を出す」で消せる（スマホに kakusen_cnt）。
   数え方は plugs.left() のまま（作者の判断：全部取ったのに「のこり1」でも、短い角栓を探してもらえる）。開発用の数字（#stat）は確認用の画面だけ */
function cntSet(on){CNT_ON=!!on;store.set('kakusen_cnt',CNT_ON?1:0);document.body.classList.toggle('nocnt',!CNT_ON);for(const b of document.querySelectorAll('#cntRow button'))b.classList.toggle('on',(b.dataset.cnt==='1')===CNT_ON);CN.sig='';cntUI();}
function cntUI(){if(!plugs)return;const el=$('#cnt');if(!el)return;const st=plugs.st,tr=s=>HK?HK.t(s):s,u=HK?HK.unit():'本',sp=HK&&HK.lang!=='ja'&&!u?' ':'';
  if(st.long<CN.long-1e-9)CN.long=0;   /* つめなおした・もう一度（0にもどる） */
  if(st.out>0&&st.long>CN.long+1e-6){CN.long=st.long;const mm=(st.long*1000*lerp(.8,1.15,S.look.size)).toFixed(1);$('#cntL').textContent=tr('いちばん長い')+' '+mm+'mm';el.classList.remove('lng');void el.offsetWidth;el.classList.add('lng');}
  const sig=plugs.left()+','+st.out+','+u;if(sig===CN.sig)return;CN.sig=sig;
  $('#cntN').innerHTML=`<span>${tr('のこり')}</span> <b>${plugs.left()}</b>${sp}<i>${u}</i>`;$('#cntO').innerHTML=`<span>${tr('抜けた')}</span> <b>${st.out}</b>${sp}<i>${u}</i>`;}
function stats(){if(!plugs)return;const i=renderer.info.render,st=plugs.st;$('#stat').textContent=`抜けた ${st.out}（ピンセット ${st.tw}・いちばん長い ${(st.long*1000).toFixed(1)}mm）・折れた ${st.broke}・のこり ${plugs.left()}・拭いた ${TS.got}・吸引 ${st.su||0}・パック ${st.pk}+${st.pkHead}／毛穴 ${plugs.pores.length}・角栓の三角 ${(plugs.tris()/1000).toFixed(1)}千・ぜんぶで ${(i.triangles/1000).toFixed(0)}千・描く ${i.calls}回・1コマ ${S.ms.toFixed(1)}ms・毎秒 ${S.fps.toFixed(0)}コマ${S.ring?'':'・輪なし'}${S.fw?`・指の広さ ${S.fw[0].toFixed(0)}→${S.fw[1].toFixed(0)}・圧 ${S.fw[2].toFixed(2)}`:''}`;}

albumInit({track});   /* アルバムの入口（タイトル・結果）。読みこみのあいだも開ける */
fit();setView('front');camTo=null;V.yaw=0;V.pitch=0;V.span=VIEWS.front[2];
boot().then(()=>{fit();requestAnimationFrame(frame);}).catch(e=>{console.error(e);busy.classList.remove('on');$('#fail').classList.add('on');$('#failMsg').textContent=String(e&&e.message||e);try{track('boot_fail',{game_id:'hanakakusen',why:'boot',msg:String(e&&e.message||e).slice(0,90),lite:LITE?1:0,gpu:GPU});}catch(x){}});
/* 3Dの画面が消えたとき（2026-12-04、ご意見箱の「顔が出ない・白いまま」（Android）から。メイクシミュレーターの glBack を写した）
   スマホがほかのアプリに切りかわる・メモリが足りないと、WebGL がなくなる（context lost）。three.js が戻すのを待ち、戻ったら GPU で作った絵（肌・映りこみ）を作りなおす。
   なくなったら次から軽い画質にする（えらんでいない人だけ）。6秒たっても戻らなければ、読みこみ直しの案内（#ctxdead）。GA4：context_lost・context_restored・context_dead */
{let n=0,t0=0,tm=0;
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();n++;t0=performance.now();const vis=document.visibilityState==='visible';if(vis&&LITE_PICK==null)store.set('kakusen_lite_auto',1);   /* 画面を見ているあいだに消えた＝重さで消えた見こみ。ほかのアプリへ切りかえて消えたぶんは数えない */
    track('context_lost',{n,ph:G.ph,sec:Math.round(S.t),vis:vis?1:0,lite:LITE?1:0,gpu:GPU});
    clearTimeout(tm);tm=setTimeout(()=>{let lost=true;try{lost=renderer.getContext().isContextLost();}catch(x){}if(lost){if(LITE_PICK==null)store.set('kakusen_lite_auto',1);track('context_dead',{n,lite:LITE?1:0,gpu:GPU});$('#ctxdead').classList.add('on');}},6000);});
  canvas.addEventListener('webglcontextrestored',()=>{clearTimeout(tm);$('#ctxdead').classList.remove('on');const ok=glBack();track('context_restored',{n,ms:Math.round(performance.now()-t0),ok:ok?1:0});});}
function glBack(){let ok=true;
  try{if(ROOM&&ROOM.restoreEnv)scene.environment=ROOM.restoreEnv();}catch(e){ok=false;console.warn('映りこみを作りなおせませんでした',e);}
  try{if(skin&&geo){skinTex=skin.bake(HEADW,geo,P.H.meta,skinTex,bakeOver());skin.use(skinTex);}}catch(e){ok=false;console.warn('肌を焼きなおせませんでした',e);}
  renderer.shadowMap.needsUpdate=true;S.vsig='';if(plugs)plugs.upload();S.dirty=true;return ok;}
for(const b of document.querySelectorAll('.reload'))b.addEventListener('click',()=>location.reload());
for(const b of document.querySelectorAll('.reloadLite'))b.addEventListener('click',()=>{store.set('kakusen_lite',1);track('lite_set',{on:1,from:b.closest('[id]')?b.closest('[id]').id:''});location.reload();});
window.HK_BOOT=1;   /* さいごまで読めた（index.html の起動の見張り） */

/* 確かめ用（本番のドメインでは出さない） */
if(LOCAL)window.__k={sucOut,sucToTank,get paper(){return paper;},tboxSet,CN,cntUI,SU,SU_GATE,get SU_PW(){return SU_PW;},set SU_PW(v){SU_PW=v;},sucClear,sucSee,get suc(){return suc;},get sstroke(){return sstroke;},sucKill,get stroke(){return stroke;},get hstroke(){return hstroke;},get tstroke(){return tstroke;},get OB(){return OB;},OBK,get touch(){return touch;},HR,heraWipe,SX,get SNEW(){return SNEW;},setSnd,get HR_G(){return HR_G;},set HR_G(v){HR_G=v;},get HR_VG(){return HR_VG;},set HR_VG(v){HR_VG=v;},heraSee,heraVib,heraClear,get hera(){return hera;},albumAdd,SV,svTurn,svZoom,svPan,svReset,WHO,AU,get AIMK(){return AIMK;},get VOL(){return VOL;},ofs,audioWake,sndOn,showClose,get showTap(){return showTap;},kind(k,zone){return plugs.pores.map((p,i)=>(k==='after'?p.after:k==='std'?!p.kind&&!p.big:p.kind===k)&&(!zone||p.zone===zone)?i:-1).filter(i=>i>=0);},glBack,get LITE(){return LITE;},get P(){return P;},get T(){return T;},makePlugs,S,V,PR,TS,G,ST,TW,TWZ,AIM,PAD,PA,CT,WET,careStart,get cotton(){return cotton;},MK,LO,get mask(){return mask;},get lotion(){return lotion;},mkEndPx,mkApply,lotionPour,bubPx(){place();mask.g.updateMatrixWorld();const w=canvas.clientWidth,h=canvas.clientHeight,v=new THREE.Vector3();return mask.bubbles.filter(b=>b.h>0).map(b=>{mask.sample(b.X,b.Y,v);v.applyMatrix4(mask.g.matrixWorld).project(cam);return [(v.x+1)/2*w,(1-v.y)/2*h,b.h];});},patAt(i){const p=plugs.pores[i];patBegin({p:new THREE.Vector3(p.x,p.y,p.z),n:new THREE.Vector3(p.nx,p.ny,p.nz)});},setTool,get pack(){return pack;},paDown,paMove,paUp,paKill,paApply,pkSize,aimSet,get tweez(){return tweez;},get towel(){return towel;},startSteam,towelOff,finish,THREE,get tis(){return tis;},get plugs(){return plugs;},get skin(){return skin;},get ready(){return S.ready;},get bakeMs(){return bakeMs;},renderer,scene,cam,setView,place,hitAt,
  /* 毛穴 i の上にプッシャーを当てたまま止める（P＝強さ、sim＝押し出しも進める） */
  hold(i,Pv=1,sim=true){const p=plugs.pores[i];if(p)PR.s=p.soft;PR.hold=p?{c:new THREE.Vector3(p.x,p.y,p.z),n:new THREE.Vector3(p.nx,p.ny,p.nz),P:Pv,sim}:null;PR.has=!!p;if(!p){PR.live=true;}S.dirty=true;},
  /* 毛穴の画面の上の場所（CSS の px） */
  screen(i,off){const p=plugs.pores[i];place();const v=new THREE.Vector3(p.x,p.y,p.z).project(cam),w=canvas.clientWidth,h=canvas.clientHeight;return [(v.x+1)/2*w,(1-v.y)/2*h+(touch?(off==null?offA():off):0)];},   /* 指のときは、プッシャー・ピンセットの「指の上に出す」の分だけ下（off＝34 でティッシュ） */
  big(){return plugs.pores.map((p,i)=>p.big?i:-1).filter(i=>i>=0);},
  look(o){Object.assign(S.look,o);applyLook();},
  /* 場所と種類で毛穴をさがす（x・y は mm） */
  find(x,y,zone){let b=-1,bd=1e9;plugs.pores.forEach((p,i)=>{if(zone&&p.zone!==zone)return;const d=Math.hypot(p.x*1000-x,p.y*1000-y);if(d<bd){bd=d;b=i;}});return b;},
  /* 時間を手で進める（撮るとき。manual＝true のあいだ、ひとりでには進まない） */
  /* ウェットティッシュ：毛穴 i0 から i1 へ、なぞる（本物の指は shot.py の mwipe・twipe） */
  manual(v){S.manual=!!v;},tick(sec){const n=Math.max(1,Math.round(sec*60));for(let i=0;i<n;i++)sim(1/60);S.dirty=true;},pts,draw(){S.dirty=true;}};
