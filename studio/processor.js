// Local-only canvas processing. The model is injected separately on first use.
export const html = `<!doctype html><meta name="viewport" content="width=device-width"><body><script>
function canvas(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;return c
}
async function read(data){
 const img=new Image()
 img.src='data:image/jpeg;base64,'+data
 await img.decode()
 return img
}
async function run({type,images,filter}){
 const img=await read(images[0])
 const scale=Math.min(1,(type==='scan'?320:1800)/Math.max(img.width,img.height))
 const c=canvas(Math.round(img.width*scale),Math.round(img.height*scale)),ctx=c.getContext('2d')
 ctx.drawImage(img,0,0,c.width,c.height)
 if(type==='scan'){
 const pixels=ctx.getImageData(0,0,c.width,c.height).data
 const [points=[]]=await detect(c)
 const eyes=points[1]?.[2]>.4&&points[2]?.[2]>.4
 const cx=eyes?(points[1][0]+points[2][0])*c.width/2:0
 const radius=eyes?Math.abs(points[1][0]-points[2][0])*c.width:0
 const cy=eyes?(points[1][1]+points[2][1])*c.height/2+.36*radius:0
 let sum=0,sq=0,cast=0,high=0,face=0,count=0
 const n=pixels.length/4
 for(let i=0;i<n;i++){
 const r=pixels[4*i],g=pixels[4*i+1],b=pixels[4*i+2]
 const y=.299*r+.587*g+.114*b
 sum+=y;sq+=y*y;cast+=r-b;if(y>234)high++
 if(eyes&&(i%c.width-cx)**2+(Math.floor(i/c.width)-cy)**2<radius*radius){count++;face+=y}
 }
 const brightness=sum/n
 return {points,brightness,subject:count>40?face/count:null,spread:Math.sqrt(Math.max(0,sq/n-brightness**2)),cast:cast/n,highlights:high/n}
 }
 if(type==='collage'){
 const n=images.length,cols=n>4?3:2,rows=Math.ceil(n/cols),size=cols===3?600:800
 c.width=cols*size+24;c.height=rows*size+24
 ctx.fillStyle='#fff6eb';ctx.fillRect(0,0,c.width,c.height)
 for(let i=0;i<n;i++){
 const image=i===0?img:await read(images[i])
 const dim=Math.min(image.width,image.height)
 ctx.drawImage(image,(image.width-dim)/2,(image.height-dim)/2,dim,dim,18+i%cols*size,18+Math.floor(i/cols)*size,size-12,size-12)
 }
 if(n%cols){ctx.fillStyle='#72132d';ctx.font='bold 64px sans-serif';ctx.fillText('Snapzy.',c.width-size+60,c.height-size/2)}
 }else{
 const data=ctx.getImageData(0,0,c.width,c.height),d=data.data
 for(let i=0;i<d.length;i+=4){
 let r=d[i],g=d[i+1],b=d[i+2],y=.3*r+.59*g+.11*b
 if(filter==='Film'){let grain=(Math.random()-.5)*31;r=r*.94+17+grain;g=g*.93+12+grain;b=b*.83+20+grain}
 if(filter==='Y2K'){r=1.14*r-9;g=1.05*g-9;b=b*1.16+13}
 if(filter==='Golden'){r=1.12*r+12;g=g*1.03+3;b=b*.81}
 if(filter==='Noir')r=g=b=(y-127)*1.15+127
 if(filter==='Vivid'){r=1.4*r-.4*y;g=1.4*g-.4*y;b=1.4*b-.4*y}
 d[i]=r;d[i+1]=g;d[i+2]=b
 }
 ctx.putImageData(data,0,0)
 }
 return {jpeg:c.toDataURL('image/jpeg',.93).split(',')[1]}
}
window.processJob=async job=>{
 try{window.ReactNativeWebView.postMessage(JSON.stringify({id:job.id,...await run(job)}))}
 catch(e){window.ReactNativeWebView.postMessage(JSON.stringify({id:job.id,error:String(e)}))}
}
</script></body>`;
