const $=id=>document.getElementById(id);
const originalCanvas=$("originalCanvas"),resultCanvas=$("resultCanvas");
const originalCtx=originalCanvas.getContext("2d"),resultCtx=resultCanvas.getContext("2d");
let hasArtwork=false,sourceName="artwork",mode="reference",character="subtle",textureImage=null,textureLabel="342L",customTextureUrl=null,renderTimer=null,renderToken=0,viewMode="split",eraseMask=null,eraseStrokes=[],eraseActive=false,eraseLastPoint=null;
// Independent manual transform state. Slider scale, workspace zoom and manual transform never overwrite one another.
let transformScaleX=1,transformScaleY=1,transformOffsetX=0,transformOffsetY=0,transformSelected=false,transformDrag=null;
// Unified workspace history for precision eraser strokes and transform operations.
let editUndoStack=[],editRedoStack=[];
function editSnapshot(){return {strokes:eraseStrokes.map(st=>({size:st.size,points:st.points.map(pt=>({...pt}))})),sx:transformScaleX,sy:transformScaleY,ox:transformOffsetX,oy:transformOffsetY};}
function updateHistoryButtons(){const u=$("undoEraseBtn"),r=$("redoEraseBtn");if(u)u.disabled=!editUndoStack.length;if(r)r.disabled=!editRedoStack.length;}
function pushEditHistory(before){if(!before)return;editUndoStack.push(before);if(editUndoStack.length>80)editUndoStack.shift();editRedoStack=[];updateHistoryButtons();}
function restoreEditSnapshot(s){eraseStrokes=s.strokes.map(st=>({size:st.size,points:st.points.map(pt=>({...pt}))}));transformScaleX=s.sx;transformScaleY=s.sy;transformOffsetX=s.ox;transformOffsetY=s.oy;rebuildEraseMask();if(hasArtwork)render();clampTransform();applyPreviewZoom();updateEraserButtons();updateHistoryButtons();}
function undoEdit(){if(!editUndoStack.length)return;editRedoStack.push(editSnapshot());restoreEditSnapshot(editUndoStack.pop());}
function redoEdit(){if(!editRedoStack.length)return;editUndoStack.push(editSnapshot());restoreEditSnapshot(editRedoStack.pop());}

