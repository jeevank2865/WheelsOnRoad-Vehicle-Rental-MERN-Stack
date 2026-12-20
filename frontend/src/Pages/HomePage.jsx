import React,{useContext,useEffect,useRef,useState} from 'react';
import {Heart, ArrowRight, Scale, Link2, X, CalendarDays, MapPin, Search, Check} from 'lucide-react';
import {ApexContext} from '../Context/ApexContext';
import {ApexNavbar} from '../Components/ApexNavbar';

const api='http://localhost:5000/api/trip-options';
const day=86400000;
const iso=t=>new Date(t).toISOString().slice(0,10);
const add=(date,n)=>iso(Date.parse(date)+n*day);
const label=date=>new Date(date).toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const money=n=>Number.isFinite(n)?'₹'+n.toLocaleString('en-IN'):'—';
const toggle=(a,x)=>a.includes(x)?a.filter(y=>y!==x):[...a,x];
const groups=['100–200 cc','Over 200–500 cc','Over 500–1300 cc','Everyday','Luxury','Sports'];
const base={type:'All',group:'',query:'',max:'',order:'Featured',saved:false,available:false};
const params=()=>new URLSearchParams(window.location.hash.slice(6));
const cleanIds=s=>[...new Set((s||'').split(',').filter(v=>/^[0-9a-f]{24}$/.test(v)))];
const tomorrow=()=>iso(Date.now()+19800000+day);
const valid=(a,b)=>[a,b].every(v=>/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&iso(v)===v)&&a>=tomorrow()&&a<=add(tomorrow(),363)&&b>a&&b<=add(a,31);
function initial(){
  const q=params(),a=q.get('start'),b=q.get('end');
  return valid(a,b)?[a,b]:[tomorrow(),add(tomorrow(),2)];
}
function savedIds(){
  try{return cleanIds(localStorage.getItem('wor.favorites'));}catch{return [];}
}
let previousFilters=base;
function usePrices(start,end,refresh){
  const [state,set]=useState({});
  const key=start+'/'+end+'/'+refresh;
  useEffect(()=>{
    if(!valid(start,end))return;
    const abort=new AbortController();
    const timer=setTimeout(async()=>{
      try{
        const res=await fetch(api+'?'+new URLSearchParams({start,end}),{signal:abort.signal});
        if(!res.ok)throw Error();
        const {quotes}=await res.json();
        if(!quotes)throw Error();
        if(!abort.signal.aborted)set({key,quotes});
      }catch{if(!abort.signal.aborted)set({key,error:true});}
    },180);
    return ()=>{clearTimeout(timer);abort.abort();};
  },[start,end,key]);
  return state.key===key?state:{};
}
function Picture({v}){
  return <img key={v._id} src={v.images?.[0]} loading="lazy" alt={v.title}
    onError={e=>{e.currentTarget.style.objectFit='contain';e.currentTarget.alt=v.title+' · Photo unavailable';}}/>;
}
export function FleetPage({onPageChange,onViewVehicle}){
  const {vehicles,loading,lockedVehicles,fetchVehicles}=useContext(ApexContext);
  const [[start,end],dates]=useState(initial);
  const [refresh,recheck]=useState(0);
  const [f,filters]=useState(previousFilters);
  const [saved,save]=useState(savedIds);
  const [ids,compare]=useState(()=>cleanIds(params().get('compare')).slice(0,3));
  const [focus,pin]=useState('');
  const [limit,show]=useState(12);
  const [notice,say]=useState('');
  const modal=useRef(null);
  const chart=useRef(null);
  const shared=useRef(params().get('open')==='1');
  const ok=valid(start,end);
  const days=(Date.parse(end)-Date.parse(start))/day;
  const {quotes,error}=usePrices(start,end,refresh);
  const price=(v,i=0)=>quotes?.[v._id]?.[i];
  const picked=ids.map(id=>vehicles.find(v=>v._id===id)).filter(Boolean);
  const update=patch=>{filters({...f,...patch});show(12);pin('');};
  const url=(open=false)=>{
    const q=new URLSearchParams();
    if(ok){q.set('start',start);q.set('end',end);}
    if(ids.length)q.set('compare',ids.join(','));
    if(open)q.set('open','1');
    return window.location.origin+window.location.pathname+'#trip?'+q;
  };
  const address=url();
  useEffect(()=>{previousFilters=f;},[f]);
  useEffect(()=>{
    window.history.replaceState(null,'',address);
    // Keep the short URL in sync without adding a history entry per edit.

  },[address]);
  useEffect(()=>{
    if(!loading && shared.current && picked.length){
      shared.current=false;modal.current.showModal();
    }
  },[loading,picked.length]);
  useEffect(()=>{
    const reload=()=>recheck(n=>n+1);
    window.addEventListener('focus',reload);
    return ()=>window.removeEventListener('focus',reload);
  },[]);
  async function share(){
    const address=url(true);
    try{await navigator.clipboard.writeText(address);say('Trip link copied');}
    catch{window.prompt('Copy this trip link',address);}
  }
  const heart=id=>{
    const list=toggle(saved,id);save(list);
    try{localStorage.setItem('wor.favorites',list.join(','));}catch{say('Saved for this visit only');}
  };
  const choose=id=>{
    say('');
    const next=toggle(ids,id);
    if(next.length<=3)compare(next);
    if(!next.length)modal.current.close();
  };
  const list=vehicles.filter(v=>{
    if(f.type!=='All'&&v.vehicleType!==f.type)return false;
    if(f.group&&v.category!==f.group)return false;
    if(f.saved&&!saved.includes(v._id))return false;
    if(f.available&&quotes&&price(v)==null)return false;
    if(f.max&&quotes&&(price(v)==null||price(v)>Number(f.max)))return false;
    const hay=[v.title,v.brand,v.category,v.engineCC,v.transmission,v.fuelType].join(' ').toLowerCase();
    return f.query.trim().toLowerCase().split(/\s+/).every(s=>hay.includes(s));
  });
  if(f.order==='Lowest rental')list.sort((a,b)=>(price(a)??Infinity)-(price(b)??Infinity));
  if(f.order==='Lowest deposit')list.sort((a,b)=>a.securityDeposit-b.securityDeposit);
  if(f.order==='Largest engine')list.sort((a,b)=>b.engineCC-a.engineCC);
  const featured=list.find(v=>v._id===focus)||list[0];
  const series=featured&&quotes?.[featured._id];
  const best=series&&Math.min(...series.filter(Number.isFinite));
  const flag=v=>price(v)===null?'Unavailable':price(v)!=null?'Available':error?'Check details':'Unconfirmed';
  const open=v=>{modal.current.close();onViewVehicle(v._id);};
  const highlight=v=>{pin(v._id);chart.current.scrollIntoView({block:'center',behavior:'smooth'});};
  const weekend=()=>{const a=tomorrow(),sat=add(a,(6-new Date(a).getUTCDay()+7)%7);dates([sat,add(sat,2)]);};
  const details=v=><button className="go" disabled={!!lockedVehicles[v._id]} onClick={()=>open(v)}>{lockedVehicles[v._id]?'Temporarily locked':'View Details'} <ArrowRight size={15}/></button>;
  const reset=()=>{update(base);dates(initial());};
  return <div className="wor">
    <style>{styles}</style>
    <ApexNavbar activePage="fleet" onDashboard={onPageChange}/>
    <main className="wrap">
      <div className="hero">
        <section className="intro">
          <span className="eyebrow"><MapPin size={14}/> BENGALURU &nbsp; / &nbsp; DEMO FLEET</span>
          <h1>Plan your <em>ride.</em></h1>
          <p>Compare rental prices for seven pickup dates. Your trip length stays the same.</p>
          <div className="fields">
            <label>Pickup<input type="date" min={tomorrow()} max={add(tomorrow(),363)} value={start} onChange={e=>{
              const a=e.target.value;dates([a,a?add(a,ok?days:2):end]);
            }}/></label>
            <label>Return<input type="date" min={start?add(start,1):tomorrow()} max={start?add(start,31):undefined} value={end} onChange={e=>dates([start,e.target.value])}/></label>
          </div>
          <div className="line"><button onClick={weekend}><CalendarDays size={15}/>Next weekend</button>
            <small>{ok?days+' day'+(days===1?'':'s')+' · ':''}10 am to 10 am IST</small></div>
          {!ok&&<p role="alert">Choose 1–31 days starting tomorrow or later, within one year.</p>}
        </section>
        <section className="panel" ref={chart}>
          <div className="line"><span className="eyebrow">FLEXIBLE DATES</span><button onClick={()=>recheck(n=>n+1)}>Refresh</button></div>
          <h2>{featured?.title || (loading?'Loading fleet…':'No matching rides')}</h2>
          {error?<p role="alert">Live quotes unavailable. Refresh or check the vehicle details.</p>:series&&ok?<>
            <div className="prices">{series.map((value,i)=>{
              const a=add(start,i);
              return <button key={a} disabled={value==null||!valid(a,add(end,i))} aria-pressed={!i}
                aria-label={label(a)+' '+(value==null?'unavailable':money(value))}
                onClick={()=>dates([a,add(end,i)])}>
                <small>{label(a).split(',')[0]}</small><b>{a.slice(-2)}</b>
                <i style={{height:value?Math.round(38*value/Math.max(...series))+2:2,background:value===best?'#70e1bd':'#718099'}}/>
                <strong>{value==null?'Busy':money(value)}</strong>
              </button>;
            })}</div>
            <small className="mint">{!Number.isFinite(best)?'No openings this week':series[0]==null?'Available from '+label(add(start,series.findIndex(Number.isFinite))):series[0]>best?'Save '+money(series[0]-best)+' by starting '+label(add(start,series.indexOf(best))):'Lowest rental for this week'} · Before deposit</small>
          </>:<p>{!ok?'Check your dates.':featured?'Checking availability…':'Adjust your filters to see prices.'}</p>}
        </section>
      </div>
      <section className="tools">
        <div className="line">
          <div className="chips">{['All','Superbike','Car'].map(t=><button key={t} aria-pressed={f.type===t} onClick={()=>update({type:t,group:''})}>{t==='Superbike'?'Bikes':t==='Car'?'Cars':t}</button>)}
          <button aria-pressed={f.saved} onClick={()=>update({saved:!f.saved})}><Heart size={15}/> Saved ({saved.length})</button></div>
          <div className="search"><Search size={17}/><input type="search" aria-label="Search fleet" placeholder="Search BMW, Ducati, Porsche, Yamaha..." value={f.query} onChange={e=>update({query:e.target.value})}/></div>
        </div>
        <div className="chips">{groups.filter((g,i)=>f.type==='All'||(f.type==='Car'?i>=3:i<3)).map(g=><button key={g} aria-pressed={f.group===g} onClick={()=>update({group:f.group===g?'':g})}>{g}</button>)}</div>
        <div className="chips">
          <input aria-label="Maximum trip rental" type="number" placeholder="Max trip rental ₹" min="0" value={f.max} onChange={e=>update({max:e.target.value})}/>
          <select aria-label="Sort rides" value={f.order} onChange={e=>update({order:e.target.value})}>{['Featured','Lowest rental','Lowest deposit','Largest engine'].map(s=><option key={s}>{s}</option>)}</select>
          <label className="inline"><input type="checkbox" checked={f.available} onChange={()=>update({available:!f.available})}/> Available only</label>
          <button onClick={reset}>Clear filters</button>
        </div>
      </section>
      <div className="line results"><h2>{loading?'Loading fleet…':list.length+' rides'}</h2><small>{quotes?'Rental excludes refundable deposit · Availability checked again at booking':'Live price filters apply once quotes load'}</small></div>
      {!loading&&!list.length&&<div className="panel"><h2>{!vehicles.length?'Fleet unavailable':f.saved?'No saved rides match':'No rides match'}</h2><button onClick={!vehicles.length?()=>fetchVehicles():reset}>{!vehicles.length?'Retry':'Show all rides'}</button></div>}
      <div className="rides">{list.slice(0,limit).map(v=>{
        const id=v._id,chosen=ids.includes(id),liked=saved.includes(id);
        return <article key={id}>
          <button className="picture" aria-label={'Open '+v.title} onClick={()=>open(v)}><Picture v={v}/></button>
          <button className="heart" aria-label={'Save '+v.title} aria-pressed={liked} onClick={()=>heart(id)}><Heart fill={liked?'currentColor':'none'} size={19}/></button>
          <div className="body">
            <div className="line"><small>{v.category}</small><small className={price(v)!=null?'mint':''}>{flag(v)}</small></div>
            <h2>{v.title}</h2><p>{[v.engineCC&&v.engineCC+' cc',v.powerHP&&v.powerHP+' hp',v.transmission,v.fuelType].filter(Boolean).join(' · ')}</p>
            <div className="line cost"><div><b>{money(price(v)??v.dailyRate)}</b> <small>{price(v)!=null?'/ '+days+'d':'/ weekday'}</small></div>{details(v)}</div>
            <small>Deposit {money(v.securityDeposit)}{price(v)!=null?' · Total '+money(price(v)+v.securityDeposit):''}</small>
            <div className="line actions"><button aria-pressed={chosen} disabled={!chosen&&ids.length===3} onClick={()=>choose(id)}>{chosen?<Check size={15}/>:<Scale size={15}/>}Compare</button>
            <button onClick={()=>highlight(v)}><CalendarDays size={15}/>Price calendar</button></div>
          </div>
        </article>;
      })}</div>
      {list.length>limit&&<button className="more" onClick={()=>show(n=>n+12)}>Show more rides · {list.length-limit} left</button>}
      {picked.length>0&&<aside className="dock"><div className="chips">{picked.map(v=><button key={v._id} aria-label={'Remove '+v.title} onClick={()=>choose(v._id)}><Picture v={v}/><X size={14}/></button>)}</div>
        <button className="go" onClick={()=>modal.current.showModal()}>Compare {picked.length} / 3</button></aside>}
      <dialog ref={modal} aria-label="Compare rides">
        <div className="line"><h2>Compare rides</h2><button aria-label="Close comparison" onClick={()=>modal.current.close()}><X/></button></div>
        <div className="line"><small>{ok?label(start)+' — '+label(end)+' · 10 am IST':'Choose valid dates'}</small><button onClick={share}><Link2 size={16}/>{notice||'Copy trip link'}</button></div>
        <div style={{overflowX:'auto'}}><table><thead><tr><th>Trip summary</th>{picked.map(v=><th key={v._id}><Picture v={v}/>{v.title}</th>)}</tr></thead>
          <tbody>{[['Availability',flag],['Rental',v=>money(price(v))],['Deposit',v=>money(v.securityDeposit)],['Total',v=>money(price(v)==null?null:price(v)+v.securityDeposit)],['Engine',v=>v.engineCC+' cc'],['Gearbox',v=>v.transmission||'—'],['Power',v=>v.powerHP?v.powerHP+' hp':'—'],['',details],[' ',v=><button onClick={()=>choose(v._id)}>Remove</button>]].map(([k,render])=><tr key={k}><th>{k}</th>{picked.map(v=><td key={v._id}>{render(v)}</td>)}</tr>)}</tbody>
        </table></div>
        <small>Demo prices · Share dates and selected models only. Prices and availability refresh when the link opens.</small>
      </dialog>
    </main>
  </div>;
}
export default FleetPage;
const styles=`
.wor{background:#090d13;color:#f8fafc;min-height:100vh;font-family:Inter,-apple-system,BlinkMacSystemFont,Arial,sans-serif;color-scheme:dark}
.wor *{box-sizing:border-box}
.wor .apex-container,.wor .wrap{max-width:1280px;margin:auto;padding:0 4%}
.wor .wrap{padding-bottom:128px}
.wor .hero,.wor .fields,.wor .rides,.wor .prices{display:grid;gap:18px}
.wor .hero{grid-template-columns: .86fr 1.14fr;padding:44px 0 30px;gap:4%;align-items:center;background:radial-gradient(ellipse at 0 5%,#ff913012,transparent 60%)}
.wor .intro,.wor .panel,.wor article{min-width:0}
.wor .eyebrow,.wor .inline,.wor .line,.wor .chips,.wor .search,.wor .dock,.wor .wrap button{display:flex;align-items:center;gap:8px}
.wor .line,.wor .dock{justify-content:space-between}
.wor .chips,.wor .line{flex-wrap:wrap}
.wor .eyebrow{font-size:11px;color:#ffa563;letter-spacing:2px;font-weight:800}
.wor h1{font-size:clamp(38px,4.4vw,64px);letter-spacing:-.055em;line-height:1.05;margin:16px 0 12px}
.wor em{color:#ff8a37;font-style:normal}
.wor h2{font-size:22px;letter-spacing:-.035em;margin:10px 0}
.wor p,.wor small,.wor .inline{color:#b5c2d3;font-size:14px;line-height:1.5}
.wor small{font-size:13px}
.wor .fields{grid-template-columns:repeat(2,minmax(0,1fr));margin:20px 0 12px;gap:10px}
.wor label{font-size:13px;color:#b5c2d3}
.wor .wrap button,.wor input,.wor select,.wor .search{background:#161e29;border:1px solid #303b4a;border-radius:10px;padding:10px 14px;color:#e3eaf4;font-family:inherit;font-size:13px;font-weight:600}
.wor .wrap button{cursor:pointer;justify-content:center;transition:background .15s,border-color .15s}
.wor .wrap button:hover,.wor .wrap button[aria-pressed=true]{border-color:#f48c42;color:#ffaf73;background:#30221c}
.wor .wrap button:disabled{opacity:.55;cursor:not-allowed}
.wor input[type=date]{display:block;margin-top:6px;width:100%;min-width:0;padding:12px 8px;font-size:14px}
.wor input[type=number]{width:150px}
.wor input[type=checkbox]{accent-color:#ff933e;width:16px;height:16px}
.wor .panel,.wor article,.wor dialog{background:#121923;border:1px solid #2a3544;border-radius:20px;padding:22px}
.wor .panel{background:linear-gradient(125deg,#1b2635,#101620);scroll-margin:88px}
.wor .prices{grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;margin:16px 0}
.wor .prices button{flex-direction:column;padding:12px 0 10px;gap:5px;min-width:0;height:132px}
.wor .prices i{width:35%;border-radius:4px 4px 0 0;margin-top:auto}
.wor .prices b{font-size:18px}
.wor .prices strong{font-size:clamp(10px,1vw,13px);letter-spacing:-.03em}
.wor .mint{color:#79eac6}
.wor .tools{border-block:1px solid #263140;padding:20px 0;display:grid;gap:14px}
.wor .search{width:min(100%,390px);padding:0 12px}
.wor .search input{background:transparent;padding:12px 0;border:0;flex:1;min-width:0}
.wor input::placeholder{color:#a6b4c6}
.wor .results{margin:14px 0}
.wor .rides{grid-template-columns:repeat(auto-fill,minmax(min(310px,100%),1fr))}
.wor article{position:relative;overflow:hidden;padding:0;display:flex;flex-direction:column}
.wor article .picture{width:100%;padding:0;overflow:hidden;border:none;border-radius:0;aspect-ratio:1.8}
.wor article img,.wor th img{width:100%;height:100%;object-fit:cover;transition:transform .3s}
.wor article .picture:hover img{transform:scale(1.04)}
.wor article .heart{position:absolute;right:12px;top:12px;border-radius:50%;padding:10px;background:#0a101bea}
.wor .body{padding:18px;display:flex;flex-direction:column;flex:1}
.wor .body p{margin-bottom:20px}
.wor .cost{margin:auto 0 8px}
.wor .cost b{font-size:23px;letter-spacing:-.04em}
.wor .actions{padding-top:14px;border-top:1px solid #293545;margin-top:15px}
.wor .actions button{padding:9px;font-size:12px;flex:1;white-space:nowrap}
.wor .wrap .go{background:#ff903d;color:#17100a;border:1px solid transparent;font-weight:750}
.wor .wrap .go:hover{background:#ffb06c;color:#17100a}
.wor .more{margin:28px auto}
.wor .dock{position:fixed;bottom:16px;left:50%;transform:translateX(-50%);max-width:96%;padding:9px;background:#202b3af5;border:1px solid #526079;box-shadow:0 8px 34px #000a;border-radius:15px;z-index:40;white-space:nowrap}
.wor .dock .chips{flex-wrap:nowrap}
.wor .dock .chips button{padding:4px;gap:3px}
.wor .dock img{width:46px;height:32px;border-radius:5px;object-fit:cover}
.wor dialog{color:white;width:min(900px,96vw);margin:auto;max-height:92dvh}
.wor dialog::backdrop{background:#02060cd9;backdrop-filter:blur(5px)}
.wor table{width:100%;margin:14px 0;border-collapse:collapse}
.wor th,.wor td{text-align:left;padding:10px 8px;border-bottom:1px solid #314052;font-size:14px}
.wor tbody th{color:#b2c1d3}
.wor thead th:not(:first-child){min-width:150px}
.wor th img{height:110px;display:block;margin-bottom:10px;border-radius:8px}
.wor tbody tr:nth-child(4){color:#81ebca;background:#16302e;font-weight:700}
@media(max-width:970px){.wor .hero{grid-template-columns:1fr;gap:20px;padding-top:24px}.wor .panel{padding:15px}.wor .search{width:100%}}
@media(max-width:650px){.wor header .apex-container{flex-wrap:wrap;height:auto!important;padding-block:10px;gap:8px}.wor header nav{order:3;width:100%;overflow:auto;gap:6px!important}.wor header nav button{white-space:nowrap}.wor header nav button:first-child:last-child{display:none}.wor .wrap{padding-inline:14px}.wor .panel{padding:12px}.wor .prices{gap:3px;overflow:auto;grid-template-columns:repeat(7,minmax(48px,1fr))}.wor .prices strong{font-size:10px}.wor .chips button,.wor .chips select{padding:9px}.wor .dock .chips{gap:3px}.wor .dock img{width:28px}.wor .dock .go{padding:10px 6px}.wor dialog{padding:12px}.wor .apex-container{padding-inline:10px}.wor .inline{font-size:13px}}
`;
