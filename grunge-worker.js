self.onmessage = ({data}) => {
  const {image, width, height, p, protect, texture, bg} = data;
  const d=image.data, out=new Uint8ClampedArray(d.length);
  const seed=(p.seed>>>0)||1; let state=seed;
  const rand=()=>{state=(state*1664525+1013904223)>>>0;return state/4294967296};
  const gridSize=Math.max(10,Math.round(p.scale));
  const gw=Math.ceil(width/gridSize)+2, gh=Math.ceil(height/gridSize)+2;
  const grid=new Float32Array(gw*gh); for(let i=0;i<grid.length;i++)grid[i]=rand();
  const noise=(x,y)=>{x=Math.max(0,Math.min(width-1,x));y=Math.max(0,Math.min(height-1,y));const gx=x/gridSize+1,gy=y/gridSize+1,ix=Math.floor(gx),iy=Math.floor(gy),fx=gx-ix,fy=gy-iy;
    const a=grid[iy*gw+ix],b=grid[iy*gw+ix+1],c=grid[(iy+1)*gw+ix],e=grid[(iy+1)*gw+ix+1];
    const u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);return (a+(b-a)*u)*(1-v)+(c+(e-c)*u)*v;};
  const crackMap=p.cracks>0?new Uint8Array(width*height):null; const segs=[]; const count=Math.round((width*height)/(Math.max(1,p.crackScale)*Math.max(1,p.crackScale))*0.0007*p.cracks);
  for(let i=0;i<count;i++){let x=rand()*width,y=rand()*height,ang=rand()*Math.PI*2,len=(8+rand()*42)*p.crackScale/50;
    for(let j=0;j<3;j++){const nx=x+Math.cos(ang)*len,ny=y+Math.sin(ang)*len;segs.push([x,y,nx,ny]);x=nx;y=ny;ang+=(rand()-.5)*1.4;len*=.72;}}
  for(const s of segs){let x0=Math.round(s[0]),y0=Math.round(s[1]),x1=Math.round(s[2]),y1=Math.round(s[3]);const dx=Math.abs(x1-x0),sx=x0<x1?1:-1,dy=-Math.abs(y1-y0),sy=y0<y1?1:-1;let err=dx+dy;while(true){const radius=Math.max(1,Math.round(p.crackWidth*.055));for(let oy=-radius;oy<=radius;oy++)for(let ox=-radius;ox<=radius;ox++){const xx=x0+ox,yy=y0+oy;if(xx>=0&&yy>=0&&xx<width&&yy<height)crackMap[yy*width+xx]=1;}if(x0===x1&&y0===y1)break;const e2=2*err;if(e2>=dy){err+=dy;x0+=sx}if(e2<=dx){err+=dx;y0+=sy}}}
  const cpx=p.offsetX,cpy=p.offsetY,rad=p.rotation*Math.PI/180,cos=Math.cos(rad),sin=Math.sin(rad);
  const tex=texture?.data,tw=texture?.width||0,th=texture?.height||0;
  const hashNoise=(x,y)=>{let n=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+(p.seed|0))|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295};
  const smooth=(a,b,x)=>{if(b<=a)return x>=b?1:0;const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
  for(let y=0;y<height;y++){
    for(let x=0;x<width;x++){
      const i=(y*width+x)*4, r=d[i],g=d[i+1],b=d[i+2],a=d[i+3];
      let px=x-cpx-width/2,py=y-cpy-height/2,mx=px*cos-py*sin+width/2,my=px*sin+py*cos+height/2;
      const n=noise(mx,my)*.62+noise(mx*2.17+73,my*2.17-19)*.25+noise(mx*4.3-11,my*4.3+41)*.13;
      let distress=1-smooth(.42,.42+p.softness/100*.42+.08,n);
      const cx=Math.max(0,Math.min(width-1,Math.round(mx))),cy=Math.max(0,Math.min(height-1,Math.round(my)));const crack=p.cracks>0?crackMap[cy*width+cx]:0;
      let texVal=0;if(tex&&tw&&th){
        // V1.5.5 reference workflow: map one texture across the artwork (never tile it),
        // scale it around the canvas centre, and apply the selected light/dark polarity.
        const refScale=Math.max(0.01,(p.textureScale||100)/100);
        const cover=Math.max(width/tw,height/th)*refScale;
        const dx=(mx-width/2)/cover+tw/2,dy=(my-height/2)/cover+th/2;
        if(dx>=0&&dy>=0&&dx<tw&&dy<th){
          const tx=Math.min(tw-1,Math.floor(dx)),ty=Math.min(th-1,Math.floor(dy)),ti=(ty*tw+tx)*4;
          let lum=(tex[ti]*.2126+tex[ti+1]*.7152+tex[ti+2]*.0722)/255;
          const contrast=1+(p.textureContrast===undefined?0.68:p.textureContrast/100)*2.5;
          lum=Math.max(0,Math.min(1,(lum-.5)*contrast+.5));
          if(p.texturePolarity==="dark")lum=1-lum;
          const threshold=(p.textureThreshold===undefined?48:p.textureThreshold)/100;
          const softness=.015+(p.softness/100)*.18;
          texVal=smooth(threshold-softness,threshold+softness,lum);
        }
      }
      const texMix=tex?texVal*p.textureMix/100:0;
      let mask=Math.max(distress*p.amount/100,crack*p.cracks/100,texMix*p.amount/100);
      if(p.speckles){const s=hashNoise(x,y);if(s>1-p.speckles/1000)mask=1;}
      if(bg?.enabled){const dr=r-bg.r,dg=g-bg.g,db=b-bg.b,dist=Math.sqrt(dr*dr+dg*dg+db*db);const cut=1-smooth(bg.tolerance,bg.tolerance+bg.softness,dist);mask=Math.max(mask,cut);}
      const keep=protect&&protect[y*width+x]>0;
      const removal=keep?0:Math.max(0,Math.min(1,mask*(p.removalStrength===undefined?1:p.removalStrength/100)));
      out[i]=r;out[i+1]=g;out[i+2]=b;out[i+3]=Math.round(a*(1-removal));
    }
    if(y%128===0) self.postMessage({progress:y/height});
  }
  self.postMessage({done:true,image:new ImageData(out,width,height)},[out.buffer]);
};