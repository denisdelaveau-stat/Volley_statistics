(function () {
  'use strict';
  var KEY = 'vhSplashShown';
  var forced = /[?&]splash/.test(location.search);
  if (navigator.webdriver && !forced) return; /* automated tests: the overlay would block every click */
  try { if (sessionStorage.getItem(KEY) && !forced) return; sessionStorage.setItem(KEY, '1'); } catch (e) {}
  if (!forced && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (/[?&]nosplash/.test(location.search)) return;
  var sp = document.createElement('div');
  sp.id = 'vhSplash';
  sp.setAttribute('aria-hidden', 'true');
  sp.innerHTML = '<canvas></canvas><div class="ball"><img src="images/splash/logo-before.png" alt=""><img src="icons/icon-512.png" alt="" style="opacity:0"></div>' +
    '<div class="slogan"></div>';
  var lang = 'fr';
  try { lang = JSON.parse(localStorage.getItem('volleyLive.language.v1')) === 'en' ? 'en' : 'fr'; } catch (e) {}
  var text = lang === 'en' ? 'See further' : 'Voir plus loin';
  sp.querySelector('.slogan').innerHTML = text.split(' ').map(function (w) { return '<span>' + w + '</span>'; }).join('');
  (document.body || document.documentElement).appendChild(sp);
  var cv = sp.querySelector('canvas'), ctx = cv.getContext('2d');
  var ball = sp.querySelector('.ball'), b0 = ball.children[0], b1 = ball.children[1];
  var slg = sp.querySelector('.slogan'), words = Array.prototype.slice.call(slg.children);
  var ph = sp;
const DUR=8200;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const seg=(t,a,b)=>clamp((t-a)/(b-a));
const ease=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const out=x=>1-Math.pow(1-x,3);
let W=390,H=844,stars=[],dust=[];
function rnd(s){let x=Math.sin(s*127.1)*43758.5453;return x-Math.floor(x)}
function init(){
  const r=ph.getBoundingClientRect();W=Math.round(r.width);H=Math.round(r.height);
  const d=devicePixelRatio||1;cv.width=W*d;cv.height=H*d;ctx.setTransform(d,0,0,d,0,0);
  stars=[];for(let i=0;i<230;i++){stars.push({x:rnd(i+1)*W,y:Math.pow(rnd(i+7),1.35)*H*.82,r:.3+rnd(i+13)*1.25,t0:.2+rnd(i+19)*2.4,tw:1.5+rnd(i+23)*3,ph:rnd(i+29)*6.28,w:rnd(i+31)>.8?1:0})}
  dust=[];for(let i=0;i<70;i++){dust.push({a:rnd(i+41)*6.28,v:30+rnd(i+43)*110,r:.5+rnd(i+47)*1.6,l:.5+rnd(i+53)*1.5,t0:3.35+rnd(i+59)*.9})}
}
function frame(ms){
  const t=ms/1000;
  // positions
  const bx=W/2,by=H*.42,bs=W*.59; // ball size
  const sunx=bx+bs*(.78-.5)*0.98,suny=by+bs*(.20-.5)*0.98;
  // sky
  const dawn=ease(seg(t,3.0,5.2));            // 0..1
  const g=ctx.createLinearGradient(0,0,0,H);
  const mix=(a,b)=>Math.round(a+(b-a)*dawn);
  g.addColorStop(0,`rgb(${mix(1,5)},${mix(3,16)},${mix(10,44)})`);
  g.addColorStop(.6,`rgb(${mix(2,18)},${mix(6,48)},${mix(20,110)})`);
  g.addColorStop(1,`rgb(${mix(3,90)},${mix(10,64)},${mix(26,100)})`);
  ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  // horizon glow from the right (sun side)
  if(dawn>0){const rg=ctx.createRadialGradient(sunx,suny,0,sunx,suny,H*.9);
    rg.addColorStop(0,`rgba(255,190,90,${.55*dawn})`);rg.addColorStop(.25,`rgba(255,120,40,${.22*dawn})`);rg.addColorStop(1,'rgba(255,120,40,0)');
    ctx.fillStyle=rg;ctx.fillRect(0,0,W,H)}
  // deep-sky nebula, a milky-way band and a rising horizon (depth of the night)
  const nb=out(seg(t,.2,2.4))*(1-dawn*.85);
  if(nb>0.01){
    [[.2,.25,.55,'40,70,160',.30],[.8,.6,.6,'90,50,150',.20],[.45,.85,.7,'20,90,150',.22]].forEach(([nx,ny,nr,c,a],i)=>{
      const cx=W*nx+Math.sin(t*.12+i)*10,cy=H*ny+Math.cos(t*.1+i)*8,r=H*nr*.55;
      const g2=ctx.createRadialGradient(cx,cy,0,cx,cy,r);g2.addColorStop(0,`rgba(${c},${a*nb})`);g2.addColorStop(1,`rgba(${c},0)`);ctx.fillStyle=g2;ctx.fillRect(0,0,W,H)});
    ctx.save();ctx.translate(W*.5,H*.4);ctx.rotate(-.5);
    const mg=ctx.createLinearGradient(0,-H*.09,0,H*.09);mg.addColorStop(0,'rgba(150,180,255,0)');mg.addColorStop(.5,`rgba(150,180,255,${.09*nb})`);mg.addColorStop(1,'rgba(150,180,255,0)');
    ctx.fillStyle=mg;ctx.fillRect(-H,-H*.09,H*2,H*.18);ctx.restore();
  }
  const hz=ease(seg(t,2.6,5.2));
  if(hz>0){const hg=ctx.createLinearGradient(0,H*.55,0,H);hg.addColorStop(0,'rgba(255,140,60,0)');hg.addColorStop(1,`rgba(255,150,70,${.38*hz})`);ctx.fillStyle=hg;ctx.fillRect(0,H*.55,W,H*.45)}
  // stars
  const sfade=1-seg(t,3.6,5.4);
  for(const s of stars){
    const a=out(seg(t,s.t0,s.t0+1.2))*(.55+.45*Math.sin(t*s.tw+s.ph))*sfade;
    if(a<=.01)continue;
    const dx=-t*1.2*(.3+s.r*.4);
    ctx.globalAlpha=a;ctx.fillStyle=s.w?'#ffe9c0':'#cfe3ff';
    const x=((s.x+dx)%W+W)%W;
    ctx.beginPath();ctx.arc(x,s.y,s.r,0,6.283);ctx.fill();
    if(s.r>1.1){ctx.globalAlpha=a*.35;ctx.fillRect(x-s.r*3,s.y-.4,s.r*6,.8);ctx.fillRect(x-.4,s.y-s.r*3,.8,s.r*6)}
  }
  ctx.globalAlpha=1;
  // ball: emerges in penumbra
  const em=ease(seg(t,1.5,3.0));
  const sun=ease(seg(t,3.1,4.3));
  const breathe=1+.012*Math.sin(t*1.6);
  const sc=(.9+.1*out(seg(t,1.4,5.4)))*breathe;
  const fadeOut=ease(seg(t,6.2,7.8));
  ball.style.left=bx+'px';ball.style.top=by+'px';ball.style.width=ball.style.height=bs+'px';ball.style.margin=(-bs/2)+'px 0 0 '+(-bs/2)+'px';
  ball.style.opacity=em*(1-fadeOut);
  ball.style.transform=`scale(${sc*(1+.18*fadeOut)})`;
  const br=.06+.30*em+.64*sun;
  ball.style.filter=`brightness(${br})`;
  b1.style.opacity=sun;
  b0.style.filter=`blur(${(1-sun)*1.1}px) sepia(${1-sun}) hue-rotate(178deg) saturate(${1+3.2*(1-sun)})`;
  // sun: bloom + rays + flare
  if(sun>0&&fadeOut<1){
    ctx.save();ctx.globalCompositeOperation='lighter';
    const rise=out(seg(t,3.1,4.5));
    const R=bs*(.25+.9*rise);
    let rg=ctx.createRadialGradient(sunx,suny,0,sunx,suny,R);
    rg.addColorStop(0,`rgba(255,250,225,${.95*sun*(1-fadeOut)})`);rg.addColorStop(.12,`rgba(255,215,120,${.6*sun*(1-fadeOut)})`);rg.addColorStop(.4,`rgba(255,150,50,${.2*sun*(1-fadeOut)})`);rg.addColorStop(1,'rgba(255,120,30,0)');
    ctx.fillStyle=rg;ctx.fillRect(0,0,W,H);
    // rays
    ctx.translate(sunx,suny);ctx.rotate(t*.05);
    for(let i=0;i<14;i++){const a=i/14*6.283,L=bs*(.5+.6*rnd(i+3))*rise,w=.05+.03*rnd(i+9);
      const lg=ctx.createLinearGradient(0,0,Math.cos(a)*L,Math.sin(a)*L);lg.addColorStop(0,`rgba(255,225,150,${.28*sun*(1-fadeOut)})`);lg.addColorStop(1,'rgba(255,200,100,0)');
      ctx.fillStyle=lg;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(a-w)*L,Math.sin(a-w)*L);ctx.lineTo(Math.cos(a+w)*L,Math.sin(a+w)*L);ctx.fill()}
    ctx.rotate(-t*.05);
    // anamorphic streak
    const sl=ctx.createLinearGradient(-W*.5,0,W*.5,0);sl.addColorStop(0,'rgba(255,200,110,0)');sl.addColorStop(.5,`rgba(255,235,180,${.55*sun*(1-fadeOut)})`);sl.addColorStop(1,'rgba(255,200,110,0)');
    ctx.fillStyle=sl;ctx.fillRect(-W*.5*rise,-1.2,W*rise,2.4);
    // ghost flares along the axis to the centre
    const gx=bx-sunx,gy=by-suny;
    [[.45,.05,'120,190,255'],[.9,.09,'255,200,120'],[1.5,.035,'150,220,255']].forEach(([k,r,c])=>{
      const fx=gx*k,fy=gy*k,rr=bs*r*(0.6+.4*rise);const fg=ctx.createRadialGradient(fx,fy,0,fx,fy,rr);
      fg.addColorStop(0,`rgba(${c},${.28*sun*(1-fadeOut)})`);fg.addColorStop(1,`rgba(${c},0)`);ctx.fillStyle=fg;ctx.beginPath();ctx.arc(fx,fy,rr,0,6.283);ctx.fill()});
    ctx.restore();
    // gold dust
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(const p of dust){const k=t-p.t0;if(k<0||k>p.l*2.2)continue;const d=p.v*k;const a=Math.sin(Math.min(1,k/(p.l*2.2))*3.1416)*.9*(1-fadeOut);
      ctx.globalAlpha=a;ctx.fillStyle='#ffd27a';ctx.beginPath();ctx.arc(sunx+Math.cos(p.a)*d*.6+8*k,suny+Math.sin(p.a)*d*.6-12*k,p.r,0,6.283);ctx.fill()}
    ctx.restore();ctx.globalAlpha=1;
  }
  // slogan
  words.forEach((w,i)=>{const k=out(seg(t,4.5+i*.16,5.2+i*.16));
    w.style.opacity=k*(1-seg(t,6.2,6.9));w.style.transform=`translateY(${(1-k)*8}px)`;w.style.filter=`blur(${(1-k)*4}px)`});
  slg.style.top=(by/H*100+bs/H*100*.62)+'%';
  const sa=ease(seg(t,6.2,8.0));
  sp.style.opacity=1-sa;
}

  var start = performance.now(), done = false;
  function finish() { if (done) return; done = true; sp.style.transition = 'opacity .4s'; sp.style.opacity = 0; setTimeout(function () { sp.remove(); }, 450); }
  function loop() {
    if (done) return;
    var ms = Math.min(DUR, performance.now() - start);
    frame(ms);
    if (ms >= DUR) { finish(); return; }
    requestAnimationFrame(loop);
  }
  sp.addEventListener('click', function () { if (performance.now() - start < DUR - 1300) start = performance.now() - (DUR - 1300); });
  window.addEventListener('resize', init);
  init(); loop();
})();
