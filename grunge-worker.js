self.onmessage = ({data}) => {
  const {image, width, height, p, protect, texture, bg} = data;
  const d=image.data, out=new Uint8ClampedArray(d.length);
  const seed=(p.seed>>>0)||1; let state=seed;
  const rand=()=>{state=(state*1664525+1013904223)>>>0;return state/4294967296};
  const gridSize=Math.max(10,Math.round(p.scale));
  const gw=Math.ceil(width/gridSize)+2, gh=Math.ceil(height/gridSize)+2;
  const grid=new Float32Array(gw*gh); for(let i=0;i<grid.length;i++)grid[i]=rand();
  const noise=(x,y)=>{const gx=x/gridSize+1,gy=y/gridSize+1,ix=Math.floor(gx),iy=Math.floor(gy),fx=gx-ix,fy=gy-iy;
    const a=grid[iy*gw+ix],b=grid[iy*gw+ix+1],c=grid[(iy+1)*gw+ix],e=grid[(iy+1)*gw+ix+1];
    const u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);return (a+(b-a)*u)*(1-v)+(c+(e-c)*u)*v;};
  const segs=[]; const count=Math.round((width*height)/(Math.max(1,p.crackScale)*Math.max(1,p.crackScale))*0.0007*p.cracks);
  for(let i=0;i<count;i++){let x=rand()*width,y=rand()*height,ang=rand()*Math.PI*2,len=(8+rand()*42)*p.crackScale/50;
    for(let j=0;j<3;j++){const nx=x+Math.cos(ang)*len,ny=y+Math.sin(ang)*len;segs.push([x,y,nx,ny]);x=nx;y=ny;ang+=(rand()-.5)*1.4;len*=.72;}}
  const cpx=p.offsetX,cpy=p.offsetY,rad=p.rotation*Math.PI/180,cos=Math.cos(rad),sin=Math.sin(rad);
  const tex=texture?.data,tw=texture?.width||0,th=texture?.height||0;
  const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
  for(let y=0;y<height;y++){
    for(let x=0;x<width;x++){
      const i=(y*width+x)*4, r=d[i],g=d[i+1],b=d[i+2],a=d[i+3];
      let px=x-cpx-width/2,py=y-cpy-height/2,mx=px*cos-py*sin+width/2,my=px*sin+py*cos+height/2;
      const n=noise(mx,my)*.62+noise(mx*2.17+73,my*2.17-19)*.25+noise(mx*4.3-11,my*4.3+41)*.13;
      let distress=1-smooth(.42,.42+p.softness/100*.42+.08,n);
      let crack=0;
      if(p.cracks>0){for(let k=0;k<segs.length;k++){const s=segs[k],vx=s[2]-s[0],vy=s[3]-s[1],den=vx*vx+vy*vy||1,t=Math.max(0,Math.min(1,((mx-s[0])*vx+(my-s[1])*vy)/den)),dx=mx-(s[0]+t*vx),dy=my-(s[1]+t*vy);if(dx*dx+dy*dy<Math.pow(0.7+p.crackWidth*.055,2)){crack=1;break;}}}
      let texVal=0;if(tex&&tw&&th){const tx=Math.abs(Math.floor(mx/width*tw))%tw,ty=Math.abs(Math.floor(my/height*th))%th,ti=(ty*tw+tx)*4;texVal=1-(tex[ti]*.299+tex[ti+1]*.587+tex[ti+2]*.114)/255;}
      const texMix=tex?texVal*p.textureMix/100:0;
      let mask=Math.max(distress*p.amount/100,crack*p.cracks/100,texMix*p.amount/100);
      if(p.speckles){const s=noise(x+7919,y-3571);if(s>1-p.speckles/1000)mask=1;}
      if(bg?.enabled){const dr=r-bg.r,dg=g-bg.g,db=b-bg.b,dist=Math.sqrt(dr*dr+dg*dg+db*db);const cut=1-smooth(bg.tolerance,bg.tolerance+bg.softness,dist);mask=Math.max(mask,cut);}
      const keep=protect&&protect[y*width+x]>0;
      const removal=keep?0:Math.max(0,Math.min(1,mask));
      out[i]=r;out[i+1]=g;out[i+2]=b;out[i+3]=Math.round(a*(1-removal));
    }
    if(y%128===0) self.postMessage({progress:y/height});
  }
  self.postMessage({done:true,image:new ImageData(out,width,height)},[out.buffer]);
};