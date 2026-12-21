import {Security,BookingActions,paymentLabel} from '../Components/RentalTools';
import React,{useContext,useEffect,useState} from 'react';
import {ArrowLeft,ArrowRight,ArrowUpRight,Bike,Car,CalendarDays,Check,ChevronDown,Clock,Copy,LogOut,MapPin,RefreshCw,Search,X} from 'lucide-react';
import {ApexContext} from '../Context/ApexContext';

const endpoint=(['localhost','127.0.0.1'].includes(window.location.hostname)?'http://localhost:5000':'https://wheelsonroad-api.onrender.com')+'/api/bookings/mybookings';
const money=n=>Number.isFinite(n)?'₹'+n.toLocaleString('en-IN'):'—';
const date=d=>d && Number.isFinite(Date.parse(d))?new Date(d).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric'}):'—';
const phases={'Active (Rented)':'In progress','Pending Approval':'Pending',Confirmed:'Confirmed',Completed:'Completed',Cancelled:'Cancelled'};
const filters=['All',...Object.values(phases)];
const phase=b=>phases[b.status]||b.status;
const rank=b=>({'In progress':0,Confirmed:1,Pending:1}[phase(b)]??2);
function order(a,b){
  return rank(a)-rank(b)||(rank(a)===2?Date.parse(b.startDate)-Date.parse(a.startDate):Date.parse(a.startDate)-Date.parse(b.startDate));
}