const sliderIds=["density","scale","roughness","threshold","contrast","textureScale","rotation","intensity","softness","offsetX","offsetY","bgTolerance","bgSoftness"];
const numericRanges={
 density:[0,100],scale:[0,100],roughness:[0,100],threshold:[0,100],contrast:[0,100],
 textureScale:[25,250],rotation:[-180,180],intensity:[0,100],softness:[0,100],
 offsetX:[-100,100],offsetY:[-100,100],bgTolerance:[0,100],bgSoftness:[0,100]
};
function updateOutputs(){
 sliderIds.forEach(id=>{
  const el=$(id),out=$(id+"Out"),num=$(id+"Number");
  if(out)out.textContent=el.value+(id==="rotation"?"°":"%");
  if(num && document.activeElement!==num)num.value=el.value;
 });
}
function bindNumericControls(){
 sliderIds.forEach(id=>{
  const slider=$(id),num=$(id+"Number"),range=numericRanges[id];
  if(!slider||!num)return;
  num.min=range[0];num.max=range[1];num.step=1;
  num.addEventListener("input",()=>{
   if(num.value==="")return;
   let v=Number(num.value);if(!Number.isFinite(v))return;
   v=Math.max(range[0],Math.min(range[1],v));
   slider.value=String(v);updateOutputs();scheduleRender();
  });
  num.addEventListener("change",()=>{
   let v=Number(num.value);if(!Number.isFinite(v))v=Number(slider.value);
   v=Math.max(range[0],Math.min(range[1],v));
   num.value=String(v);slider.value=String(v);updateOutputs();scheduleRender();
  });
 });
}
const DB_NAME="CrackedInkStudioDB",DB_VERSION=1,STORE_NAME="customTextures";
let dbPromise=null,pickingBackground=false;
function openTextureDB(){
 if(dbPromise)return dbPromise;
 dbPromise=new Promise((resolve,reject)=>{
  const req=indexedDB.open(DB_NAME,DB_VERSION);
  req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains(STORE_NAME))db.createObjectStore(STORE_NAME,{keyPath:"id",autoIncrement:true});};
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
 return dbPromise;
}
async function saveTextureRecord(file){
 const db=await openTextureDB();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE_NAME,"readwrite"),req=tx.objectStore(STORE_NAME).add({name:file.name,blob:file,createdAt:Date.now()});
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
}
async function getTextureRecords(){
 const db=await openTextureDB();
 return new Promise((resolve,reject)=>{
  const req=db.transaction(STORE_NAME,"readonly").objectStore(STORE_NAME).getAll();
  req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error);
 });
}
async function getTextureRecord(id){
 const db=await openTextureDB();
 return new Promise((resolve,reject)=>{
  const req=db.transaction(STORE_NAME,"readonly").objectStore(STORE_NAME).get(Number(id));
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
}
async function deleteTextureRecord(id){
 const db=await openTextureDB();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE_NAME,"readwrite");tx.objectStore(STORE_NAME).delete(Number(id));
  tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
 });
}
async function refreshTextureLibrary(selectId=""){
 const select=$("savedTextureSelect"),main=$("bundledTexture"),records=await getTextureRecords();
 select.innerHTML="";
 const empty=document.createElement("option");empty.value="";empty.textContent=records.length?"Choose saved texture":"No custom textures saved";select.appendChild(empty);
 const oldCustom=main.querySelector('optgroup[data-custom="true"]');if(oldCustom)oldCustom.remove();
 if(records.length){
  records.sort((a,b)=>b.createdAt-a.createdAt);
  const group=document.createElement("optgroup");group.label="Uploaded textures";group.dataset.custom="true";
  for(const rec of records){
   const savedOpt=document.createElement("option");savedOpt.value=String(rec.id);savedOpt.textContent=rec.name;select.appendChild(savedOpt);
   const mainOpt=document.createElement("option");mainOpt.value="custom:"+rec.id;mainOpt.textContent=rec.name+" · Uploaded";group.appendChild(mainOpt);
  }
  main.appendChild(group);
 }
 if(selectId){select.value=String(selectId);main.value="custom:"+selectId;}
 $("removeTextureBtn").disabled=!select.value;
}
async function useSavedTexture(id){
 if(!id)return;
 const rec=await getTextureRecord(id);if(!rec)return;
 const url=URL.createObjectURL(rec.blob),img=new Image();
 img.onload=()=>{
  if(customTextureUrl)URL.revokeObjectURL(customTextureUrl);
  customTextureUrl=url;textureImage=img;textureLabel=rec.name;
  $("textureName").textContent="Uploaded texture: "+rec.name;
  $("texturePreview").src=url;$("texturePreview").classList.remove("hidden");$("texturePreviewEmpty").classList.add("hidden");
  $("savedTextureSelect").value=String(id);$("removeTextureBtn").disabled=false;
  $("bundledTexture").value="custom:"+id;
  setMode("reference");if(hasArtwork)render();
 };
 img.onerror=()=>{URL.revokeObjectURL(url);setStatus("Could not decode uploaded texture. Try a different PNG, JPG or WEBP file.");};
 img.src=url;
}
function hexToRgb(hex){const v=parseInt(hex.slice(1),16);return [(v>>16)&255,(v>>8)&255,v&255];}
function makeBackgroundRemovedCanvas(){
 const c=document.createElement("canvas");c.width=originalCanvas.width;c.height=originalCanvas.height;
 const ctx=c.getContext("2d",{willReadFrequently:true});ctx.drawImage(originalCanvas,0,0);
 if(!$("bgRemoveEnabled").checked)return c;
 const image=ctx.getImageData(0,0,c.width,c.height),d=image.data,target=hexToRgb($("bgColor").value);
 const tolerance=+$("bgTolerance").value/100*441.67,soft=+$("bgSoftness").value/100*110;
 for(let i=0;i<d.length;i+=4){
  if(d[i+3]===0)continue;
  const dr=d[i]-target[0],dg=d[i+1]-target[1],db=d[i+2]-target[2],dist=Math.sqrt(dr*dr+dg*dg+db*db);
  let keep;
  if(soft<=0)keep=dist<=tolerance?0:1;
  else {const t=Math.max(0,Math.min(1,(dist-tolerance)/soft));keep=t*t*(3-2*t);}
  // Decontaminate partially transparent edge pixels to reduce the old background halo.
  if(keep>0.015&&keep<0.995){
   d[i]=Math.max(0,Math.min(255,Math.round((d[i]-target[0]*(1-keep))/keep)));
   d[i+1]=Math.max(0,Math.min(255,Math.round((d[i+1]-target[1]*(1-keep))/keep)));
   d[i+2]=Math.max(0,Math.min(255,Math.round((d[i+2]-target[2]*(1-keep))/keep)));
  }
  d[i+3]=Math.round(d[i+3]*keep);
 }
 ctx.putImageData(image,0,0);return c;
}
function sampleBackgroundColor(ev){
 const rect=originalCanvas.getBoundingClientRect();
 const x=Math.max(0,Math.min(originalCanvas.width-1,Math.floor((ev.clientX-rect.left)/rect.width*originalCanvas.width)));
 const y=Math.max(0,Math.min(originalCanvas.height-1,Math.floor((ev.clientY-rect.top)/rect.height*originalCanvas.height)));
 const px=originalCtx.getImageData(x,y,1,1).data;
 $("bgColor").value="#"+[px[0],px[1],px[2]].map(v=>v.toString(16).padStart(2,"0")).join("");
 pickingBackground=false;$("sampleBgBtn").classList.remove("sample-active");setStatus("Background color sampled. Enable removal to apply it.");scheduleRender();
}
function currentSettings(){return {
 mode,character,density:+$("density").value,scale:+$("scale").value,roughness:+$("roughness").value,
 threshold:+$("threshold").value,contrast:+$("contrast").value,textureScale:+$("textureScale").value,
 rotation:+$("rotation").value,intensity:+$("intensity").value,softness:+$("softness").value,
 polarity:$("polarity").value,seed:1,offsetX:+$("offsetX").value,offsetY:+$("offsetY").value
};}
function setStatus(t){$("status").textContent=t;}
function setMode(next){mode="reference";document.querySelectorAll(".mode").forEach(b=>b.classList.toggle("active",true));$("proceduralPanel").classList.add("hidden");$("referencePanel").classList.remove("hidden");render();}
function defaultPolarity(name){if(name.includes("307")||name.includes("308"))$("polarity").value="dark";else $("polarity").value="light";}
function loadBundledTexture(name){
 if(!name||name.startsWith("custom:"))return;
 if(customTextureUrl){URL.revokeObjectURL(customTextureUrl);customTextureUrl=null;}
 const img=new Image();
 img.onload=()=>{
  textureImage=img;textureLabel=name.replace("Texturelabs_Grunge_","").replace(".jpg","");
  $("textureName").textContent="Bundled texture: "+textureLabel;$("texturePreview").src=img.src;
  $("texturePreview").classList.remove("hidden");$("texturePreviewEmpty").classList.add("hidden");
  $("savedTextureSelect").value="";$("removeTextureBtn").disabled=true;
  defaultPolarity(name);if(hasArtwork)render();
 };
 img.onerror=()=>setStatus("Could not load bundled reference texture: "+name);
 img.src="textures/"+name;
}
function scheduleRender(){if(!hasArtwork)return;clearTimeout(renderTimer);renderTimer=setTimeout(render,100);}
async function render(){
 if(!hasArtwork)return;
 const token=++renderToken,settings=currentSettings();
 if(mode==="reference"&&!textureImage){setStatus("Load a texture reference first.");return;}
 $("downloadBtn").disabled=true;$("exportPngBtn").disabled=true;
 setStatus("Building native-resolution alpha mask…");
 try{
  const preparedCanvas=makeBackgroundRemovedCanvas();
  const output=await CrackedInkEngine.apply(preparedCanvas,settings,textureImage,p=>{if(token===renderToken)setStatus("Processing full resolution… "+p+"%");});
  if(token!==renderToken)return;
  resultCanvas.width=output.width;resultCanvas.height=output.height;
  resultCtx.clearRect(0,0,output.width,output.height);resultCtx.drawImage(output,0,0);
  applyEraseMask();
  $("downloadBtn").disabled=false;$("exportPngBtn").disabled=false;
  setStatus("Ready · "+output.width+" × "+output.height+" px · Native resolution · True alpha removal");
 }catch(err){console.error(err);setStatus("Render failed: "+err.message);}
}
async function loadArtwork(file){
 if(!file)return;
 const ext=(file.name||"").split(".").pop().toLowerCase();
 const supported=["png","jpg","jpeg","webp"];
 if(!supported.includes(ext)&&!/^image\/(png|jpeg|webp)$/i.test(file.type||"")){
  setStatus("Unsupported artwork. Use PNG, JPG or WEBP.");return;
 }
 setStatus("Loading artwork…");
 const url=URL.createObjectURL(file),img=new Image();
 img.onload=()=>{
  try{
   if(!img.naturalWidth||!img.naturalHeight)throw new Error("Image has invalid dimensions.");
   originalCanvas.width=img.naturalWidth;originalCanvas.height=img.naturalHeight;
   resultCanvas.width=img.naturalWidth;resultCanvas.height=img.naturalHeight;
   originalCtx.clearRect(0,0,originalCanvas.width,originalCanvas.height);
   originalCtx.drawImage(img,0,0,originalCanvas.width,originalCanvas.height);
   resultCtx.clearRect(0,0,resultCanvas.width,resultCanvas.height);
   resultCtx.drawImage(img,0,0,resultCanvas.width,resultCanvas.height);
   eraseMask=document.createElement("canvas");eraseMask.width=img.naturalWidth;eraseMask.height=img.naturalHeight;eraseStrokes=[];editUndoStack=[];editRedoStack=[];updateEraserButtons();
   hasArtwork=true;panX=0;panY=0;transformScaleX=1;transformScaleY=1;transformOffsetX=0;transformOffsetY=0;transformSelected=false;
   sourceName=(file.name||"artwork").replace(/\.[^.]+$/, "").trim()||"artwork";
   $("exportFilename").value=sourceName;
   $("emptyState").classList.add("hidden");$("canvasStage").classList.remove("hidden");
   $("fileMeta").textContent=`${file.name||"Artwork"} · ${img.naturalWidth} × ${img.naturalHeight} px`;
   $("resolutionMeta").textContent=`Native output: ${img.naturalWidth} × ${img.naturalHeight} px`;
   $("replaceBtn").disabled=false;
   // Keep the artboard at the source artwork ratio. Export dimensions must not distort the preview.
   $("canvasStage").style.removeProperty("--artboard-ratio");
   updateUpscaleMeta();
   requestAnimationFrame(()=>{applyPreviewZoom();render();});
  }catch(err){console.error(err);setStatus("Artwork load failed: "+err.message);}
  finally{URL.revokeObjectURL(url);}
 };
 img.onerror=()=>{URL.revokeObjectURL(url);setStatus("Could not decode this artwork. Try re-saving it as PNG or JPG.");};
 img.src=url;
}
function getOutputBounds(){
 const preset=$("canvasPreset").value;
 if(preset==="minimum")return [3000,3500];
 if(preset==="large")return [5000,5500];
 if(preset==="square")return [3000,3000];
 return [Math.max(500,Math.min(6000,Number($("topCustomWidth").value)||3000)),Math.max(500,Math.min(6000,Number($("topCustomHeight").value)||3500))];
}
function calculateOutputSize(){
 if(!hasArtwork)return [0,0];
 return getOutputBounds();
}
function updateUpscaleMeta(){
 if(!hasArtwork)return;
 const [w,h]=calculateOutputSize();
 $("upscaleMeta").textContent=`Canvas output: ${w.toLocaleString()} × ${h.toLocaleString()} px${$("upscaleEnabled").checked?" · artwork upscale enabled":" · native artwork size, centered"}`;
}

