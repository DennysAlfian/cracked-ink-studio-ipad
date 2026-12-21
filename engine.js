/* Cracked Ink Studio V1.1 - offline organic mask engine */
(function(global){
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
  function hash(ix,iy,seed){
    let n=(Math.imul(ix|0,374761393)+Math.imul(iy|0,668265263)+Math.imul(seed|0,1442695041))|0;
    n=Math.imul(n^(n>>>13),1274126177);n^=n>>>16;
    return (n>>>0)/4294967295;
  }
  function noise2(x,y,cell,seed){
    const gx=x/cell,gy=y/cell,ix=Math.floor(gx),iy=Math.floor(gy);
    const fx=gx-ix,fy=gy-iy;
    const u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
    const a=hash(ix,iy,seed),b=hash(ix+1,iy,seed),c=hash(ix,iy+1,seed),d=hash(ix+1,iy+1,seed);
    const top=a+(b-a)*u,bot=c+(d-c)*u;
    return top+(bot-top)*v;
  }
  function makeProceduralTile(w,h,y0,s,fullH){
    const canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext("2d",{willReadFrequently:true});
    const image=ctx.createImageData(w,h),d=image.data;
    const seed=(Number(s.seed)||1)>>>0,scale=8+(s.scale/100)*100;
    const offsetX=(s.offsetX||0)*w/100,offsetY=(s.offsetY||0)*fullH/100;
    const density=s.density/100,rough=s.roughness/100,intensity=s.intensity/100;
    const character=s.character||"crack",soft=0.015+(s.softness/100)*0.18;
    let threshold=character==="subtle"?0.70-density*0.42:character==="heavy"?0.52-density*0.42:0.63-density*0.45;
    const warpAmp=scale*(0.12+rough*0.65);
    for(let y=0;y<h;y++){
      const gy=y+y0;
      for(let x=0;x<w;x++){
        const wx=(noise2(x+offsetX+seed%997,gy+offsetY,scale*3.8,seed+71)-0.5)*warpAmp;
        const wy=(noise2(x+offsetX,gy+offsetY+seed%619,scale*3.8,seed+193)-0.5)*warpAmp;
        const xx=x+offsetX+wx,yy=gy+offsetY+wy;
        const coarse=noise2(xx,yy,scale*3.1,seed+11);
        const mid=noise2(xx,yy,scale,seed+29);
        const fine=noise2(xx,yy,Math.max(3,scale*0.24),seed+47);
        let field=coarse*0.52+mid*0.34+fine*0.14;
        if(character==="crack"){
          const ridge=1-Math.abs(mid*2-1);
          field=field*0.42+ridge*0.58;
          threshold=0.70-density*0.42;
        }else if(character==="heavy"){
          field=coarse*0.66+mid*0.24+fine*0.10;
          threshold=0.60-density*0.48;
        }
        let removal=smooth(threshold-soft,threshold+soft,field);
        // Add sparse, irregular micro-abrasion without a repeating tile.
        if(character!=="heavy" && fine>(0.94-rough*0.12) && hash(x,gy,seed+313)>(0.88-rough*0.12)){
          removal=Math.max(removal,0.75);
        }
        const alpha=Math.round(clamp(removal*intensity,0,1)*255);
        const i=(y*w+x)*4;d[i]=255;d[i+1]=255;d[i+2]=255;d[i+3]=alpha;
      }
    }
    ctx.putImageData(image,0,0);return canvas;
  }
  function makeReferenceCanvas(texture,w,h,s){
    const c=document.createElement("canvas");c.width=w;c.height=h;
    const ctx=c.getContext("2d",{willReadFrequently:true});
    const scale=(s.textureScale||100)/100;
    const base=Math.max(w/texture.width,h/texture.height)*scale;
    const dw=texture.width*base,dh=texture.height*base;
    const ox=(s.offsetX||0)*w/100,oy=(s.offsetY||0)*h/100;
    ctx.save();ctx.translate(w/2,h/2);ctx.rotate((s.rotation||0)*Math.PI/180);
    ctx.drawImage(texture,-dw/2+ox,-dh/2+oy,dw,dh);ctx.restore();
    return c;
  }
  async function buildMask(w,h,s,texture,onProgress){
    const mask=document.createElement("canvas");mask.width=w;mask.height=h;
    const mctx=mask.getContext("2d");
    const tileH=128;
    let refData=null;
    if(s.mode==="reference"){
      if(!texture)throw new Error("No reference texture loaded.");
      const ref=makeReferenceCanvas(texture,w,h,s);
      refData=ref.getContext("2d",{willReadFrequently:true}).getImageData(0,0,w,h).data;
    }
    for(let y=0;y<h;y+=tileH){
      const th=Math.min(tileH,h-y);
      let tile;
      if(s.mode==="procedural"){
        tile=makeProceduralTile(w,th,y,s,h);
      }else{
        const c=document.createElement("canvas");c.width=w;c.height=th;
        const ctx=c.getContext("2d"),img=ctx.createImageData(w,th),d=img.data;
        const threshold=s.threshold/100,contrast=1+(s.contrast/100)*2.5,soft=0.015+(s.softness/100)*0.18,intensity=s.intensity/100;
        for(let yy=0;yy<th;yy++)for(let x=0;x<w;x++){
          const src=((y+yy)*w+x)*4;
          const lum=(0.2126*refData[src]+0.7152*refData[src+1]+0.0722*refData[src+2])/255;
          let v=clamp((lum-0.5)*contrast+0.5,0,1);
          if(s.polarity==="dark")v=1-v;
          const removal=smooth(threshold-soft,threshold+soft,v)*intensity;
          const i=(yy*w+x)*4;d[i]=255;d[i+1]=255;d[i+2]=255;d[i+3]=Math.round(clamp(removal,0,1)*255);
        }
        ctx.putImageData(img,0,0);tile=c;
      }
      mctx.drawImage(tile,0,y);
      if(onProgress)onProgress(Math.min(100,Math.round((y+th)/h*100)));
      await new Promise(resolve=>setTimeout(resolve,0));
    }
    return mask;
  }
  async function apply(sourceCanvas,settings,texture,onProgress){
    const w=sourceCanvas.width,h=sourceCanvas.height;
    const output=document.createElement("canvas");output.width=w;output.height=h;
    const ctx=output.getContext("2d");
    ctx.drawImage(sourceCanvas,0,0);
    const mask=await buildMask(w,h,settings,texture,onProgress);
    ctx.globalCompositeOperation="destination-out";
    ctx.drawImage(mask,0,0);
    ctx.globalCompositeOperation="source-over";
    return output;
  }
  global.CrackedInkEngine={apply};
})(window);