function Trip({b,refresh}){
  const v=b.vehicle||{},Icon=v.vehicleType==='Superbike'?Bike:Car;
  const [failed,setFailed]=useState(false);
  const [copy,setCopy]=useState('Copy ID');
  const deposit=b.securityDeposit;
  const copyId=async()=>{
    try{await navigator.clipboard.writeText(b._id);setCopy('Copied');}
    catch{setCopy('Select ID manually');}
  };
  return <article>
    <div className="tripBody">
      <div className="shot">{v.images?.[0]&&!failed?<img alt={v.title||'Booked vehicle'} src={v.images[0].startsWith('/uploads/')?new URL(v.images[0],endpoint).href:v.images[0]} onError={()=>setFailed(true)}/>:<Icon size={58} strokeWidth={1.3}/>}</div>
      <div className="itinerary">
        <div className="pair"><h2>{v.title||'Vehicle unavailable'}</h2><span className="badge" data-state={phase(b)}>{phase(b)}</span></div>
        <div className="place"><MapPin size={15}/>{b.station||v.locationBranch||'Branch not listed'}<i/><Clock size={14}/>{b.totalDays} {b.totalDays===1?'day':'days'}</div>
        <div className="dates"><div><small>Pick-up</small>{date(b.startDate)}<small>{new Date(b.startDate).toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit",timeZone:"Asia/Kolkata"})} IST</small></div><div className="path"><ArrowRight size={18}/></div><div><small>Return</small>{date(b.endDate)}<small>{new Date(b.endDate).toLocaleTimeString("en-IN",{hour:"numeric",minute:"2-digit",timeZone:"Asia/Kolkata"})} IST</small></div></div>
      </div>
      <div className="fare"><small>Booking total</small><strong>{money(b.totalCost)}</strong><span data-payment={b.paymentStatus}>{paymentLabel(b)}</span></div>
    </div>
    <details>
      <summary><span>#{b._id.slice(-6).toUpperCase()}</span><b>Booking details <ChevronDown size={17}/></b></summary>
      <div className="breakdown">
        <div><small>Booking ID</small><code>{b._id}</code><button onClick={copyId} aria-live="polite">{copy==='Copied'?<Check size={14}/>:<Copy size={14}/>}{copy}</button></div>
        <div><small>Booked on</small>{date(b.createdAt)}</div>
        <div><small>Rental charge</small>{money(Number.isFinite(deposit)&&Number.isFinite(b.totalCost)?b.totalCost-deposit:null)}</div>
        <div><small>Security deposit</small>{money(deposit)}</div>
      </div>
    </details>
    <BookingActions b={b} refresh={refresh}/>
  </article>;
}

export const DashboardPage=({onPageChange})=>{
  const {user,logout}=useContext(ApexContext);
  const [rows,setRows]=useState([]);
  const [filter,setFilter]=useState('All');
  const [query,setQuery]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(true);
  const [version,refresh]=React.useReducer(n=>n+1,0);
  useEffect(()=>{
    const controller=new AbortController();
    const token=localStorage.getItem('apexlease_token');
    let current=true;
    setBusy(true);setError('');
    const timer=setTimeout(()=>controller.abort(),25000);
    async function load(){
      try{
        if(!token)throw Error('auth');
        const res=await fetch(endpoint,{signal:controller.signal,headers:{Authorization:'Bearer '+token},cache:'no-store'});
        if(!res.ok)throw Error(res.status===401?'auth':'request');
        const records=await res.json();
        if(!Array.isArray(records))throw Error('format');
        if(current)setRows(records.sort(order));
      }catch(err){
        if(current){
          setError(err.message==='auth'?'Sign in again to view your bookings.':'We couldn’t load your bookings. Please try again.');
          setRows([]);
        }
      }finally{clearTimeout(timer);if(current)setBusy(false);}
    }
    load();
    return ()=>{current=false;clearTimeout(timer);controller.abort();};
  },[version,user?._id]);
  const home=()=>onPageChange('fleet');
  const matches=rows.filter(b=>[b._id,b.vehicle?.title,b.vehicle?.locationBranch].join(' ').toLowerCase().includes(query.trim().replace(/^#/,'').toLowerCase()));
  const list=matches.filter(b=>filter==='All'||phase(b)===filter);
  const paid=rows.filter(b=>b.paymentStatus==='CONFIRMED'&&b.status!=='Cancelled'&&Number.isFinite(b.totalCost)&&Number.isFinite(b.securityDeposit));
  const browse=<button className="cta" onClick={home}>Explore fleet <ArrowUpRight size={18}/></button>;
  return <div className="worTrips">
    <style>{styles}</style>
    <header><div className="wrap pair">
      <button className="word" onClick={home} aria-label="WheelsOnRoad home">
        <svg width="43" height="30" viewBox="0 0 46 30" aria-hidden="true"><path d="M1 3h8l4 15L22 3h7l2 15L39 3h7L32 28h-7l-2-14-9 14H7Z" fill="#ff782f"/></svg>Wheels<span>On</span>Road
      </button>
      <nav><Security/><button onClick={home}><ArrowLeft size={16}/> Fleet</button>{user?.role==='admin'&&<button onClick={()=>onPageChange('admin')}>Admin</button>}<button aria-label="Sign out" title="Sign out" onClick={()=>{logout();home();}}><LogOut size={17}/></button></nav>
    </div></header>
    <main className="wrap">
      <div className="caption"><span/> My account</div>
      <div className="pair title"><h1>My bookings</h1><button className="reload" disabled={busy} onClick={refresh} aria-label="Refresh bookings"><RefreshCw size={16}/><span>Refresh</span></button></div>
      {error?<div className="notice" role="alert">{error}<button onClick={refresh}>Try again</button></div>:busy&&!rows.length?<div className="notice" role="status">Loading your bookings…</div>:!rows.length?
        <section className="welcome"><CalendarDays size={32}/><h2>No bookings yet</h2><p>Choose a bike or car for your first trip. Your dates, pick-up branch and payment details will appear here.</p>{browse}</section>:
        <>
          <div className="tools">
            <label><Search size={18}/><input type="search" placeholder="Vehicle, branch or booking ID" aria-label="Search bookings" value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button aria-label="Clear search" onClick={()=>setQuery('')}><X size={16}/></button>}</label>
            {browse}
          </div>
          <div className="filters" role="group" aria-label="Booking status">{filters.map(f=><button key={f} aria-pressed={filter===f} onClick={()=>setFilter(f)}>{f}<span>{f==='All'?matches.length:matches.filter(b=>phase(b)===f).length}</span></button>)}</div>
          <div role="status" className="sr">{busy?'Refreshing':list.length+(list.length===1?' booking':' bookings')}</div>
          {list.length?list.map(b=><Trip key={b._id+b.startDate} b={b} refresh={refresh}/>):<div className="notice">No matching bookings<button onClick={()=>{setQuery('');setFilter('All');}}>Clear filters</button></div>}
          {paid.length>0&&<footer>Paid rental charges across all bookings, excluding deposits and cancellations <strong>{money(paid.reduce((s,b)=>s+b.totalCost-b.securityDeposit,0))}</strong></footer>}
        </>}
    </main>
  </div>;
};

const styles=`
.worTrips{--accent:#ff803e;--line:#34363b;--soft:#adb1bb;color-scheme:dark;background:#101113;color:#fafafa;min-height:100vh;font:14px/1.5 Inter,Arial,sans-serif;padding-bottom:60px}
.worTrips *{box-sizing:border-box}
.worTrips .wrap{width:min(89%,1220px);margin:auto}
.worTrips header{background:#0a0b0d;border-bottom:1px solid #292a2e}
.worTrips header .wrap{height:76px}
.worTrips button,.worTrips summary{cursor:pointer;border:none;background:none;font:inherit;color:inherit;padding:0;font-weight:600}
.worTrips button,.worTrips nav,.worTrips .pair,.worTrips .place,.worTrips .caption,.worTrips .tools,.worTrips label,.worTrips .filters,.worTrips summary,.worTrips summary b,.worTrips .dates,.worTrips .path,.worTrips .badge{display:flex;align-items:center;gap:9px}
.worTrips .pair,.worTrips .tools,.worTrips summary{justify-content:space-between}
.worTrips button{min-height:40px}
.worTrips nav{gap:26px}
.worTrips .word{gap:0;font-weight:800;font-size:23px;letter-spacing:-1.15px}
.worTrips .word svg{margin-right:9px}
.worTrips .word span,.worTrips button:hover,.worTrips .welcome>svg,.worTrips .caption,.worTrips .place svg,.worTrips details[open] summary b,.worTrips summary:hover b,.worTrips .notice button,.worTrips .breakdown button{color:var(--accent)}
.worTrips :focus-visible{outline:2px solid var(--accent);outline-offset:3px}
.worTrips .caption{margin:42px 0 5px;text-transform:uppercase;font-size:11px;letter-spacing:2px;font-weight:800;overflow-wrap:anywhere}
.worTrips .caption span{height:2px;width:24px;background:currentColor}
.worTrips h1{font-size:clamp(33px,4vw,54px);line-height:1.18;letter-spacing:-.05em}
.worTrips .title{margin-bottom:26px}
.worTrips .reload{color:var(--soft);font-size:13px;padding:0 12px;border:1px solid var(--line);border-radius:24px}
.worTrips .reload:disabled{opacity:.55}
.worTrips .welcome,.worTrips .notice,.worTrips article{border:1px solid var(--line);border-radius:20px;background:#1b1c20}
.worTrips .welcome{background:linear-gradient(90deg,#111216 5%,#111216eb 31%,#11121611 90%),url(https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=1500&q=86) center 53%/cover #18191c;padding:clamp(32px,5vw,76px)}
.worTrips .welcome h2{font-size:32px;letter-spacing:-1px;margin:18px 0 6px}
.worTrips .welcome p{max-width:360px;color:#dedfe4;font-size:16px;line-height:1.65;margin-bottom:24px}
.worTrips .cta{background:var(--accent);color:#15120f;border-radius:28px;padding:0 20px;min-height:46px;font-weight:750;justify-content:center}
.worTrips .cta:hover{color:#101113;background:#ffa570}
.worTrips .tools label{background:#191a1e;border:1px solid var(--line);border-radius:14px;padding:0 15px;width:min(430px,60%);height:46px;color:var(--soft)}
.worTrips label:focus-within{border-color:var(--accent)}
.worTrips input{font:inherit;background:transparent;border:none;flex:1;min-width:0;outline:none!important;color:white}
.worTrips input::placeholder{color:var(--soft)}
.worTrips input::-webkit-search-cancel-button,.worTrips summary::-webkit-details-marker{display:none}
.worTrips .filters{margin:18px 0 23px;overflow:auto;scrollbar-width:thin;padding:4px 0}
.worTrips .filters button{white-space:nowrap;color:#c6c9d1;border-radius:22px;font-size:13px;padding:0 14px;border:1px solid var(--line)}
.worTrips .filters button:focus-visible{outline-offset:-3px}
.worTrips .filters span{font-size:12px;opacity:.85}
.worTrips .filters [aria-pressed=true],.worTrips .filters button:hover{background:#33241d;color:#ffa16d;border-color:var(--accent)}
.worTrips article{margin-bottom:18px;overflow:hidden}
.worTrips .tripBody{padding:20px;display:grid;grid-template-columns:26% 1fr minmax(180px,21%);align-items:center;gap:clamp(16px,2.4vw,38px)}
.worTrips .shot{height:160px;background:#101113;display:grid;place-items:center;border-radius:13px;overflow:hidden;color:#ababaf}
.worTrips .shot img{width:100%;height:160px;object-fit:cover}
.worTrips .itinerary{min-width:0}
.worTrips .itinerary .pair{flex-wrap:wrap;justify-content:flex-start;gap:8px 15px}
.worTrips h2{font-size:23px;letter-spacing:-.7px;line-height:1.25;overflow-wrap:anywhere}
.worTrips .badge{font-size:12px;font-weight:700;color:#c4c8d0;background:#ffffff0c;padding:5px 10px;border-radius:24px;gap:6px}
.worTrips .badge:before{content:'';width:6px;height:6px;background:currentColor;border-radius:50%}
.worTrips [data-state=Confirmed],.worTrips [data-payment=CONFIRMED]{color:#83e6b8}
.worTrips [data-state="In progress"]{color:#84caff}
.worTrips [data-state=Pending],.worTrips [data-payment=PAYMENT_PENDING]{color:#ffbf71}
.worTrips [data-state=Cancelled],.worTrips [data-payment=FAILED]{color:#ff928a}
.worTrips .place{margin-top:10px;font-size:13px;color:#c6c9d1;flex-wrap:wrap;gap:6px}
.worTrips i{height:13px;width:1px;background:#48494f;margin:0 7px}
.worTrips .dates{margin-top:23px;font-weight:650;gap:14px}
.worTrips small{display:block;font-size:12px;color:var(--soft);font-weight:500;margin-bottom:3px}
.worTrips .path{flex:1;max-width:100px;gap:0;color:var(--accent);padding-top:19px}
.worTrips .path:before{content:'';flex:1;border-top:1px dashed #696b70}
.worTrips .fare{padding:15px 0 15px 18px;border-left:1px dashed #46474b;text-align:right}
.worTrips .fare strong{font-size:26px;letter-spacing:-.8px;display:block}
.worTrips .fare span{font-size:13px}
.worTrips summary{border-top:1px solid var(--line);list-style:none;padding:14px 22px;font-size:13px}
.worTrips summary span{font:13px monospace;color:var(--soft);letter-spacing:.7px}
.worTrips details[open] summary svg{transform:rotate(180deg)}
.worTrips .breakdown{background:#151619;padding:20px 22px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:18px;font-weight:650}
.worTrips .breakdown button{font-size:12px;min-height:32px}
.worTrips code{user-select:all;overflow-wrap:anywhere}
.worTrips .notice{padding:50px 20px;text-align:center;color:#ddd}
.worTrips .notice button{margin:8px auto 0}
.worTrips footer{color:var(--soft);font-size:13px;text-align:right}
.worTrips footer strong{color:white;margin-left:8px}
.worTrips .sr{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
@media(max-width:940px){
.worTrips .tripBody{grid-template-columns:32% 1fr}
.worTrips .fare{grid-column:1/-1;display:flex;align-items:center;gap:9px;border:0;border-top:1px solid var(--line);padding:14px 0 0;text-align:left;flex-wrap:wrap}
.worTrips .fare span{margin-left:auto}.worTrips .fare strong{font-size:20px}.worTrips .fare small{margin:0}
}
@media(max-width:660px){
.worTrips .wrap{width:92%}.worTrips header .wrap{height:64px}.worTrips .word{font-size:18px}.worTrips .word svg{width:28px;margin-right:4px}
.worTrips nav{gap:12px;font-size:12px}.worTrips nav button:first-child svg,.worTrips .reload span{display:none}
.worTrips .caption{margin-top:26px}.worTrips .title{margin-bottom:18px}
.worTrips .tools{flex-wrap:wrap}.worTrips .tools label{width:100%}.worTrips .tools .cta{display:none}
.worTrips .filters{margin:10px 0 14px;gap:6px;flex-wrap:wrap}.worTrips .filters button{padding:0 10px;font-size:12px;min-height:36px}
.worTrips .tripBody{display:block;padding:13px}.worTrips .shot,.worTrips .shot img{height:46vw}
.worTrips .itinerary{padding:17px 3px}.worTrips h2{font-size:20px}.worTrips .dates{justify-content:space-between;margin-top:18px}
.worTrips .fare{padding:12px 3px 0}.worTrips .fare span{font-size:12px}.worTrips summary,.worTrips .breakdown{padding:14px 16px}
.worTrips .welcome{padding:26px 22px 205px;background-image:linear-gradient(#121317 8%,#121317ee 45%,transparent 82%),url(https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=900&q=84);background-position:58% bottom;background-size:100% 100%,auto 63%;background-repeat:no-repeat}
.worTrips .welcome h2{font-size:26px}.worTrips .welcome p{font-size:14px}
}
`;
