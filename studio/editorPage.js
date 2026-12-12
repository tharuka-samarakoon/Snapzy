// Static offline editor. Only local JPEGs and fixed control names enter this document.
export const editorPage = `<!doctype html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent;user-select:none}
body{margin:0;background:#060607;color:white;font:14px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;height:100vh;display:flex;flex-direction:column;--g:#ffbf48}
button{background:none;border:0;color:inherit;font:600 13px system-ui;padding:10px;min-height:42px;cursor:pointer;white-space:nowrap}
header,nav,.line{display:flex;align-items:center;justify-content:space-between}
header{height:56px;padding:0 7px}header button,.active,#value{color:var(--g)}
#save{background:var(--g);color:#1d1010;border-radius:22px;margin-right:6px;min-height:35px;padding:7px 18px}
main{position:relative;flex:1;min-height:0;display:grid;place-items:center;background:#000;touch-action:none}
canvas{position:absolute;width:100%;height:100%;object-fit:contain}
#note{position:absolute;top:12px;left:50%;transform:translateX(-50%);padding:6px 12px;border-radius:20px;background:#151317cc;white-space:nowrap;font-size:12px}
.line{height:44px;padding:0 8px;color:#ddd}.line button{font-size:12px}
#tools{height:137px;display:flex;justify-content:center;flex-direction:column;gap:5px}
#choices{display:flex;overflow-x:auto;scrollbar-width:none;padding:2px 8px;gap:2px}
#choices button{flex:1;min-width:67px;font-size:11px;color:#c9c8cc;padding:4px}
#choices button.active{color:var(--g)}
#choices i{display:grid;place-items:center;border-radius:50%;margin:0 auto 5px;height:39px;width:39px;font:22px system-ui;border:1px solid #505052;background:#1b1b1e;color:white}
#choices .active i,#choices .active img{border:2px solid var(--g);color:var(--g)}
#choices img{display:block;object-fit:cover;border-radius:9px;width:58px;height:76px;margin:0 auto 6px}
#meter{display:flex;align-items:center;gap:9px;padding:4px 20px;height:48px}#meter[hidden]{display:none}
input{outline:none;accent-color:var(--g);min-width:0;flex:1;margin:0;height:34px;background:repeating-linear-gradient(90deg,#777 0 1px,transparent 1px 8px) center/100% 12px no-repeat}
output{font-weight:600;width:37px;text-align:right;font-variant-numeric:tabular-nums}
nav{border-top:1px solid #252526;justify-content:space-evenly;padding:5px 0 7px;background:#101012}
nav button{display:grid;justify-items:center;gap:5px;font-size:12px;padding:6px;min-width:25%;color:#c4c4c6}
svg{width:23px;height:23px;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round}
button:disabled{opacity:.4}
@media(max-height:620px){#tools{height:118px}header{height:46px}nav{padding:0}.line{height:36px}}
header{display:grid;grid-template-columns:1fr auto 1fr;background:#0e0e10}header strong{display:grid;text-align:center;gap:2px;font-size:14px}header small{font-size:10px;font-weight:500;color:#89dbad}#back{justify-self:start}#save{justify-self:end;margin:0 5px;padding:7px 15px}
#before{position:absolute;right:10px;top:10px;background:#080808ad;color:white;border:1px solid #ffffff30;border-radius:24px;font:500 11px system-ui;min-height:33px;padding:6px 11px;touch-action:none}
#note{top:auto;bottom:10px;background:#161618dd;max-width:95%;white-space:normal}
.line{padding:0 10px;background:#101013;height:42px}.line button{padding:6px 8px;font-size:12px}#check{color:var(--g)}
#looks{display:flex;gap:7px;overflow:auto;scrollbar-width:none;padding:8px 12px 9px;background:#101013}
#looks button{background:#232326;border:1px solid #ffffff12;border-radius:22px;min-height:32px;padding:6px 13px;font-size:12px}
#looks .active{background:#ffbe42;color:#171009}#looks #auto{color:#ffd489;background:#55182b;border-color:#ae7044}
#tools{background:#101013;height:144px;gap:1px;justify-content:center}
#meter{height:57px;padding:4px 21px;position:relative;display:grid;grid-template-columns:1fr auto;gap:0}
#toolname{text-transform:uppercase;font-size:10px;letter-spacing:1.2px;font-weight:650}
#meter input{grid-column:1/3;width:100%;margin:0;appearance:none;background:transparent}
input::-webkit-slider-runnable-track{background:linear-gradient(to right,#414145 var(--start,50%),#ffbe43 var(--start,50%) var(--end,50%),#414145 var(--end,50%));height:4px;border-radius:4px}
input::-webkit-slider-thumb{appearance:none;background:white;height:18px;width:18px;margin-top:-7px;border-radius:50%;box-shadow:0 0 0 2px #ffffff26}
#choices i{background:#242427;border-color:#ffffff1c;font-style:normal}
#choices .active i{background:#483416;border-width:1px}
#choices svg{width:19px;height:19px}
#choices button{min-width:69px}
#undo,#redo{font-size:21px;min-width:36px}
nav{height:57px}nav button{font-size:11px}#tools.compact{height:102px}
@media(max-height:670px){#tools{height:124px}#meter{height:46px}.line{height:35px}#looks{padding-block:5px}nav{height:49px}#choices i{width:32px;height:32px}}
@media(max-width:355px){header strong{font-size:12px}header button{font-size:11px;padding:6px}.line button{padding:5px;font-size:11px}}
</style></head>
<body><header><button id="back">‹ Camera</button><strong>Photo Shoot Studio<small id="status">Ready to edit</small></strong><button id="save">Save</button></header>
<main><canvas></canvas><button id="before">Hold Original</button><span id="note">Loading…</span></main>
<div class="line"><button aria-label="Undo" id="undo">↶</button><button aria-label="Redo" id="redo">↷</button><button id="reset">Reset</button><button id="check">✦ Eagy Check</button><button id="share">Share</button></div>
<div id="looks"></div><section id="tools"><div id="meter"><span id="toolname"></span><output id="value">0</output><input aria-label="Adjustment" type="range" min="-100" max="100" value="0"></div><div id="choices"></div></section>
<nav><button class="active"><svg viewBox="0 0 24 24"><path d="M3 6h4m5 0h9M3 12h10m5 0h3M3 18h5m5 0h8"/><circle cx="9" cy="6" r="2"/><circle cx="16" cy="12" r="2"/><circle cx="10" cy="18" r="2"/></svg><span>Adjust</span></button>
<button><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="6"/><circle cx="8" cy="15" r="6"/><circle cx="16" cy="15" r="6"/></svg><span>Filters</span></button>
<button><svg viewBox="0 0 24 24"><path d="M6 2v16h16M2 6h16v16M9 15L21 3"/></svg><span>Crop</span></button></nav>
<script>
const by=id=>document.getElementById(id), pic=new Image(), view=document.querySelector('canvas'),range=document.querySelector('input')
const tabs=[...document.querySelectorAll('nav button')], controls=['Exposure','Contrast','Color','Warmth','Shadows','Vignette','Highlights'],icons=['☀︎','◐','◒','◈','◑','◎']
const filters=['Original','Vivid','Golden','Film','Y2K','Noir','Dramatic','Vivid Warm','Golden Film']
const crops=['Free','1:1','4:5','9:16','16:9','Rotate','Mirror']
const defaults=()=>({values:[0,0,0,0,0,0,0],x:0,y:0,look:0,crop:0,rotation:0,mirror:false})
let state=defaults(),tab=0,tool=0,si=false,ok=false,frame=0,pending=false
const post=data=>window.ReactNativeWebView.postMessage(JSON.stringify(data))
function draw(c,limit,opt){
 const rot=opt.rotation%2,w=rot?pic.height:pic.width,h=rot?pic.width:pic.height
 const ratio=[w/h,1,.8,9/16,16/9][opt.crop]
 const cw=Math.min(w,h*ratio),ch=cw/ratio,scale=Math.min(1,limit/Math.max(cw,ch))
 c.width=Math.max(1,Math.round(cw*scale));c.height=Math.max(1,Math.round(ch*scale))
 const ctx=c.getContext('2d',{willReadFrequently:true})
 ctx.translate(c.width/2,c.height/2);ctx.scale(opt.mirror?-scale:scale,scale);ctx.rotate(opt.rotation*Math.PI/2);ctx.drawImage(pic,-pic.width/2+opt.x*pic.width,-pic.height/2+opt.y*pic.height)
 const [ev,ct,sat,warm,sh,vig,hi]=opt.values
 if(!opt.look&&!opt.values.some(Boolean))return
 const image=ctx.getImageData(0,0,c.width,c.height),d=image.data
 const exposure=2**(ev/90),contrast=1+ct/110,saturation=1+sat/100
 for(let i=0;i<d.length;i+=4){
 let r=d[i],g=d[i+1],b=d[i+2],y=.3*r+.59*g+.11*b
 if(opt.look===1){r=1.4*r-.4*y;g=1.4*g-.4*y;b=1.4*b-.4*y}
 if(opt.look===2){r=1.12*r+12;g=g*1.03+3;b=b*.81}
 if(opt.look===3){let n=(((Math.imul(i,1664525)>>>8)%251)/251-.5)*30;r=r*.94+17+n;g=g*.93+12+n;b=b*.83+20+n}
 if(opt.look===4){r=1.14*r-9;g=1.05*g-9;b=b*1.16+13}
 if(opt.look===6){r=1.25*r-30;g=1.22*g-25;b=1.17*b-12}
 if(opt.look===7){r=1.25*r-.25*y+10;g=1.18*g-.18*y+3;b=1.18*b-.18*y-9}
 if(opt.look===8){r=r*1.04+19;g=g*.97+11;b=b*.78+8}
 if(opt.look===5)r=g=b=(y-127)*1.15+127
 y=.3*r+.59*g+.11*b
 const x=(i/4%c.width)/c.width-.5,v=Math.floor(i/4/c.width)/c.height-.5
 const bias=127*(1-contrast)+hi*(y/255)**3+sh*(1-y/255)**2-vig*(x*x+v*v)*2
 const gain=contrast*exposure
 d[i]=(y+(r-y)*saturation)*gain+bias+warm*.5
 d[i+1]=(y+(g-y)*saturation)*gain+bias
 d[i+2]=(y+(b-y)*saturation)*gain+bias-warm*.5
 }
 ctx.putImageData(image,0,0)
}
function render(){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>draw(view,950,state))}
const labels=()=>si?["එළිය","වෙනස","වර්ණ","උණුසුම","සෙවණැලි","දාර","දීප්තිය"]:controls
const past=[],future=[]
let baseline='',timer
function snapshot(){return JSON.stringify(state)}
function commit(){
 const next=snapshot()
 if(baseline&&baseline!==next){past.push(baseline);if(past.length>40)past.shift();future.length=0}
 baseline=next;mark();render()
}
function recall(a,b){if(a.length){b.push(snapshot());baseline=a.pop();state=JSON.parse(baseline);mark();render()}}
by('undo').onclick=()=>recall(past,future)
by('redo').onclick=()=>recall(future,past)
function message(text){clearTimeout(timer);by('note').hidden=false;by('note').textContent=text;timer=setTimeout(()=>by('note').hidden=true,2700)}
window.applyTone=({portrait,values})=>{
 state.values=values;state.look=0;tool=0;tab=0;menu();commit()
 by('status').textContent=portrait?(si?'මුහුණට අනුව':'Subject light'):(si?'ආලෝකය අනුව':'Scene light')
 message(si?'සකස් කළා • වෙනස් කළ හැක':'Auto applied • fine-tune below')
}
function quick(){
 const el=by('looks')
 for(const i of [0,-1,7,8,6,5,3,4]){
 const b=document.createElement('button')
 b.textContent=i<0?'✦ AI Auto':i===5?'Noir B&W':filters[i]
 b.dataset.look=i
 if(i<0)b.id='auto'
 else b.onclick=()=>{state.look=i;commit();b.scrollIntoView({inline:'center',block:'nearest'})}
 el.append(b)
 }
}
function menu(){
 const el=by('choices');el.replaceChildren()
 tabs.forEach((b,i)=>b.classList.toggle('active',i===tab))
 by('meter').hidden=tab!==0;by('tools').classList.toggle('compact',tab===2);el.scrollLeft=0
 const names=[labels(),filters,crops][tab]
 names.forEach((name,i)=>{
 const b=document.createElement('button')
 if(tab===1){const thumb=document.createElement('canvas');draw(thumb,140,{...defaults(),look:i});const img=new Image();img.src=thumb.toDataURL();b.append(img)}
 else {const ic=document.createElement('i');ic.textContent=tab===0?icons[i]:['□','◻','▯','▯','▭','↻','⇆'][i];b.append(ic)}
 b.append(name)
 b.onclick=()=>{
 if(!ok||pending)return
 if(tab===0)tool=i
 if(tab===1)state.look=i
 if(tab===2){state.x=0;state.y=0;if(i===5)state.rotation=(state.rotation+1)%4;else if(i===6)state.mirror=!state.mirror;else state.crop=i}
 commit();b.scrollIntoView({inline:'center',block:'nearest',behavior:'smooth'})
 }
 el.append(b)
 })
 mark()
}
function mark(){
 by('undo').disabled=!past.length;by('redo').disabled=!future.length
 by('toolname').textContent=labels()[tool]
 by('status').textContent=si?'සකසන්න සූදානම්':'Ready to edit'
 ;[...by('looks').children].forEach(b=>b.classList.toggle('active',Number(b.dataset.look)===state.look))
 range.style.setProperty('--start',Math.min(50,50+state.values[tool]/2)+'%')
 range.style.setProperty('--end',Math.max(50,50+state.values[tool]/2)+'%')
 range.value=state.values[tool];by('value').textContent=range.value
 ;[...by('choices').children].forEach((b,i)=>b.classList.toggle('active',i===[tool,state.look,state.crop][tab]||(tab===2&&i===6&&state.mirror)))
}
range.oninput=()=>{state.values[tool]=Number(range.value);mark();render()}
range.onchange=commit
tabs.forEach((b,i)=>b.onclick=()=>{if(ok){tab=i;menu()}})
by('reset').onclick=()=>{state=defaults();commit()}
by('back').onclick=()=>post({action:'back'})
let drag=null
function before(e){if(!ok||pending)return;e.currentTarget.setPointerCapture(e.pointerId);cancelAnimationFrame(frame);draw(view,950,defaults());by('note').hidden=false;by('note').textContent=si?'මුල් රූපය':'Original'}
by('before').onpointerdown=before
view.onpointerdown=e=>{
 if(tab!==2||!state.crop)return before(e)
 view.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,a:state.x,b:state.y}
}
view.onpointermove=e=>{
 if(!drag)return
 const q=state.rotation*Math.PI/2,rot=state.rotation%2,ratio=[1,1,.8,9/16,16/9][state.crop]
 const w=rot?pic.height:pic.width,h=rot?pic.width:pic.height
 const cw=Math.min(w,h*ratio),ch=cw/ratio,s=Math.min(view.clientWidth/cw,view.clientHeight/ch)
 const x=(e.clientX-drag.x)*(state.mirror?-1:1)/s,y=(e.clientY-drag.y)/s
 const cap=(v,d)=>Math.max(-d,Math.min(d,v))
 state.x=cap(drag.a+(Math.cos(q)*x+Math.sin(q)*y)/pic.width,Math.max(0,(1-(rot?ch:cw)/pic.width)/2))
 state.y=cap(drag.b+(Math.cos(q)*y-Math.sin(q)*x)/pic.height,Math.max(0,(1-(rot?cw:ch)/pic.height)/2))
 render()
}
by('before').onlostpointercapture=view.onlostpointercapture=()=>{if(drag)commit();drag=null;render();by('note').hidden=true}
quick()
window.done=()=>{pending=false;document.querySelectorAll('input,button').forEach(b=>b.disabled=false);by('undo').disabled=!past.length;by('redo').disabled=!future.length;if(by('note').textContent==='…')by('note').hidden=true}
for(const action of ['auto','check','share','save'])by(action).onclick=()=>{
 if(!ok||pending)return
 pending=true;clearTimeout(timer);document.querySelectorAll('input,button').forEach(b=>b.disabled=true);by('note').hidden=false;by('note').textContent='…'
 setTimeout(()=>{try{
 const changed=JSON.stringify(state)!==JSON.stringify(defaults())
 const out=document.createElement('canvas')
 if(changed)draw(out,action==='auto'||action==='check'?640:2560,action==='auto'?{...state,values:defaults().values,look:0}:state)
 post({action,jpeg:changed?out.toDataURL('image/jpeg',.95).split(',')[1]:null})
 }catch(e){done();post({action:'error'})}},20)
}
window.start=(data,sinhala,preset)=>{
 state.look=Math.max(0,filters.indexOf(preset))
 si=sinhala
 if(si){by('back').textContent='‹ කැමරාව';by('save').textContent='සුරකින්න';by('reset').textContent='මුලට';by('share').textContent='බෙදාගන්න';tabs.forEach((b,i)=>b.lastChild.textContent=['සකසන්න','ෆිල්ටර්','කපන්න'][i])}
 if(si)by('before').textContent='මුල් රූපය'
 pic.onload=()=>{baseline=snapshot();ok=true;by('note').hidden=true;menu();render()}
 pic.onerror=()=>post({action:'error'})
 pic.src='data:image/jpeg;base64,'+data
}
</script></body></html>`;
