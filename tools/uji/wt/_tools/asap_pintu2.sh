#!/bin/zsh
# Salinan asap_pintu.sh untuk Pintu-2 (27 Nov): port 8855/9355/9455, menyajikan .wt/pintu2/web; ditambah "F tutup dari belakang
# daun harus berhasil" (pemain di sisi belakang daun 0, 0,5 m dari garis engsel, 0,45 m dari muka dinding, menghadap celah). Memakai cdpd 9355 yang sudah
# jalan bila ada (tidak dimatikan); kalau belum jalan, dinyalakan dan dimatikan lagi di akhir. Server 8855 dimatikan di akhir.
R=/Users/2403077/Documents/web/SENARA_DIGITAL_TWIN; T=$R/.wt/_tools; export CDP_API=9355
L=/private/tmp/claude-642194880/-Users-2403077-Documents-web/75db66c2-e797-4deb-8ca3-283787ca6830/scratchpad/pintu2; mkdir -p $L
pkill -f 'serve.mjs .* 8855$'
for i in {1..20}; do curl -s -o /dev/null http://127.0.0.1:8855/ 2>/dev/null || break; perl -e 'select(undef,undef,undef,0.3)'; done
(nohup node $T/serve.mjs $R/.wt/pintu2/web 8855 > $L/serve-asap.log 2>&1 &)
OWN=0; $T/cdp eval '1+1' >/dev/null 2>&1 || { OWN=1; (nohup node $T/cdpd.mjs 9355 9455 1280x720 1 > $L/cdpd-asap.log 2>&1 &); }
for i in {1..20}; do $T/cdp eval '1+1' >/dev/null 2>&1 && curl -s -o /dev/null http://127.0.0.1:8855/royale.html && break; perl -e 'select(undef,undef,undef,0.7)'; done
$T/cdp logs >/dev/null
$T/cdp open http://127.0.0.1:8855/royale.html >/dev/null
$T/cdp wait 'window.__G && window.__G.phase === "menu"' 240 >/dev/null || echo "MENU TIDAK MUNCUL"
$T/cdp run $T/setup.js >/dev/null
$T/cdp eval '(async()=>{const T=window.__T,G=window.__G; await T.drop(270.3,1668.0,0.6,-0.05,0); await T.frames(180); const z=G.zone; let ev=[]; for(let i=0;i<4000;i++){const e=z.update(0.25); if(e) ev.push(e+"@"+z.phase);} await T.frames(60); return JSON.stringify({phase:G.phase, zona:{mode:z.mode,fase:z.phase,r:Math.round(z.cur.r)}, kejadian:ev.slice(0,6), err:(window.__LOGS||[]).length})})()'
$T/cdp eval '(async()=>{const T=window.__T,G=window.__G,me=G.me; me.state="fall"; me.pos.y=520; const y0=me.pos.y; await T.frames(150); const y1=me.pos.y; me.state="chute"; await T.frames(90); return JSON.stringify({udara:{turun:Math.round(y0-y1), state:me.state, yAkhir:Math.round(me.pos.y)}, err:(window.__LOGS||[]).length})})()'
$T/cdp eval '(async()=>{const T=window.__T,G=window.__G,me=G.me; me.state="chute"; me.pos.y=6; await T.frames(260); const st=me.state; const p0=me.pos.clone(); document.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyW",bubbles:true})); await T.frames(120); document.dispatchEvent(new KeyboardEvent("keyup",{code:"KeyW",bubbles:true})); return JSON.stringify({darat:{state:st, y:+me.pos.y.toFixed(2), jalanSetelahMendarat:+me.pos.distanceTo(p0).toFixed(1)}, err:(window.__LOGS||[]).length})})()'
# pintu: F buka → masuk → F tutup dari dalam → kamar mandi rumah yang sama (= asap_pintu.sh)
$T/cdp eval '(async()=>{const T=window.__T,G=window.__G,me=G.me,col=G.col; const K=(c,d)=>document.dispatchEvent(new KeyboardEvent(d?"keydown":"keyup",{code:c,bubbles:true})); const Wp=(D,u,v)=>[D.x+D.ux*u+D.nx*v,D.y+D.uy*u+D.ny*v]; const yawTo=(fx,fy)=>Math.atan2(fx,-fy);
 const B=col.doors.find(d=>d.bath&&d.z<1&&col.doors.some(h=>!h.bath&&h.b===d.b&&h.swing===3)), D=col.doors.find(h=>!h.bath&&h.b===B.b&&h.swing===3);
 const S=Wp(D,0,-1.4),C=Wp(D,0,D.T/2); await T.drop(S[0],S[1],yawTo(C[0]-S[0],C[1]-S[1]),-0.05,0); await T.frames(10);
 K("KeyF",1); await T.frames(2); K("KeyF",0); await T.frames(30); const buka=D.open;
 K("KeyW",1); await T.frames(70); K("KeyW",0); await T.frames(20); const v=(me.pos.x-D.x)*D.nx+(-me.pos.z-D.y)*D.ny;
 G.player.st.yaw=yawTo(C[0]-me.pos.x,C[1]+me.pos.z); await T.frames(5); K("KeyF",1); await T.frames(2); K("KeyF",0); await T.frames(30); const tutup=!D.open;
 const Q=Wp(B,0,-1.3),Bc=Wp(B,0,B.T/2); me.pos.set(Q[0],0,-Q[1]); G.player.st.yaw=yawTo(Bc[0]-Q[0],Bc[1]-Q[1]); await T.frames(20);
 K("KeyW",1); await T.frames(50); K("KeyW",0); await T.frames(20); const vb=(me.pos.x-B.x)*B.nx+(-me.pos.z-B.y)*B.ny;
 return JSON.stringify({pintu:{D:D.id,buka,masuk:+v.toFixed(2),tutupDariDalam:tutup, kamarMandi:{D:B.id,masukV:+vb.toFixed(2),terbuka:B.open}}, err:(window.__LOGS||[]).length})})()'
