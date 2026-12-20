import React, { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import views from './modelPhotos.json';

const control = {
  position:'absolute', display:'grid', placeItems:'center', width:42, height:42,
  background:'rgba(15,17,21,.85)', color:'white', border:'1px solid #ffffff55',
  borderRadius:'50%', cursor:'pointer', zIndex:2
};
const link = {color:'#ffb679', overflowWrap:'anywhere'};

export const VehicleGallery = ({images = [], title = ''}) =>
  <Gallery key={title + (images?.[0] || '')} images={images} title={title} />;

function Gallery({images, title}) {
  const [selected, select] = useState(0);
  const [failed, setFailed] = useState([]);
  const [large, enlarge] = useState(false);
  const dialog = useRef(null);
  const touch = useRef(null);
  const extra = Object.prototype.hasOwnProperty.call(views,title) ? views[title] : [];
  const slides = [...(images || []).filter(Boolean).map(src=>[src]), ...extra]
    .filter(([src])=>!failed.includes(src));
  const total = slides.length;
  const current = selected < total ? selected : 0;
  const [src, author, license, terms, source] = slides[current] || [];
  const go = delta => select((current + delta + total) % total);
  const discard = url => setFailed(prev=>prev.includes(url) ? prev : [...prev,url]);
  const keys = e => {
    if(total < 2) return;
    if(e.key==='ArrowRight' || e.key==='ArrowLeft'){
      e.preventDefault();
      go(e.key==='ArrowRight'?1:-1);
    }
  };
  const close = () => {dialog.current?.close(); enlarge(false);};
  const renderSlide = full => (
    <div style={{position:'relative',height:full?'72dvh':'clamp(230px, 50vw, 455px)',background:'#101318',borderRadius:16,overflow:'hidden',touchAction:'pan-y pinch-zoom'}}
      onTouchStart={e=>{touch.current=e.touches.length===1 ? e.touches[0] : null;}}
      onTouchEnd={e=>{
        const start=touch.current;
        touch.current=null;
        if(!start || total<2) return;
        const dx=e.changedTouches[0].clientX-start.clientX;
        if(Math.abs(dx)>48 && Math.abs(dx)>Math.abs(e.changedTouches[0].clientY-start.clientY)) go(dx<0?1:-1);
      }}>
      {src ? <img key={src} src={src} alt={title+' view '+(current+1)} onError={()=>discard(src)}
        style={{width:'100%',height:'100%',objectFit:'contain'}}/> : <p>Photo unavailable</p>}
      {total>1 && <>
        <button type="button" aria-label="Previous photo" style={{...control,left:10,top:'calc(50% - 21px)'}} onClick={()=>go(-1)}><ChevronLeft/></button>
        <button type="button" aria-label="Next photo" style={{...control,right:10,top:'calc(50% - 21px)'}} onClick={()=>go(1)}><ChevronRight/></button>
        <span aria-live="polite" style={{position:'absolute',bottom:10,right:12,padding:'4px 12px',borderRadius:18,background:'#101318dc',color:'white'}}>{current+1} / {total}</span>
      </>}
      {(src || full) && <button type="button" style={{...control,top:10,right:10}} aria-label={full?'Close gallery':'Fullscreen'}
        onClick={full?close:()=>{enlarge(true);dialog.current.showModal();}}>{full?<X/>:<Maximize2 size={19}/>}</button>}
    </div>
  );
  const caption = <div style={{marginTop:10,color:'#bac4d3',fontSize:13,lineHeight:1.5,overflowWrap:'anywhere'}}>
    {source ? <><a style={link} href={source} target="_blank" rel="noreferrer">Photo by {author}</a> · {terms?<a style={link} href={terms} target="_blank" rel="noreferrer">{license}</a>:license} · Model family photo · Year and variant may differ.</> : src?'Cover photo · See photo credits below.':null}
  </div>;
  return <section aria-label={title+' photo gallery'} tabIndex={0} onKeyDown={keys} style={{marginBottom:28}}>
    {renderSlide(false)}
    {total>1 && <div style={{display:'flex',gap:8,overflowX:'auto',padding:'12px 2px 2px'}}>
      {slides.map(([url],i)=><button type="button" key={url} aria-label={'Show photo '+(i+1)} aria-pressed={i===current}
        onClick={()=>select(i)} style={{padding:2,background:'#101318',borderRadius:10,border:'2px solid '+(i===current?'#ff913e':'#343b46'),cursor:'pointer',flex:'0 0 clamp(62px,19%,110px)'}}>
        <img src={url} alt="" onError={()=>discard(url)} style={{display:'block',objectFit:'cover',borderRadius:6,width:'100%',aspectRatio:'4/3'}}/>
      </button>)}
    </div>}
    {caption}
    {total<2 && <a style={{...link,display:'inline-block',marginTop:10}} target="_blank" rel="noreferrer"
      href={'https://www.google.com/search?tbm=isch&q='+encodeURIComponent(title+' photos')}>Find more {title} photos ↗</a>}
    <dialog ref={dialog} aria-label={title+' enlarged photos'} onClose={()=>enlarge(false)}
      style={{background:'#101318',color:'white',padding:12,border:0,borderRadius:16,width:'94vw',maxWidth:1400}}>
      {large && <>{renderSlide(true)}{caption}</>}
    </dialog>
  </section>;
}
