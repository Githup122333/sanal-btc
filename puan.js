/* Puan botu: 99 ozellikli dogrusal model. Python karsiligi: arastirma/backtest (aktar.py, turev/feats.py).
   Yalnizca herkese acik piyasa verisi okur. Emir gondermez, anahtar istemez. */
(g=>{
const DK=6e4,SA=36e5,GUN=864e5,FAPI='https://fapi.binance.com/',ARS='https://data.binance.vision/data/futures/um/daily/',SPOT=['https://api.binance.com/','https://data-api.binance.vision/'];
const DEF=['-5.0','-3.0','-2.0','-1.0','+1.0','+2.0','+3.0','+5.0'],MET=['oi','top_hesap','top_poz','hesap','taker'];
/* ---- seri islemleri (pandas ile ayni tanimlar, NaN = eksik) ---- */
const F64=n=>new Float64Array(n).fill(NaN),map=(a,f)=>{const o=F64(a.length);for(let i=0;i<a.length;i++)o[i]=f(a[i],i);return o};
const fark=(a,n)=>map(a,(x,i)=>i>=n?x-a[i-n]:NaN),kay=(a,n)=>map(a,(x,i)=>i>=n?a[i-n]:NaN);
const ort=a=>{let s=0,n=0;for(const x of a)if(x===x){s+=x;n++}return n?s/n:0};
const roll=(a,w,mn=w)=>{const n=a.length,c=ort(a),m=F64(n),sd=F64(n);let k=0,s=0,q=0,top=0;for(let i=0;i<n;i++){if(a[i]===a[i]){const d=a[i]-c;k++;s+=d;q+=d*d;top=Math.max(top,q)}if(i>=w&&a[i-w]===a[i-w]){const d=a[i-w]-c;k--;s-=d;q-=d*d}
  if(k>=mn&&k>0){m[i]=s/k+c;if(k>1){const v=(q-s*s/k)/(k-1);sd[i]=v>1e-13*top?Math.sqrt(v):NaN}}}return{m,sd}};
const rort=(a,w,mn=w)=>w===1?a:roll(a,w,mn).m,rtop=(a,w)=>map(rort(a,w),x=>x*w);
const z=(a,w,mn=w>>1)=>{const r=roll(a,w,mn);return map(a,(x,i)=>Math.max(-5,Math.min(5,(x-r.m[i])/r.sd[i])))};
const artik=(a,b,w)=>{const j=map(a,(x,i)=>x*b[i]),A=rort(a,w),B=rort(b,w),J=rort(j,w),r=roll(b,w);return map(a,(x,i)=>x-(J[i]-A[i]*B[i])/(r.sd[i]**2*(w-1)/w)*b[i])};
const nz=p=>{const r=roll(p,720,100);return map(p,(x,i)=>x/r.sd[i])};
/* ---- ozellikler: feats.py raw + rawbtc ---- */
const ozellik=D=>{const f={},W=720,lp=map(D.px,Math.log),v=roll(fark(lp,1),168).sd,R=n=>{const d=fark(lp,n);return map(d,(x,i)=>x/(v[i]*Math.sqrt(n)))},lo=map(D.oi,Math.log);
 for(const n of[4,24,72,168]){const q=R(n),o=z(fark(lo,n),W);f['mom'+n]=q;f['oi_chg'+n]=o;f['oi_x_ret'+n]=map(o,(x,i)=>x*Math.sign(q[i])*Math.min(2,Math.abs(q[i])));f['ret_oiup'+n]=map(o,(x,i)=>x!==x?NaN:x>0?q[i]:0);f['ret_oidn'+n]=map(o,(x,i)=>x!==x?NaN:x>0?0:q[i])}
 const u=D.fund,u24=rort(u,24),u168=rort(u,168);f.fund_lvl=z(u,W);f.fund_lvl90=z(u,2160);f.fund_3d=z(rort(u,72),2160);f.fund_chg=z(map(u24,(x,i)=>x-u168[i]),W);f.fund_raw=map(u,x=>(x-1e-4)/1e-4);
 const p=D.prima,pm=n=>rort(p,n),eks=(a,b)=>map(a,(x,i)=>x-b[i]);for(const n of[1,8,24,72])f['prim'+n]=z(pm(n),W);f.prim8v72=z(eks(pm(8),pm(72)),W);f.prim24v336=z(eks(pm(24),pm(336)),W);
 const h=map(D.hesap,Math.log),tp=map(D.top_poz,Math.log),th=map(D.top_hesap,Math.log),kr=eks(tp,h);f.retail=z(h,W);for(const n of[4,24,72])f['retail_chg'+n]=z(fark(h,n),W);f.retail_res24=z(artik(fark(h,24),fark(lp,24),W),W);
 f.toppos=z(tp,W);f.tophes=z(th,W);f.crowd=z(kr,W);f.crowd2=z(eks(tp,th),W);for(const n of[4,24,72]){f['toppos_chg'+n]=z(fark(tp,n),W);f['crowd_chg'+n]=z(fark(kr,n),W)}
 for(const n of[1,6,24,72])f['taker'+n]=z(rort(D.taker,n,(n>>1)+1),W);
 for(const n of[1,6,24,72,168]){const a=rtop(D.pqv,n),pt=rtop(D.ptb,n),b=rtop(D.sqv,n),st=rtop(D.stb,n),pi=z(map(a,(x,i)=>(2*pt[i]-x)/x),W),si=z(map(b,(x,i)=>(2*st[i]-x)/x),W),sh=z(map(b,(x,i)=>Math.log(x/a[i])),W),q=fark(lp,n);
  f['pflow'+n]=pi;f['sflow'+n]=si;f['s_p_flow'+n]=z(eks(si,pi),W);f['spotshare'+n]=sh;f['spotshare_x_ret'+n]=map(sh,(x,i)=>x*Math.max(-2,Math.min(2,q[i]/(v[i]*Math.sqrt(n)))));f['ret_noflow'+n]=z(artik(q,map(b,(x,i)=>2*st[i]-x),W),W)}
 const B={};for(const c of[1,2,3,5]){const i_=map(D[`d-${c}.0`],(x,i)=>Math.log(x/D[`d+${c}.0`][i]));for(const n of[1,8,24,72])B[`book${c}_${n}`]=z(rort(i_,n),W)}
 const uz=map(D['d-5.0'],(x,i)=>Math.log((x-D['d-1.0'][i])/(D['d+5.0'][i]-D['d+1.0'][i])));for(const n of[8,72])B['bookfar_'+n]=z(rort(uz,n),W);B.depth=z(rort(map(D['d-1.0'],(x,i)=>Math.log(x+D['d+1.0'][i])),24),W);
 for(const k in B)f[k]=kay(B[k],36);                     /* emir defteri ertesi gun yayimlanir: 36 saat gecikmeli */
 for(const k in f)f[k]=map(f[k],x=>x===x?Math.max(-3,Math.min(3,x)):0);return f};
/* ---- puan: model + panel -> her yeni saat icin puan ---- */
const puanla=(J,D,n)=>{const f=ozellik(D),n0=J.panel[0].length,H=Object.keys(J.w),ens=F64(n).fill(0);const on=(gec,yeni)=>{const a=F64(gec.length+n-n0);a.set(gec.map(x=>x===null?NaN:x));for(let i=n0;i<n;i++)a[gec.length+i-n0]=yeni(i);return a};
 const N=H.map(h=>{const w=J.w[h];return nz(on(J.p[h],i=>{let s=0;J.oz.forEach((o,j)=>s+=f[o][i]*w[j]);return s}))});const m=J.ens.length,e=on(J.ens,i=>N.reduce((s,a)=>s+a[m+i-n0],0)/H.length),s=nz(e);
 return{f,puan:i=>s[m+i-n0]}};
/* ---- veri ---- */
const al=async u=>{const r=await fetch(u);if(!r.ok)throw Error('HTTP '+r.status);return r.json()};
const zip=async u=>{const r=await fetch(u);if(r.status===404||r.status===403)return null;if(!r.ok)throw Error('HTTP '+r.status);const b=await r.arrayBuffer(),v=new DataView(b);let e=b.byteLength-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw Error('zip bozuk');
 const cd=v.getUint32(e+16,true),yon=v.getUint16(cd+10,true),bo=v.getUint32(cd+20,true),lo=v.getUint32(cd+42,true),bs=lo+30+v.getUint16(lo+26,true)+v.getUint16(lo+28,true),d=new Uint8Array(b,bs,bo);
 return yon===0?new TextDecoder().decode(d):new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()};
const gunAd=t=>new Date(t).toISOString().slice(0,10),sn=(s,i)=>(+s.slice(i,i+2)*3600+ +s.slice(i+3,i+5)*60+ +s.slice(i+6,i+8))*1e3;
/* 5 dakikalik satirlar -> saat t icin bilinen deger (satir + 5 dk gecikme) */
const metSaat=(R,t)=>{const o={};for(const c of MET){if(c==='taker'){let s=0,n=0;for(let a=t-60*DK;a<=t-5*DK;a+=5*DK){const x=R.get(a)?.[c];if(x>0){s+=Math.log(x);n++}}o[c]=n?s/n:NaN}else{o[c]=NaN;for(let a=t-5*DK;a>=t-185*DK;a-=5*DK){const x=R.get(a)?.[c];if(x>0){o[c]=x;break}}}}return o};
const arsivMet=async g0=>{const s=await zip(`${ARS}metrics/BTCUSDT/BTCUSDT-metrics-${gunAd(g0)}.zip`);if(!s)return null;const o=[];for(const l of s.trim().split('\n').slice(1)){const c=l.split(',');o.push([Math.floor((g0+sn(c[0],11))/(5*DK))*5*DK,{oi:+c[2],top_hesap:+c[4],top_poz:+c[5],hesap:+c[6],taker:+c[7]}])}return o};
const arsivDef=async g0=>{const s=await zip(`${ARS}bookDepth/BTCUSDT/BTCUSDT-bookDepth-${gunAd(g0)}.zip`);if(!s)return null;const T=Array.from({length:288},()=>({}));for(const l of s.trim().split('\n').slice(1)){const c=l.split(','),p=+c[1],k=(p>0?'+':'-')+Math.abs(p).toFixed(1);if(!DEF.includes(k))continue;const q=T[Math.floor(sn(c[0],11)/(5*DK))],x=q[k]||(q[k]=[0,0]);x[0]+=+c[3];x[1]++}
 return Array.from({length:24},(_,h)=>DEF.map(k=>{let s=0,n=0;for(let i=h*12;i<h*12+12;i++){const x=T[i][k];if(x){s+=x[0]/x[1];n++}}return n?+(s/n).toPrecision(9):null}))};
const dep={al:k=>{try{return JSON.parse(localStorage.getItem('puan1:'+k))}catch(e){return null}},yaz:(k,v)=>{try{localStorage.setItem('puan1:'+k,JSON.stringify(v))}catch(e){}}};
const kline=async(taban,yol,bas,son)=>{const o=[];for(let t=bas;t<son;t+=1000*SA)o.push(...await al(`${taban}${yol}?symbol=BTCUSDT&interval=1h&startTime=${t}&endTime=${Math.min(son,t+1000*SA)-1}&limit=1000`));return o};
const FD=[['oi','openInterestHist','sumOpenInterest'],['top_hesap','topLongShortAccountRatio','longShortRatio'],['top_poz','topLongShortPositionRatio','longShortRatio'],['hesap','globalLongShortAccountRatio','longShortRatio'],['taker','takerlongshortRatio','buySellRatio']];
const canliMet=async(R,bas,son)=>{const kayma={};await Promise.all(FD.map(async([c,u,alan])=>{const L=[];for(let t=bas;t<son;t+=480*5*DK)L.push(...await al(`${FAPI}futures/data/${u}?symbol=BTCUSDT&period=5m&limit=500&startTime=${t}&endTime=${Math.min(son,t+480*5*DK)-1}`));
  const Q=L.map(x=>[Math.floor(+x.timestamp/(5*DK))*5*DK,+x[alan]]);let iyi=0,en=1/0;                    /* arsivle cakisan kisimdan saat etiketini hizala */
  for(const k of[0,-5,5]){let s=0,n=0;for(const[t,x]of Q){const a=R.get(t+k*DK)?.[c];if(a>0&&x>0){s+=Math.abs(Math.log(a/x));n++}}if(n>=20&&s/n<en*.98){en=s/n;iyi=k}}kayma[c]=iyi;
  for(const[t,x]of Q){const a=t+iyi*DK,o=R.get(a)||{};if(!(o[c]>0))o[c]=x;R.set(a,o)}}));return kayma};
/* model, son kapanmis saate kadar panel ve puanlar */
const durum={};let J=null,son=null;
const havuz=async(L,n,f)=>{let i=0;await Promise.all(Array.from({length:n},async()=>{while(i<L.length){const x=L[i++];await f(x)}}))};
const guncelle=async simdi=>{J=J||await al('puan.json?v=1');const n0=J.panel[0].length,sonT=Math.floor((simdi-2*DK)/SA)*SA,n=n0+(sonT-J.kesim)/SA;if(son&&son.sonT===sonT&&son.tam)return son;if(n<=n0)return{sonT:J.kesim,puan:new Map(),kaynak:{},tam:true};
 const D={};J.kol.forEach((c,j)=>{const a=F64(n);J.panel[j].forEach((x,i)=>{if(x!==null)a[i]=x});D[c]=a});const ix=t=>n0-1+(t-J.kesim)/SA,kay_={};
 const dene=async(ad,f)=>{try{kay_[ad]=await f()||'tamam'}catch(e){kay_[ad]='yok ('+e.message+')'}};
 await Promise.all([
  dene('Vadeli fiyat ve hacim',async()=>{for(const k of await kline(FAPI,'fapi/v1/klines',J.kesim,sonT)){const i=ix(k[0]+SA);D.px[i]=+k[4];D.pqv[i]=+k[7];D.ptb[i]=+k[10]}}),
  dene('Prim',async()=>{for(const k of await kline(FAPI,'fapi/v1/premiumIndexKlines',J.kesim,sonT)){D.prima[ix(k[0]+SA)]=(+k[1]+ +k[2]+ +k[3]+ +k[4])/4}}),
  dene('Spot hacim',async()=>{let L,h;for(const s of SPOT)try{L=await kline(s,'api/v3/klines',J.kesim,sonT);break}catch(e){h=e}if(!L)throw h;for(const k of L){const i=ix(k[0]+SA);D.sqv[i]=+k[7];D.stb[i]=+k[10]}}),
  dene('Fonlama',async()=>{const L=[];for(let t=J.kesim-31*GUN;t<sonT;t+=300*GUN)L.push(...await al(`${FAPI}fapi/v1/fundingRate?symbol=BTCUSDT&startTime=${t}&endTime=${Math.min(sonT+DK,t+300*GUN)}&limit=1000`));for(const x of L){const t=Math.floor(x.fundingTime/DK)*DK,b=Math.ceil(t/SA)*SA;for(let i=ix(b),k=0;k<9&&i<n;i++,k++)if(i>=0&&(i>=n0||D.fund[i]!==D.fund[i]||k<8))D.fund[i]=+x.fundingRate}}),
  dene('Emir defteri (36 saat gecikmeli)',async()=>{let eks=0;const L=[];for(let g0=J.kesim;g0<sonT-36*SA+GUN&&g0<sonT;g0+=GUN)L.push(g0);await havuz(L,3,async g0=>{const k='d'+gunAd(g0);let a=dep.al(k);if(!a){a=await arsivDef(g0);if(a)dep.yaz(k,a)}if(!a){if(g0+SA<=sonT-36*SA)eks++;return}a.forEach((s,h)=>{const i=ix(g0+(h+1)*SA);if(i<n)DEF.forEach((c,j)=>{if(s[j]!==null)D['d'+c][i]=s[j]})})});for(const c of DEF){const a=D['d'+c];for(let i=n0;i<n-36;i++)if(a[i]!==a[i])a[i]=a[i-1]}return eks?eks+' gün eksik':'tamam'}),
  dene('Açık pozisyon ve hesap oranları',async()=>{const L=[],R=new Map();let arsivSon=J.kesim;for(let g0=J.kesim;g0+GUN<=sonT;g0+=GUN)L.push(g0);await havuz(L,4,async g0=>{const k='m'+gunAd(g0);let a=dep.al(k);if(!a){const r=await arsivMet(g0);if(r){const Q=new Map(r);a=Array.from({length:24},(_,h)=>{const o=metSaat(Q,g0+(h+1)*SA);return MET.map(c=>o[c]===o[c]?+o[c].toPrecision(9):null)});dep.yaz(k,a);if(g0+2*GUN>sonT)r.forEach(([t,x])=>R.set(t,x))}}if(a){arsivSon=Math.max(arsivSon,g0+GUN);a.forEach((s,h)=>MET.forEach((c,j)=>{if(s[j]!==null)D[c][ix(g0+(h+1)*SA)]=s[j]}))}});
   if(!R.size){const r=await arsivMet(arsivSon-GUN);if(r)r.forEach(([t,x])=>R.set(t,x))}
   const k=await canliMet(R,Math.max(arsivSon-3*SA,sonT-29*GUN),sonT);for(let t=arsivSon-GUN+SA;t<=sonT;t+=SA){const i=ix(t);if(i<n0)continue;const o=metSaat(R,t);for(const c of MET)if(D[c][i]!==D[c][i])D[c][i]=o[c]}durum.kayma=k})]);
 for(let i=n0;i<n;i++)for(const c of['prima'])for(let k=1;k<=3&&D[c][i]!==D[c][i];k++)D[c][i]=D[c][i-k];
 const P=puanla(J,D,n),m=new Map();let tam=true;for(let i=n0;i<n;i++){const ok=['px','pqv','sqv','prima','fund','oi','hesap','top_hesap','top_poz','taker'].every(c=>D[c][i]===D[c][i]);if(!ok&&i===n-1)tam=false;m.set(J.kesim+(i-n0+1)*SA,ok?P.puan(i):NaN)}
 son={sonT,puan:m,kaynak:kay_,tam,f:P.f,n0,n};return son};
/* ---- hesap: 20x, hedef %0,55, stop yok, saatlik puan |p|>1, giris saat basindan 5 dk sonra ---- */
const TP=.0055,KALD=20,LQ=1/KALD-.004,UCRET=4e-4,GEC=5,YAT=5000,HEDEF=1e6;
const oyna=(M,puan,t0,F=[])=>{const n=M.length,isl=[];let B=YAT,yat=YAT,bat=0,seri=0,enSeri=0,enB=YAT,acik=null,bitti=null,i=M.findIndex(k=>k.t>=t0);
 for(;i>=0&&i<n;i++){const t=M[i].t;if(t/DK%60!==GEC)continue;const p=puan.get(t-GEC*DK);if(!(Math.abs(p)>1))continue;
  const s=p>0?1:-1,g=M[i].o,he=g*(1+s*TP),lq=g*(1-s*LQ);let r=0,j=i;for(;j<n;j++){const k=M[j];if(s>0?1-k.l/g>=LQ:k.h/g-1>=LQ){r=-1;break}if(s>0?k.h/g-1>TP*1.000002:1-k.l/g>TP*1.000002){r=1;break}}
  if(!r){acik={yon:s,giris_t:t,giris:g,hedef:he,tasfiye:lq,puan:p};break}
  const f=s*F.reduce((a,x)=>a+(x[0]>t&&x[0]<=M[j].t?x[1]:0),0),net=r>0?Math.max(TP-UCRET-f,-1/KALD):-1/KALD;B*=1+net*KALD;isl.push({yon:s,giris_t:t,giris:g,cikis_t:M[j].t,cikis:r>0?he:lq,sonuc:r,net,bakiye:B});
  if(r>0){seri++;enSeri=Math.max(enSeri,seri);enB=Math.max(enB,B);if(B>=HEDEF){bitti=M[j].t;break}}else{bat++;seri=0;B=YAT;yat+=YAT}
  i=j}
 return{isl,acik,bakiye:B,yatan:yat,batis:bat,seri,enSeri,enB,bitti}};
g.PUAN={guncelle,oyna,durum,KALD};
})(typeof window==='undefined'?globalThis:window);