function crc32(buf){
 let c=-1;for(let i=0;i<buf.length;i++){c^=buf[i];for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xEDB88320:0);}
 return (c^-1)>>>0;
}
function u32(n){return [(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];}
async function add300DpiMetadata(blob,format){
 const bytes=new Uint8Array(await blob.arrayBuffer());
 if(format==="png"){
  const type=new TextEncoder().encode("pHYs"),data=new Uint8Array([...u32(11811),...u32(11811),1]);
  const chunkData=new Uint8Array([...type,...data]),chunk=new Uint8Array([...u32(chunkData.length),...chunkData,...u32(crc32(chunkData))]);
  // Insert pHYs immediately after IHDR.
  const insertAt=8+4+4+13+4, out=new Uint8Array(bytes.length+chunk.length);
  out.set(bytes.slice(0,insertAt),0);out.set(chunk,insertAt);out.set(bytes.slice(insertAt),insertAt+chunk.length);
  return new Blob([out],{type:"image/png"});
 }
 if(format==="jpg"){
  // Add a standards-compliant JFIF APP0 segment declaring 300 DPI.
  const app0=new Uint8Array([0xFF,0xE0,0x00,0x10,0x4A,0x46,0x49,0x46,0x00,0x01,0x02,0x01,0x01,0x2C,0x01,0x2C,0x00,0x00]);
  let offset=2,skipTo=2;
  if(bytes[2]===0xFF&&bytes[3]===0xE0){
   const oldLen=(bytes[4]<<8)|bytes[5];skipTo=4+oldLen;
  }
  const out=new Uint8Array(bytes.length-(skipTo-offset)+app0.length);
  out.set(bytes.slice(0,offset),0);out.set(app0,offset);out.set(bytes.slice(skipTo),offset+app0.length);
  return new Blob([out],{type:"image/jpeg"});
 }
 return blob;
}
function canvasToBlob(canvas,mime,quality){
 return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("Could not encode output image.")),mime,quality));
}
async function createExportCanvas(w,h,format){
 if(!Number.isFinite(w)||!Number.isFinite(h)||w<1||h<1||w>6000||h>6000||w*h>36000000){
  throw new Error("Export dimensions exceed the 36 MP / 6000 px safety limit.");
 }
 const out=document.createElement("canvas");out.width=w;out.height=h;
 const ctx=out.getContext("2d",{alpha:format!=="jpg"});
 if(!ctx)throw new Error("Could not create final export canvas.");
 ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="high";
 if(format==="jpg"){ctx.fillStyle=$("previewBgColor").value||"#ffffff";ctx.fillRect(0,0,w,h);}
 const sw=resultCanvas.width,sh=resultCanvas.height;
 if(!sw||!sh)throw new Error("There is no rendered artwork to export.");
 const userScale=(Number($("artworkScale").value)||100)/100,fit=$("artworkFit").value;
 let dw,dh;
 if(fit==="stretch"){dw=Math.round(w*userScale);dh=Math.round(h*userScale);}
 else{const fitScale=Math.min(w/sw,h/sh);const exportScale=$("upscaleEnabled").checked?fitScale:Math.min(1,fitScale);dw=Math.round(sw*exportScale*userScale);dh=Math.round(sh*exportScale*userScale);}
 dw=Math.max(1,dw);dh=Math.max(1,dh);
 dw=Math.max(1,Math.round(dw*transformScaleX));dh=Math.max(1,Math.round(dh*transformScaleY));
 const boardDisplay=getArtboardDisplaySize($("afterPanel"));
 const dx=Math.round((w-dw)/2 + (boardDisplay.width?transformOffsetX/boardDisplay.width*w:0));
 const dy=Math.round((h-dh)/2 + (boardDisplay.height?transformOffsetY/boardDisplay.height*h:0));
 ctx.save();ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();ctx.drawImage(resultCanvas,dx,dy,dw,dh);ctx.restore();
 return out;
}
function makeExportFilename(){
 const raw=($("exportFilename").value||sourceName||"cracked-ink").trim();
 const safe=raw.replace(/[<>:"/\\|?*\x00-\x1F]/g,"-").replace(/\s+/g," ").replace(/[. ]+$/,"");
 const date=new Date();
 const stamp=[date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
 return `${safe||"cracked-ink"}_${stamp}`;
}
async function validateImageBlob(blob,format,decode=true){
 if(!blob||blob.size<100)throw new Error("Export image is empty or too small.");
 const bytes=new Uint8Array(await blob.slice(0,16).arrayBuffer());
 if(format==="png"){
  const sig=[137,80,78,71,13,10,26,10];
  if(sig.some((v,i)=>bytes[i]!==v))throw new Error("PNG signature validation failed. Export was stopped to avoid a corrupt file.");
 }else if(bytes[0]!==0xFF||bytes[1]!==0xD8){
  throw new Error("JPEG signature validation failed. Export was stopped to avoid a corrupt file.");
 }
 // Decode the raw browser-encoded image BEFORE adding print metadata. Some Chromium builds
 // reject a metadata-rewritten blob in createImageBitmap even when its pixel data is valid.
 if(decode&&window.createImageBitmap){
  let bitmap;
  try{bitmap=await createImageBitmap(blob);}
  catch(err){throw new Error("Browser could not decode the newly exported image. Original canvas was preserved. Details: "+err.message);}
  if(!bitmap.width||!bitmap.height){bitmap.close();throw new Error("Export image dimensions are invalid.");}
  bitmap.close();
 }
 return blob;
}
function getSavePickerOptions(filename,format){
 const mime=format==="jpg"?"image/jpeg":"image/png";
 const ext=format==="jpg"?".jpg":".png";
 return {suggestedName:filename,types:[{description:format==="jpg"?"JPEG image":"PNG image",accept:{[mime]:[ext]}}]};
}
async function saveExportBlob(blob,filename,format,pickerPromise){
 if(pickerPromise){
  const handle=await pickerPromise;
  if(handle){
   const writable=await handle.createWritable();
   await writable.write(blob);
   await writable.close();
   return "saved";
  }
 }
 // Browser fallback: respects Chrome's Downloads location and its "ask where to save" setting.
 const url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download=filename;a.style.display="none";document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
 return "downloaded";
}
async function download(){
 if(!hasArtwork||$("downloadBtn").disabled)return;
 const format=$("exportFormat").value,[w,h]=calculateOutputSize();
 if(w>6000||h>6000||w*h>36000000){setStatus("Export exceeds the 36 MP safety limit. Reduce custom dimensions.");return;}
 const filename=`${makeExportFilename()}-${w}x${h}-300dpi.${format}`;
 // Request the native Save As dialog directly from the click gesture, before async processing.
 let pickerPromise=null;
 if(window.showSaveFilePicker){
  try{
   pickerPromise=window.showSaveFilePicker(getSavePickerOptions(filename,format)).catch(err=>{
    if(err&&err.name==="AbortError")throw err;
    console.warn("Save picker unavailable; using browser download.",err);
    return null;
   });
  }catch(err){if(err&&err.name==="AbortError")return;console.warn("Save picker unavailable; using browser download.",err);}
 }
 $("downloadBtn").disabled=true;$("exportPngBtn").disabled=true;
 try{
  let blob,has300DpiMetadata=false;
  // Offline browser resampling. No AI server or external runtime is required.
  const out=await createExportCanvas(w,h,format);
  blob=await canvasToBlob(out,format==="jpg"?"image/jpeg":"image/png",0.96);
  // Keep the browser-encoded PNG/JPEG byte stream untouched. Binary metadata rewriting
  // previously caused image viewers to reject otherwise valid exports on some systems.
  await validateImageBlob(blob,format,true);
  setStatus("Image prepared and validated. Choose the destination in the Save As dialog…");
  const saveResult=await saveExportBlob(blob,filename,format,pickerPromise);
  setStatus(`Export ${saveResult} · ${format.toUpperCase()} · ${w} × ${h} px · print-size dimensions (300 DPI target) · ${$("upscaleEnabled").checked?"Progressive browser resize":"Native resolution"}`);
 }catch(err){
  if(err&&err.name==="AbortError"){setStatus("Save cancelled. No file was written.");return;}
  console.error(err);setStatus("Export failed: "+(err&&err.message?err.message:String(err)));
 }finally{$("downloadBtn").disabled=false;$("exportPngBtn").disabled=false;}
}
$("browseBtn").onclick=()=>$("fileInput").click();
$("replaceBtn").onclick=()=>$("fileInput").click();
$("fileInput").onchange=e=>loadArtwork(e.target.files[0]);
$("dropzone").addEventListener("dragover",e=>{e.preventDefault();$("dropzone").style.borderColor="#d6ff62";});
$("dropzone").addEventListener("dragleave",()=>$("dropzone").style.borderColor="");
$("dropzone").addEventListener("drop",e=>{e.preventDefault();$("dropzone").style.borderColor="";loadArtwork(e.dataTransfer.files[0]);});
document.querySelectorAll(".mode").forEach(b=>b.onclick=()=>setMode(b.dataset.mode));
document.querySelectorAll(".preset").forEach(b=>b.onclick=()=>{document.querySelectorAll(".preset").forEach(x=>x.classList.remove("active"));b.classList.add("active");character=b.dataset.character;scheduleRender();});
sliderIds.forEach(id=>$(id).addEventListener("input",()=>{updateOutputs();scheduleRender();}));

$("centerPositionBtn").onclick=()=>{ $("offsetX").value=0;$("offsetY").value=0;updateOutputs();scheduleRender(); };
$("resetPositionBtn").onclick=()=>{ $("offsetX").value=0;$("offsetY").value=0;updateOutputs();scheduleRender(); };
$("uploadTextureBtn").onclick=()=>$("textureInput").click();
$("textureInput").onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 const ext=(file.name||"").split(".").pop().toLowerCase();
 if(!["png","jpg","jpeg","webp"].includes(ext)&&!/^image\/(png|jpeg|webp)$/i.test(file.type||"")){setStatus("Texture must be PNG, JPG or WEBP.");return;}
 try{
  const id=await saveTextureRecord(file);
  await refreshTextureLibrary(id);
  await useSavedTexture(id);
  setStatus("Texture uploaded, saved and selected: "+file.name);
 }catch(err){console.error(err);setStatus("Could not save texture in this browser: "+(err.message||err));}
 e.target.value="";
};
$("bundledTexture").onchange=async e=>{
 const value=e.target.value;
 if(value.startsWith("custom:")){await useSavedTexture(value.slice(7));}
 else loadBundledTexture(value);
};
$("savedTextureSelect").onchange=async e=>{
 $("removeTextureBtn").disabled=!e.target.value;
 if(e.target.value){$("bundledTexture").value="custom:"+e.target.value;await useSavedTexture(e.target.value);}
};
$("removeTextureBtn").onclick=async()=>{
 const id=$("savedTextureSelect").value;if(!id)return;
 const rec=await getTextureRecord(id),wasActive=$("bundledTexture").value==="custom:"+id;
 await deleteTextureRecord(id);
 if(wasActive){if(customTextureUrl)URL.revokeObjectURL(customTextureUrl);customTextureUrl=null;textureImage=null;$("bundledTexture").value="Texturelabs_Grunge_342L.jpg";loadBundledTexture("Texturelabs_Grunge_342L.jpg");}
 await refreshTextureLibrary();setStatus("Saved texture removed from local library.");
};
$("polarity").onchange=scheduleRender;
["bgRemoveEnabled","bgColor"].forEach(id=>$(id).addEventListener("change",scheduleRender));
$("sampleBgBtn").onclick=()=>{
 if(!hasArtwork){setStatus("Load artwork before sampling a background color.");return;}
 pickingBackground=true;$("sampleBgBtn").classList.add("sample-active");setStatus("Click a background pixel in the ORIGINAL artwork preview.");
};
originalCanvas.addEventListener("click",ev=>{if(pickingBackground)sampleBackgroundColor(ev);});
let previewZoom=1,panX=0,panY=0,dragState=null;
function getArtboardDisplaySize(panel){
 const pw=Math.max(1,panel.clientWidth),ph=Math.max(1,panel.clientHeight);
 const [aw,ah]=getOutputBounds(),ratio=aw/ah,maxW=pw*.88,maxH=ph*.88;
 let width=Math.min(maxW,maxH*ratio),height=width/ratio;
 if(height>maxH){height=maxH;width=height*ratio;}
 return {width,height};
}
function fitCanvasSize(canvas,panel){
 const board=getArtboardDisplaySize(panel),cw=Math.max(1,canvas.width),ch=Math.max(1,canvas.height);
 if($("artworkFit").value==="stretch")return {width:board.width,height:board.height};
 const scale=Math.min(board.width/cw,board.height/ch);
 return {width:cw*scale,height:ch*scale};
}
function applyPreviewZoom(){
 $("zoomLabel").textContent=Math.round(previewZoom*100)+"%";
 $("zoomSlider").value=String(Math.round(previewZoom*100));
 if(typeof syncWorkspaceScrollbars==="function")syncWorkspaceScrollbars();
 $("artworkScaleOut").textContent=$("artworkScale").value+"%";
 [["originalCanvas","beforePanel","beforeArtboard"],["resultCanvas","afterPanel","afterArtboard"]].forEach(([cid,pid,aid])=>{
  const canvas=$(cid),panel=$(pid),artboard=$(aid);
  if(!canvas||!panel||!artboard||!canvas.width||!canvas.height)return;
  const board=getArtboardDisplaySize(panel);
  artboard.style.width=Math.round(board.width)+"px";artboard.style.height=Math.round(board.height)+"px";
  const fit=fitCanvasSize(canvas,panel),artworkScale=(Number($("artworkScale").value)||100)/100;
  const isResult=cid==="resultCanvas",sx=isResult?transformScaleX:1,sy=isResult?transformScaleY:1;
  const ox=isResult?transformOffsetX:0,oy=isResult?transformOffsetY:0;
  artboard.style.transform=`translate(${panX}px,${panY}px) scale(${previewZoom})`;
  artboard.style.transformOrigin="center center";
  canvas.style.width=Math.max(1,Math.round(fit.width*artworkScale*sx))+"px";canvas.style.height=Math.max(1,Math.round(fit.height*artworkScale*sy))+"px";
  canvas.style.left=`calc(50% + ${ox}px)`;canvas.style.top=`calc(50% + ${oy}px)`;
  canvas.style.transform="translate(-50%,-50%)";
  if(isResult)updateTransformBox(fit.width*artworkScale*sx,fit.height*artworkScale*sy,ox,oy);
 });
}
function setPreviewZoom(v,anchor){
 const old=previewZoom;previewZoom=Math.max(.25,Math.min(4,v));
 if(anchor){const rect=$("dropzone").getBoundingClientRect();const cx=anchor.clientX-rect.left-rect.width/2-panX,cy=anchor.clientY-rect.top-rect.height/2-panY;const ratio=previewZoom/old;panX-=cx*(ratio-1);panY-=cy*(ratio-1);}
 applyPreviewZoom();
}
$("zoomInBtn").onclick=()=>setPreviewZoom(previewZoom*1.15);
$("zoomOutBtn").onclick=()=>setPreviewZoom(previewZoom/1.15);
$("zoomFitBtn").onclick=()=>{panX=0;panY=0;setPreviewZoom(1);};
$("zoomSlider").oninput=e=>setPreviewZoom(Number(e.target.value)/100);
window.addEventListener("resize",()=>{requestAnimationFrame(()=>{updateArtboardRatio();applyPreviewZoom();});});

$("canvasStage").addEventListener("wheel",e=>{
 e.preventDefault();setPreviewZoom(previewZoom*(e.deltaY<0?1.08:1/1.08),e);
},{passive:false});
$("canvasStage").addEventListener("pointerdown",e=>{
 if(e.button!==0||e.target.closest(".artboard")||e.target.closest(".transform-box")||e.target.closest(".compare-divider"))return;
 if(transformSelected){transformSelected=false;updateTransformBox();}
 dragState={x:e.clientX,y:e.clientY,px:panX,py:panY};$("canvasStage").classList.add("panning");$("canvasStage").setPointerCapture(e.pointerId);
});
$("canvasStage").addEventListener("pointermove",e=>{if(!dragState)return;panX=dragState.px+(e.clientX-dragState.x);panY=dragState.py+(e.clientY-dragState.y);applyPreviewZoom();});
["pointerup","pointercancel","lostpointercapture"].forEach(ev=>$("canvasStage").addEventListener(ev,()=>{dragState=null;$("canvasStage").classList.remove("panning");}));
// Photoshop-like transform controls attached to the result artboard.
const transformBox=document.createElement("div");
transformBox.id="transformBox";transformBox.className="transform-box";transformBox.setAttribute("aria-label","Artwork transform handles");
transformBox.innerHTML='<div class="transform-move" title="Drag to move artwork"></div>'+['nw','n','ne','e','se','s','sw','w'].map(h=>`<button type="button" class="transform-handle ${h}" data-handle="${h}" aria-label="Resize artwork ${h}"></button>`).join('');
$("afterArtboard").appendChild(transformBox);
function updateTransformBox(width,height,ox,oy){
 if(!transformBox)return;
 const active=transformSelected&&hasArtwork&&!eraseActive;
 transformBox.classList.toggle("active",active);
 if(!active)return;
 const fit=fitCanvasSize(resultCanvas,$("afterPanel")),baseScale=(Number($("artworkScale").value)||100)/100;
 const w=width||fit.width*baseScale*transformScaleX,h=height||fit.height*baseScale*transformScaleY;
 const x=ox??transformOffsetX,y=oy??transformOffsetY;
 transformBox.style.width=Math.max(8,w)+"px";transformBox.style.height=Math.max(8,h)+"px";
 transformBox.style.left=`calc(50% + ${x}px)`;transformBox.style.top=`calc(50% + ${y}px)`;
 transformBox.style.transform="translate(-50%,-50%)";
}
function clampTransform(){
 const fit=fitCanvasSize(resultCanvas,$("afterPanel")),base=(Number($("artworkScale").value)||100)/100;
 transformScaleX=Math.max(.05,Math.min(20,transformScaleX));transformScaleY=Math.max(.05,Math.min(20,transformScaleY));
 const w=fit.width*base*transformScaleX,h=fit.height*base*transformScaleY;
 // Keep the artwork within the artboard's clipping window while allowing oversize artwork to be cropped at the edges.
 const maxOffsetX=Math.abs(($("afterArtboard").clientWidth-w)/2),maxOffsetY=Math.abs(($("afterArtboard").clientHeight-h)/2);
 transformOffsetX=Math.max(-maxOffsetX,Math.min(maxOffsetX,transformOffsetX));
 transformOffsetY=Math.max(-maxOffsetY,Math.min(maxOffsetY,transformOffsetY));
}
function beginTransform(e,kind){
 if(e.button!==0||!hasArtwork||eraseActive)return;
 e.preventDefault();e.stopPropagation();transformSelected=true;
 const fit=fitCanvasSize(resultCanvas,$("afterPanel")),base=(Number($("artworkScale").value)||100)/100;
 transformDrag={kind,startX:e.clientX,startY:e.clientY,scaleX:transformScaleX,scaleY:transformScaleY,offsetX:transformOffsetX,offsetY:transformOffsetY,w:fit.width*base*transformScaleX,h:fit.height*base*transformScaleY,ratio:(fit.width*base*transformScaleX)/(fit.height*base*transformScaleY),pointerId:e.pointerId};
 transformBox.setPointerCapture(e.pointerId);updateTransformBox();
}
transformBox.addEventListener("pointerdown",e=>beginTransform(e,e.target.dataset.handle||"move"));
transformBox.addEventListener("pointermove",e=>{
 if(!transformDrag||e.pointerId!==transformDrag.pointerId)return;
 e.preventDefault();e.stopPropagation();
 const d=transformDrag,dx=(e.clientX-d.startX)/previewZoom,dy=(e.clientY-d.startY)/previewZoom;
 if(d.kind==="move"){
  transformOffsetX=d.offsetX+dx;transformOffsetY=d.offsetY+dy;
 }else{
  const horizontal=d.kind==="e"||d.kind==="w",vertical=d.kind==="n"||d.kind==="s";
  if(horizontal){const signed=d.kind==="w"?-dx:dx;transformScaleX=d.scaleX*(1+signed/Math.max(1,d.w));}
  else if(vertical){const signed=d.kind==="n"?-dy:dy;transformScaleY=d.scaleY*(1+signed/Math.max(1,d.h));}
  else{
   const sx=1+((d.kind.includes("w")?-dx:dx)/Math.max(1,d.w));
   const sy=1+((d.kind.includes("n")?-dy:dy)/Math.max(1,d.h));
   const factor=Math.max(.05,Math.abs(sx-1)>Math.abs(sy-1)?sx:sy);
   transformScaleX=d.scaleX*factor;transformScaleY=d.scaleY*factor;
  }
  const newW=fitCanvasSize(resultCanvas,$("afterPanel")).width*(Number($("artworkScale").value)||100)/100*transformScaleX;
  const newH=fitCanvasSize(resultCanvas,$("afterPanel")).height*(Number($("artworkScale").value)||100)/100*transformScaleY;
  if(d.kind.includes("e"))transformOffsetX=d.offsetX+(newW-d.w)/2;
  if(d.kind.includes("w"))transformOffsetX=d.offsetX-(newW-d.w)/2;
  if(d.kind.includes("s"))transformOffsetY=d.offsetY+(newH-d.h)/2;
  if(d.kind.includes("n"))transformOffsetY=d.offsetY-(newH-d.h)/2;
 }
 clampTransform();applyPreviewZoom();
});
["pointerup","pointercancel","lostpointercapture"].forEach(ev=>transformBox.addEventListener(ev,e=>{if(transformDrag&&e.pointerId===transformDrag.pointerId){const before=transformDrag.before;transformDrag=null;clampTransform();applyPreviewZoom();pushEditHistory(before);}}));
$("afterArtboard").addEventListener("pointerdown",e=>{if(eraseActive||e.target.closest(".transform-box"))return;transformSelected=true;updateTransformBox();});
// Precision eraser: strokes are stored in source-image pixel coordinates and reapplied after every render.
function updateEraserButtons(){ updateHistoryButtons(); }
function rebuildEraseMask(){
 if(!eraseMask||!resultCanvas.width)return;
 const c=eraseMask.getContext("2d");c.clearRect(0,0,eraseMask.width,eraseMask.height);
 for(const stroke of eraseStrokes){
  if(!stroke.points.length)continue;
  c.save();c.strokeStyle="#fff";c.fillStyle="#fff";c.lineWidth=stroke.size;c.lineCap="round";c.lineJoin="round";
  if(stroke.points.length===1){c.beginPath();c.arc(stroke.points[0].x,stroke.points[0].y,stroke.size/2,0,Math.PI*2);c.fill();}
  else{c.beginPath();c.moveTo(stroke.points[0].x,stroke.points[0].y);for(let i=1;i<stroke.points.length;i++)c.lineTo(stroke.points[i].x,stroke.points[i].y);c.stroke();}
  c.restore();
 }
}
function applyEraseMask(){
 if(!eraseMask||!eraseStrokes.length)return;
 rebuildEraseMask();resultCtx.save();resultCtx.globalCompositeOperation="destination-out";resultCtx.drawImage(eraseMask,0,0);resultCtx.restore();
}
function eraserPoint(e){
 const r=resultCanvas.getBoundingClientRect();
 if(!r.width||!r.height)return null;
 return {x:Math.max(0,Math.min(resultCanvas.width,(e.clientX-r.left)/r.width*resultCanvas.width)),y:Math.max(0,Math.min(resultCanvas.height,(e.clientY-r.top)/r.height*resultCanvas.height))};
}
function paintEraseSegment(a,b){
 const size=Number($("eraserSize").value)||40;
 [eraseMask.getContext("2d"),resultCtx].forEach((c,index)=>{
  c.save();c.strokeStyle="#fff";c.fillStyle="#fff";c.lineWidth=size;c.lineCap="round";c.lineJoin="round";
  if(index===1)c.globalCompositeOperation="destination-out";
  if(!a){c.beginPath();c.arc(b.x,b.y,size/2,0,Math.PI*2);c.fill();}
  else{c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();}
  c.restore();
 });
}
function setWorkspaceTool(tool){
 eraseActive=tool==="eraser";$("afterArtboard").classList.toggle("eraser-active",eraseActive);
 $("resultCanvas").style.pointerEvents=eraseActive?"auto":"none";
 $("eraserToolBtn").classList.toggle("active",eraseActive);$("moveToolBtn").classList.toggle("active",tool==="move");$("transformToolBtn").classList.toggle("active",tool==="transform");
 if(eraseActive){transformSelected=false;updateTransformBox();}else if(tool==="transform"){transformSelected=true;updateTransformBox();}
 setStatus(eraseActive?"Precision eraser active · paint on the result artwork.":tool==="transform"?"Transform tool active · drag artwork or handles.":"Move/select tool active.");
}
$("eraserToolBtn").onclick=()=>setWorkspaceTool(eraseActive?"move":"eraser");
$("moveToolBtn").onclick=()=>setWorkspaceTool("move");
$("transformToolBtn").onclick=()=>setWorkspaceTool("transform");
$("eraserSize").addEventListener("input",()=>{$("eraserSizeOut").textContent=$("eraserSize").value+" px";if(document.activeElement!==$("eraserSizeNumber"))$("eraserSizeNumber").value=$("eraserSize").value;});
$("eraserSizeNumber").addEventListener("input",()=>{const v=Math.max(1,Math.min(500,Number($("eraserSizeNumber").value)||1));$("eraserSize").value=v;$("eraserSizeOut").textContent=v+" px";});
$("undoEraseBtn").onclick=undoEdit;$("redoEraseBtn").onclick=redoEdit;
$("clearEraseBtn")?.addEventListener("click",()=>{const before=editSnapshot();eraseStrokes=[];if(eraseMask)eraseMask.getContext("2d").clearRect(0,0,eraseMask.width,eraseMask.height);if(hasArtwork)render();pushEditHistory(before);updateEraserButtons();});
document.addEventListener("keydown",e=>{
 if(e.ctrlKey||e.metaKey){const key=e.key.toLowerCase();const target=e.target;const typing=target&&(target.isContentEditable||["INPUT","TEXTAREA","SELECT"].includes(target.tagName));
  if(!typing&&key==="z"){e.preventDefault();if(e.shiftKey)redoEdit();else undoEdit();}
  else if(!typing&&(key==="y")){e.preventDefault();redoEdit();}
 }
});
$("resultCanvas").addEventListener("pointerdown",e=>{
 if(!eraseActive||!hasArtwork||e.button!==0)return;e.preventDefault();e.stopPropagation();const pt=eraserPoint(e);if(!pt)return;
 eraseStrokeBefore=editSnapshot();eraseStrokes.push({size:Number($("eraserSize").value)||40,points:[pt]});eraseLastPoint=pt;$("resultCanvas").setPointerCapture(e.pointerId);paintEraseSegment(null,pt);updateEraserButtons();
});
$("resultCanvas").addEventListener("pointermove",e=>{if(!eraseActive||!eraseLastPoint)return;e.stopPropagation();const pt=eraserPoint(e);if(!pt)return;const stroke=eraseStrokes[eraseStrokes.length-1];stroke.points.push(pt);paintEraseSegment(eraseLastPoint,pt);eraseLastPoint=pt;});
["pointerup","pointercancel","lostpointercapture"].forEach(ev=>$("resultCanvas").addEventListener(ev,()=>{if(eraseLastPoint&&eraseStrokeBefore){pushEditHistory(eraseStrokeBefore);eraseStrokeBefore=null;}eraseLastPoint=null;}));

let eraseStrokeBefore=null;
let compareRatio=.5,compareDragging=false;
function applyCompareRatio(){if(viewMode==="after")return;$("afterPanel").style.clipPath=`inset(0 0 0 ${compareRatio*100}%)`;$("compareDivider").style.left=`calc(${compareRatio*100}% - 1px)`;applyPreviewZoom();}
$("compareDivider").addEventListener("pointerdown",e=>{e.stopPropagation();compareDragging=true;$("compareDivider").setPointerCapture(e.pointerId);$("canvasStage").classList.remove("panning");dragState=null;});
$("compareDivider").addEventListener("pointermove",e=>{if(!compareDragging)return;const r=$("canvasStage").getBoundingClientRect();compareRatio=Math.max(.08,Math.min(.92,(e.clientX-r.left)/r.width));applyCompareRatio();});
["pointerup","pointercancel","lostpointercapture"].forEach(ev=>$("compareDivider").addEventListener(ev,()=>{compareDragging=false;}));

function syncCanvasControls(){
 const preset=$("canvasPreset").value;
 $("topCustomDimensions").classList.toggle("hidden",preset!=="custom");
 updateUpscaleMeta();updateArtboardRatio();
}
function updateArtboardRatio(){
 const [aw,ah]=getOutputBounds();
 $("canvasStage").style.setProperty("--artboard-ratio",String(aw/ah));
 applyPreviewZoom();
}
$("canvasPreset").onchange=syncCanvasControls;
["topCustomWidth","topCustomHeight"].forEach(id=>$(id).addEventListener("input",syncCanvasControls));
$("upscaleEnabled").addEventListener("input",()=>{updateUpscaleMeta();updateArtboardRatio();});
$("downloadBtn").onclick=download;
$("exportPngBtn").onclick=()=>{$("exportFormat").value="png";download();};
function updateFormatPreview(){
 const isJpg=$("exportFormat").value==="jpg";
 $("jpgOptions").classList.toggle("hidden",!isJpg);
 const color=$("previewBgColor").value||"#ffffff";
 document.querySelectorAll(".artboard").forEach(board=>{
  const show=$("showPreviewBg").checked;
  board.style.backgroundColor=show?color:"transparent";
  board.classList.toggle("no-preview-bg",!show);
 });
 $("canvasStage").style.setProperty("--artboard-bg",color);
}
$("exportFormat").onchange=updateFormatPreview;
$("previewBgColor").oninput=updateFormatPreview;
$("showPreviewBg").onchange=updateFormatPreview;
$("artworkFit").onchange=()=>{panX=0;panY=0;clampTransform();applyPreviewZoom();};
$("artworkScale").oninput=()=>{clampTransform();applyPreviewZoom();$("artworkScaleOut").textContent=$("artworkScale").value+"%";};
// Place canvas preset/custom dimensions beside workspace controls rather than in the global header.
const canvasMenu=$("canvasSizeMenu");if(canvasMenu&&$("canvasToolbarGroup"))$("canvasToolbarGroup").appendChild(canvasMenu);

// V1.5.5 Adaptive Workspace UI. This layer changes presentation only.
const layoutRoot=document.querySelector(".layout");
const previewToolbar=document.querySelector(".preview-toolbar");
const sidebarEl=document.querySelector(".sidebar");
const toolbarModeBtn=$("toolbarModeBtn"),sidebarModeBtn=$("sidebarModeBtn");
const sidebarShowBtn=$("sidebarShowBtn"),sidebarHideBtn=$("sidebarHideBtn");
let toolbarMode="full",sidebarMode="full";
try{
 toolbarMode=localStorage.getItem("ci155_toolbarMode")==="minimal"?"minimal":"full";
 sidebarMode=["full","compact","hidden"].includes(localStorage.getItem("ci155_sidebarMode"))?localStorage.getItem("ci155_sidebarMode"):"full";
}catch(_){}
function applyToolbarMode(){
 previewToolbar.classList.toggle("toolbar-minimal",toolbarMode==="minimal");
 toolbarModeBtn.textContent=toolbarMode==="minimal"?"Toolbar: Minimal":"Toolbar: Full";
 toolbarModeBtn.setAttribute("aria-pressed",String(toolbarMode==="minimal"));
 try{localStorage.setItem("ci155_toolbarMode",toolbarMode);}catch(_){}
}
function applySidebarMode(){
 sidebarEl.classList.toggle("compact-mode",sidebarMode==="compact");
 layoutRoot.classList.toggle("sidebar-hidden",sidebarMode==="hidden");
 sidebarShowBtn.classList.toggle("hidden",sidebarMode!=="hidden");
 sidebarModeBtn.textContent="Sidebar: "+({full:"Full",compact:"Compact",hidden:"Hidden"}[sidebarMode]);
 sidebarModeBtn.disabled=sidebarMode==="hidden";
 sidebarEl.querySelectorAll(".control-section").forEach((section,index)=>{
  section.classList.toggle("section-collapsed",sidebarMode==="compact"&&index>0);
 });
 try{localStorage.setItem("ci155_sidebarMode",sidebarMode);}catch(_){}
 requestAnimationFrame(()=>{updateArtboardRatio();applyPreviewZoom();});
}
toolbarModeBtn.addEventListener("click",()=>{toolbarMode=toolbarMode==="full"?"minimal":"full";applyToolbarMode();});
sidebarModeBtn.addEventListener("click",()=>{sidebarMode=sidebarMode==="full"?"compact":sidebarMode==="compact"?"hidden":"full";applySidebarMode();});
sidebarHideBtn.addEventListener("click",()=>{sidebarMode="hidden";applySidebarMode();});
sidebarShowBtn.addEventListener("click",()=>{sidebarMode="compact";applySidebarMode();});
sidebarEl.querySelectorAll(".control-section>.section-heading").forEach(heading=>{
 heading.addEventListener("click",()=>{
  if(sidebarMode!=="compact")return;
  heading.parentElement.classList.toggle("section-collapsed");
 });
});
const scrollX=$("workspaceScrollX"),scrollY=$("workspaceScrollY"),scrollbars=$("workspaceScrollbars");
function syncWorkspaceScrollbars(){
 if(scrollX)scrollX.value=String(Math.max(-1200,Math.min(1200,panX)));
 if(scrollY)scrollY.value=String(Math.max(-1200,Math.min(1200,panY)));
 if(scrollbars)scrollbars.classList.toggle("hidden",!hasArtwork);
}
scrollX?.addEventListener("input",()=>{panX=Number(scrollX.value)||0;applyPreviewZoom();});
scrollY?.addEventListener("input",()=>{panY=Number(scrollY.value)||0;applyPreviewZoom();});
applyToolbarMode();applySidebarMode();
updateFormatPreview();$("resultCanvas").style.pointerEvents="none";setWorkspaceTool("move");updateHistoryButtons();
document.querySelectorAll(".view-btn").forEach(b=>b.onclick=()=>{document.querySelectorAll(".view-btn").forEach(x=>x.classList.remove("active"));b.classList.add("active");viewMode=b.dataset.view;$("canvasStage").classList.toggle("single",viewMode==="after");$("beforePanel").classList.toggle("hidden",viewMode==="after");if(viewMode==="split")applyCompareRatio();else applyPreviewZoom();});
$("resetBtn").onclick=()=>{
 transformScaleX=1;transformScaleY=1;transformOffsetX=0;transformOffsetY=0;transformSelected=false;
 $("density").value=42;$("scale").value=48;$("roughness").value=72;$("threshold").value=48;$("contrast").value=68;$("textureScale").value=100;$("rotation").value=0;$("intensity").value=72;$("softness").value=18;$("offsetX").value=0;$("offsetY").value=0;$("bgTolerance").value=35;$("bgSoftness").value=8;$("bgRemoveEnabled").checked=false;
 character="subtle";document.querySelectorAll(".preset").forEach(b=>b.classList.toggle("active",b.dataset.character==="subtle"));
 updateOutputs();render();
};
bindNumericControls();updateOutputs();applyCompareRatio();setPreviewZoom(1);$("proceduralPanel").classList.add("hidden");$("referencePanel").classList.remove("hidden");loadBundledTexture("Texturelabs_Grunge_342L.jpg");
refreshTextureLibrary().catch(err=>{console.warn(err);setStatus("Local texture library unavailable.");});