# Pintu-2: F tutup dari BELAKANG daun (pintu rumah 2 daun, berayun ke dalam; pemain di sisi kusen daun 0, o = 0,5 m) → harus berhasil
$T/cdp eval '(async()=>{const T=window.__T,G=window.__G,me=G.me,col=G.col; const K=(c,d)=>document.dispatchEvent(new KeyboardEvent(d?"keydown":"keyup",{code:c,bubbles:true})); const Wp=(D,u,v)=>[D.x+D.ux*u+D.nx*v,D.y+D.uy*u+D.ny*v]; const yawTo=(fx,fy)=>Math.atan2(fx,-fy);
 const back=(D,dir)=>{const hw=D.w/2,lw=D.w/D.leaves,a=D.maxA,c=Math.cos(a),s=Math.sin(a),k=Math.min(lw-0.1,D.T/2+0.45),o=0.5; return Wp(D,-hw+c*k-s*o,D.T/2+dir*(s*k+c*o));};
 let D=null; for(const d of col.doors){ if(d.bath||d.leaves!==2||d.swing!==3||d.z>0.5||d.open) continue; const P=back(d,1),S=Wp(d,0,-1.4); if(!col.blocked(P[0],P[1],0.36,0)&&!col.blocked(S[0],S[1],0.36,0)&&col.inBuilding(P[0],P[1])===d.b){D=d;break;} }
 if(!D) return JSON.stringify({belakangDaun:"tidak ada pintu uji"});
 const S=Wp(D,0,-1.4),C=Wp(D,0,D.T/2); await T.drop(S[0],S[1],yawTo(C[0]-S[0],C[1]-S[1]),-0.05,0); await T.frames(10);
 K("KeyF",1); await T.frames(2); K("KeyF",0); await T.frames(40); const buka=D.open, dir=D.dir;
 const P=back(D,D.dir); me.pos.set(P[0],0,-P[1]); G.player.st.yaw=yawTo(C[0]-P[0],C[1]-P[1]); await T.frames(20);
 const padat=(D.lp||[]).every(i=>col.polys[i].h>-1e9);
 K("KeyF",1); await T.frames(2); K("KeyF",0); await T.frames(30);
 return JSON.stringify({belakangDaun:{D:D.id,buka,dir,daunPadat:padat,posisi:[+(me.pos.x-P[0]).toFixed(2),+(-me.pos.z-P[1]).toFixed(2)],tutupBerhasil:!D.open}, err:(window.__LOGS||[]).length})})()'
$T/cdp logs | head -8
[ -n "$1" ] && $T/cdp shot "$1" >/dev/null
$T/cdp park >/dev/null
pkill -f 'serve.mjs .* 8855$'
[ $OWN = 1 ] && pkill -f 'cdpd.mjs 9355'
echo "asap selesai"
