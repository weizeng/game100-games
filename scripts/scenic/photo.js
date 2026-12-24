// Render through a separate camera. Panning a photograph never steers the walker.
const lens=$('lens'),album=$('album'),finder=lens.querySelector('.finder');
let lensPose,lensDrag=null,pendingShot=false,albumFrom,selectedPrint=-1;
let lensDirty=false;
addEventListener('resize',()=>{lensDirty=true});
let prints=readLocal('prints'),persisted=true;
prints=Array.isArray(prints)?prints.filter(p=>typeof p==='string'&&p.startsWith('data:image/jpeg;base64,')).slice(0,6):[];
function openLens(){
 if(mode!=='walk')return;
 rememberTrip();resetInput();mode='photo';
 lensPose=lastView?.slice()||[x,ground(x,z)+1.62,z,yaw,pitch];
 lensDirty=true;
 photoZoom=1;$('changeZoom').textContent='1×';
 const nearest=spots.reduce((a,b)=>hypot(x-a[0],z-a[1])<=hypot(x-b[0],z-b[1])?a:b);
 $('photoLocation').textContent=hypot(x-nearest[0],z-nearest[1])<(place.metres?70:9)?nearest[2]:place.title;
 $('photoStatus').textContent='滑动取景';
 $('play').classList.add('hidden');lens.classList.remove('hidden')
}
function closeLens(){
 lensDrag=null;photoZoom=1;pendingShot=false;
 lens.classList.add('hidden');resume()
}
$('takePhoto').onclick=openLens;$('closeLens').onclick=closeLens;
$('changeZoom').onclick=()=>{
 photoZoom=photoZoom===2?1:photoZoom+.5;
 lensDirty=true;
 $('changeZoom').textContent=photoZoom+'×'
};
$('gridToggle').onclick=()=>{
 const hidden=finder.classList.toggle('hidden');
 $('gridToggle').setAttribute('aria-pressed',String(!hidden))
};
lens.onpointerdown=e=>{
 if(e.target.closest('button')||lensDrag)return;
 lens.setPointerCapture(e.pointerId);lensDrag=[e.pointerId,e.clientX,e.clientY];
 $('photoStatus').textContent=''
};
lens.onpointermove=e=>{
 if(lensDrag?.[0]!==e.pointerId)return;
 const scale=1.6/(min(lens.clientWidth,lens.clientHeight)*photoZoom);
 lensPose[3]-=(e.clientX-lensDrag[1])*scale;
 lensPose[4]=clamp(lensPose[4]+(e.clientY-lensDrag[2])*scale,-1.55,1.55);
 lensDirty=true;
 lensDrag=[e.pointerId,e.clientX,e.clientY]
};
lens.onlostpointercapture=()=>{lensDrag=null};
$('shutter').onclick=()=>{
 if(prints.length>=6){$('photoStatus').textContent='相册已满，请先删除一张';return}
 pendingShot=true
};
// Copy immediately after rendering, before WebGL discards its drawing buffer.
function expose(){
 pendingShot=false;
 const card=document.createElement('canvas'),ink=card.getContext('2d');
 const factor=min(1,880/max(cv.width,cv.height));
 const w=card.width=Math.round(cv.width*factor),h=card.height=Math.round(cv.height*factor);
 const unit=min(w,h)/22;
 try{
  ink.drawImage(cv,0,0,w,h);ink.drawImage(weatherLayer,0,0,w,h);
  const wash=ink.createLinearGradient(0,h-unit*6,0,h);
  wash.addColorStop(0,'#05232700');wash.addColorStop(1,'#052327ef');
  ink.fillStyle=wash;ink.fillRect(0,h-unit*6,w,unit*6);
  ink.fillStyle='#fff4ce';ink.font='bold '+(unit*1.24)+'px KaiTi,serif';
  ink.fillText(place.title,unit,h-unit*2.12);
  ink.font=unit*.7+'px sans-serif';
  ink.fillText($('photoLocation').textContent===place.title?place.subtitle:$('photoLocation').textContent,unit,h-unit);
  ink.fillStyle='#ad3827';ink.fillRect(w-2.6*unit,h-3.38*unit,1.55*unit,2.5*unit);
  ink.fillStyle='#fff9ed';ink.textAlign='center';ink.font='bold '+unit+'px KaiTi,serif';
  [...place.seal].forEach((s,i)=>ink.fillText(s,w-1.83*unit,h+unit*(i-2.32)));
  const data=card.toDataURL('image/jpeg',.81);
  if(!data.startsWith('data:image/jpeg'))throw Error('JPEG');
  prints.unshift(data);persisted=writeLocal('prints',prints);
  $('photoStatus').textContent=(persisted?'已存入游戏相册':'空间不足，仅本次可看')+'　'+prints.length+' / 6';
  if(composition()){
   secretFound=true;
   const saved=writeLocal('secret',true);
   $('composeHint').textContent='私印入册 · 首页解锁「'+place.reward[0]+'」'+(saved?'':'（仅本次）')
  }
  chime([784,1046])
 }catch{$('photoStatus').textContent='拍摄失败，请重试'}
}
function openPrint(i,src){
 selectedPrint=i;$('prints').classList.add('hidden');$('enlarged').src=src;
 $('printView').classList.remove('hidden');$('deletePrint').textContent='删除';
 $('albumTabs').classList.add('hidden')
}
$('manualTab').onclick=()=>{showJournal=false;listPrints()};
$('journalTab').onclick=()=>{showJournal=true;listPrints()};
function listPrints(){
 $('albumTabs').classList.remove('hidden');
 $('manualTab').setAttribute('aria-pressed',String(!showJournal));
 $('journalTab').setAttribute('aria-pressed',String(showJournal));
 $('prints').classList.toggle('journal',showJournal);
 selectedPrint=-1;
 $('printView').classList.add('hidden');$('enlarged').removeAttribute('src');
 const list=$('prints');list.classList.remove('hidden');list.replaceChildren();
 if(showJournal){journalList(list);return}
 $('albumNote').textContent=!persisted?'本次修改未保存，请检查本机空间':prints.length?place.title+'　·　'+prints.length+' / 6　·　仅存于本机':'漫游时点「拍照」，留下第一张风景。';
 prints.forEach((src,i)=>{
  const item=document.createElement('button'),img=new Image();
  img.alt=place.title+'留影 '+(i+1);img.src=src;
  item.append(img);list.append(item);
  item.onclick=()=>openPrint(i,src)
 })
}
function showAlbum(){
 showJournal=!prints.length&&postcards.some(Boolean);albumFrom=mode;mode='album';album.classList.remove('hidden');
 listPrints()
}
$('deletePrint').onclick=()=>{
 if(selectedPrint<0)return;
 if($('deletePrint').textContent==='删除'){$('deletePrint').textContent='确认删除';return}
 if(showJournal){
  postcards[selectedPrint]=null;
  if(!writeLocal('view'+selectedPrint,null))journalSaved=false;
  listPrints();return
 }
 prints.splice(selectedPrint,1);persisted=writeLocal('prints',prints.length?prints:null);
 listPrints()
};
$('albumBtn').onclick=$('openAlbum').onclick=$('lensAlbum').onclick=showAlbum;
$('backPrint').onclick=listPrints;
$('closeAlbum').onclick=()=>{
 album.classList.add('hidden');mode=albumFrom;
 $('photoStatus').textContent=''
};
