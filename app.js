const $=id=>document.getElementById(id);
const input=$("artworkInput"),canvas=$("artCanvas"),ctx=canvas.getContext("2d",{willReadFrequently:true});
let sourceImage=null,sourceName="",zoom=1,toastTimer;
function notify(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove("show"),2400)}
function setStatus(s){$("appStatus").textContent=s}
function fitCanvas(){
 if(!sourceImage)return;
 const frame=$("canvasFrame"),maxW=frame.clientWidth*.9,maxH=frame.clientHeight*.9;
 const ratio=Math.min(maxW/sourceImage.naturalWidth,maxH/sourceImage.naturalHeight,1);
 zoom=ratio;drawPreview();$("zoomLabel").textContent=Math.round(zoom*100)+"%";
}
function drawPreview(){
 if(!sourceImage)return;
 canvas.width=sourceImage.naturalWidth;canvas.height=sourceImage.naturalHeight;
 ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(sourceImage,0,0);
 const frame=$("canvasFrame"),maxW=frame.clientWidth*.94,maxH=frame.clientHeight*.94;
 const fit=Math.min(maxW/canvas.width,maxH/canvas.height,1);
 const scale=Math.min(1,fit)*zoom/Math.max(zoom,0.0001);
 canvas.style.width=(canvas.width*scale)+"px";canvas.style.height=(canvas.height*scale)+"px";
}
function loadFile(file){
 if(!file)return;
 if(!/^image\/(png|jpeg|webp)$/.test(file.type)){notify("Please choose a PNG, JPG or WEBP image.");return}
 const url=URL.createObjectURL(file),img=new Image();
 img.onload=()=>{if(sourceImage&&sourceImage.src.startsWith("blob:"))URL.revokeObjectURL(sourceImage.src);sourceImage=img;sourceName=file.name; $("emptyState").hidden=true;$("canvasStage").hidden=false;$("fileInfo").textContent=file.name+" · "+img.naturalWidth+" × "+img.naturalHeight+" px";$("metadata").textContent="SOURCE: "+file.name+"\nDIMENSIONS: "+img.naturalWidth+" × "+img.naturalHeight+" px";$("exportDimensions").textContent=img.naturalWidth+" × "+img.naturalHeight+" px";setStatus("ARTWORK LOADED");fitCanvas();notify("Artwork loaded at original dimensions.")};
 img.onerror=()=>{URL.revokeObjectURL(url);notify("Could not open this image.")};img.src=url;
}
function exportPNG(){
 if(!sourceImage){notify("Upload artwork first.");return}
 const out=document.createElement("canvas");out.width=sourceImage.naturalWidth;out.height=sourceImage.naturalHeight;
 out.getContext("2d").drawImage(sourceImage,0,0);
 out.toBlob(blob=>{if(!blob){notify("PNG export failed.");return}const a=document.createElement("a"),url=URL.createObjectURL(blob);a.href=url;a.download=(sourceName.replace(/\.[^.]+$/,"")||"artwork")+"_cracked-ink.png";a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);notify("Original-resolution PNG exported.")},"image/png");
}
$("chooseArtwork").onclick=$("uploadArtwork").onclick=()=>input.click();
input.onchange=e=>{loadFile(e.target.files[0]);input.value=""};
$("exportBtn").onclick=$("exportBtn2").onclick=exportPNG;
$("fitBtn").onclick=$("resetView").onclick=()=>{if(sourceImage)fitCanvas()};
$("zoomIn").onclick=()=>{if(!sourceImage)return;zoom=Math.min(3,zoom*1.15);drawPreview();$("zoomLabel").textContent=Math.round(zoom*100)+"%"};
$("zoomOut").onclick=()=>{if(!sourceImage)return;zoom=Math.max(.2,zoom/1.15);drawPreview();$("zoomLabel").textContent=Math.round(zoom*100)+"%"};
window.addEventListener("resize",()=>{if(sourceImage)drawPreview()});
if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").then(()=>setStatus("APP READY")).catch(()=>setStatus("ONLINE MODE")))}
