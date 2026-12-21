import {Picks} from '../Components/RentalTools';
import React,{useContext,useEffect,useRef,useState} from 'react';
import {Heart, ArrowRight, Scale, Link2, X, CalendarDays, MapPin, Search, Check, SlidersHorizontal, Car, Bike, LayoutGrid, ChevronDown, User, ArrowUpRight, ArrowUpDown, RotateCcw, LogOut, Clock, Info} from 'lucide-react';
import {ApexContext} from '../Context/ApexContext';
import {AuthModal} from '../Components/ApexAuthModal';

const api='http://localhost:5000/api/trip-options';
const day=86400000;
const iso=t=>new Date(t).toISOString().slice(0,10);
const add=(date,n)=>iso(Date.parse(date)+n*day);
const label=date=>new Date(date).toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const money=n=>Number.isFinite(n)?'₹'+n.toLocaleString('en-IN'):'—';
const toggle=(a,x)=>a.includes(x)?a.filter(y=>y!==x):[...a,x];
const groups=['100–200 cc','Over 200–500 cc','Over 500–1300 cc','Everyday','Luxury','Sports'];
const stylesForBikes=['Scooter','Sports','Cruiser','Commuter','Adventure','Naked'];
// Group by riding style, independently of engine size. Only use this on two-wheelers.
function ridingStyle(v){
  const kind=v.specifications?.Class||'';
  if(/scooter/i.test(kind))return 'Scooter';
  if(/cruiser/i.test(kind))return 'Cruiser';
  if(/dual-sport|adventure|enduro/i.test(kind)||/Himalayan|Varadero|AG200|DR200|CL125|CL500/.test(v.title))return 'Adventure';
  if(kind==='Naked'||/KTM 200 Duke|Pulsar NS200|Hunter 350|CB300R|CB400 Super Four|Kawasaki Z[34]00|MT-03|Speed Triple|Street Triple|BMW S1000R$/.test(v.title))return 'Naked';
  if(/sport/i.test(kind)||/Ninja|S1000RR|RS660|GSX-R|1190 RC8|996R|RVF750|Supersport/.test(v.title))return 'Sports';
  return 'Commuter';
}
function CarArt({type}){
  const orange='#ff8244';
  const compact=type==='Everyday';
  const sports=type==='Sports';
  const rear=compact?36:29, front=compact?103:113;
  return <svg aria-hidden="true" viewBox="0 0 144 78" width="108" height="60" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round">
    {compact?<g>
      <path d="M13 53L15 32L23 16H68Q77 16 82 21L96 34L119 39Q126 41 126 54L118 55H24Z"/>
      <path d="M21 33L28 21H49V33ZM55 21H69Q74 21 78 25L87 33H55ZM52 34V50M83 34L86 49M60 38H67M34 38H40M16 37H22M113 43L122 45"/>
      <path stroke={orange} d="M57 48H79M16 30L21 21"/>
    </g>:sports?<g>
      <path d="M5 56L8 38L41 31Q54 21 71 21Q84 21 100 34Q119 35 134 44L139 54L137 57H6ZM10 38L6 30H26L29 34"/>
      <path d="M47 33Q61 23 73 26L90 34ZM63 27L59 33M94 37L86 51L55 53L69 41L47 40L51 50M121 40L131 46H123L116 41M9 43H18"/>
      <path stroke={orange} d="M49 55L87 54L93 49M9 39H23M51 43L59 44L54 47"/>
    </g>:<g>
      <path d="M6 54L8 35L26 32L45 20Q51 16 65 16H76Q84 16 102 32L130 36L138 43V54L131 55H14Z"/>
      <path d="M34 32L50 22L61 21V32ZM67 21H76Q82 21 93 32H67ZM11 37L119 36M64 36V51M94 37L92 51M70 40H77M47 40H54M120 40H132M132 46V51M8 40H16"/>
      <path stroke={orange} d="M47 50H90M124 33H129M9 36L20 35"/>
    </g>}
    {[rear,front].map(x=><g key={x} transform={'translate('+x+' 54)'}>
      <circle r="14" fill="var(--bike-bg)" stroke="var(--bike-bg)"/>
      <circle r="11.5" strokeWidth="3"/><circle r="7" strokeWidth="1.6"/>
      <path strokeWidth="1.4" d="M0-7V7M-6-3.5L6 3.5M6-3.5L-6 3.5"/>
      <circle r="1.5" fill={orange} stroke="none"/>
    </g>)}
  </svg>;
}

function BikeArt({type}){
  const hot='#ff8244';
  const cruiser=type==='Cruiser';
  const scooter=type==='Scooter';
  const adv=type==='Adventure';
  const wheel=(x,r)=><g transform={'translate('+x+' 55)'}>
    <circle r={r} strokeWidth="4"/>
    <circle r={r-4} strokeWidth="1.1"/>
    <path d={'M0 -'+(r-4)+'V'+(r-4)+'M-'+(r-4)+' 0H'+(r-4)} strokeWidth="1" transform="rotate(30)"/>
    <circle r="3" fill="currentColor"/>
  </g>;
  return <svg aria-hidden="true" viewBox="0 0 140 78" width="108" height="60" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
    {wheel(28,scooter?12:16)}{wheel(111,scooter?12:adv?18:16)}
    <path d="M28 55L55 51L71 57H39Z" fill="var(--bike-bg)"/>
    {scooter?<g fill="var(--bike-bg)">
      <path d="M9 48Q11 30 25 29H56Q55 47 65 48H78L87 24L83 15H98L108 36Q95 38 91 53H54L47 46H22Z"/>
      <path d="M16 23L39 25L54 23L58 30H22Z M89 15L80 8H72 M99 37L111 55 M94 46Q106 30 126 44L117 45Q108 41 94 46Z"/>
      <path d="M23 35H42M26 39H39M93 22H99" stroke={hot}/>
    </g>:<g fill="var(--bike-bg)">
      <path d="M28 55L50 32L64 55L92 29 M91 28L111 55M98 27L114 53 M96 43Q110 30 124 42"/>
      <path d="M52 39L76 36L82 46L72 58H58L49 50Z"/>
      <circle cx="63" cy="48" r="6"/>
      {cruiser?<><path d="M9 41Q19 30 36 34L50 41H62L59 35L36 28H23L13 31Z M56 35Q62 18 85 24L91 30L80 38H67Z M90 26L82 9H72 M100 25H92L91 18H99Z M24 28L17 12"/>
      <path d="M41 47L51 61H87M20 53L30 61H66" strokeWidth="3"/><path stroke={hot} d="M60 31L78 29L69 34"/></>:
      type==='Sports'?<><path d="M6 15L32 20L44 27H56Q67 15 80 20L93 24L87 11L100 15L116 31L94 36L82 59H64L73 43L50 32L25 29Z"/>
      <path d="M30 20L47 23L53 27M89 24L101 26L111 30M75 59H51L27 47L19 45L15 52L47 63H78Z"/>
      <path d="M62 30L88 32L76 39M86 42L82 51" stroke={hot}/></>:
      adv?<><path d="M10 20H45L54 27L73 17L85 20L92 5L102 8L106 25L123 29L94 34L75 45L56 35L20 31Z M15 22H40V39H15Z M79 19L73 11H65 M90 33L107 55"/>
      <path stroke={hot} d="M58 28L82 24L74 33M20 28H34"/></>:
      type==='Naked'?<><path d="M10 18L37 21L47 28L57 27Q66 14 81 20L91 27L79 38L55 34L34 30Z M91 23L104 24L99 33L95 31Z M88 24L81 14H72 M38 33L50 47L58 35M26 61H68"/>
      <path stroke={hot} d="M43 31L54 42L75 35L62 30Z"/></>:
      <><path d="M11 23H48L55 27Q66 16 83 23L89 30L76 35H49L38 30H14Z M89 26L80 13H74 M97 20H104V29H97Z M13 37Q23 29 39 36M14 61H68L73 56M36 31L46 49"/>
      <path d="M57 29H78M49 36L54 42" stroke={hot}/></>}
    </g>}
  </svg>;
}

const base={style:'',type:'All',group:'',query:'',max:'',order:'Featured',saved:false,available:false};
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
let previousFilters=base, previousLimit=12;
const showcase=['Porsche 959','Yamaha YZF-R1','BMW M4','Honda Activa','TVS NTORQ 125','Suzuki Access 125','Royal Enfield Himalayan','Ford Mustang','Ducati Panigale V2','Audi R8','Kawasaki Ninja ZX-10R','Toyota Fortuner','Yamaha MT-15','Lamborghini Huracán','Royal Enfield Hunter 350','Honda Civic','Suzuki Swift','Volkswagen Golf'];
const rank=v=>showcase.includes(v.title)?showcase.indexOf(v.title):999;

// Public model names and images only. Availability and prices always come from the API.
const previewModels=[{"title":"Porsche 959","images":["https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Porsche_959_%E2%80%93_Frontansicht_%282%29%2C_21._M%C3%A4rz_2013%2C_D%C3%BCsseldorf.jpg/500px-Porsche_959_%E2%80%93_Frontansicht_%282%29%2C_21._M%C3%A4rz_2013%2C_D%C3%BCsseldorf.jpg"],"category":"Sports","vehicleType":"Car"},{"title":"Yamaha YZF-R1","images":["https://thumb.wikimedia.org/wikipedia/commons/thumb/5/51/2015_Yamaha_YZF-R1_crop.JPG/500px-2015_Yamaha_YZF-R1_crop.JPG"],"category":"Over 500–1300 cc","vehicleType":"Superbike"},{"title":"BMW M4","images":["https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e2/2021_BMW_M4_Competition_Automatic_3.0_Front.jpg/500px-2021_BMW_M4_Competition_Automatic_3.0_Front.jpg"],"category":"Sports","vehicleType":"Car"},{"title":"Honda Activa","images":["https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ec/Gold_Metallic_Honda_Activa.jpg/960px-Gold_Metallic_Honda_Activa.jpg"],"category":"100–200 cc","vehicleType":"Superbike"},{"title":"TVS NTORQ 125","images":["https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4f/TVS_Ntorq_125_Race_XP.jpg/960px-TVS_Ntorq_125_Race_XP.jpg"],"category":"100–200 cc","vehicleType":"Superbike"},{"title":"Suzuki Access 125","images":["https://thumb.wikimedia.org/wikipedia/commons/thumb/0/05/Japan-Mobility-Show-2025-RuinDig_2481.jpg/960px-Japan-Mobility-Show-2025-RuinDig_2481.jpg"],"category":"100–200 cc","vehicleType":"Superbike"},{"title":"Royal Enfield Himalayan","images":["https://thumb.wikimedia.org/wikipedia/commons/thumb/8/85/Royal_Enfield_Himalyana_DB2K5445.jpg/500px-Royal_Enfield_Himalyana_DB2K5445.jpg"],"category":"Over 200–500 cc","vehicleType":"Superbike"},{"title":"Ducati Panigale V2","images":["https://thumb.wikimedia.org/wikipedia/commons/thumb/4/49/Ducati_Panigale_V2S_2025.jpg/500px-Ducati_Panigale_V2S_2025.jpg"],"category":"Over 500–1300 cc","vehicleType":"Superbike"},{"title":"Audi R8","images":["https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d2/2018_Audi_R8_Coupe_V10_plus_Front.jpg/500px-2018_Audi_R8_Coupe_V10_plus_Front.jpg"],"category":"Sports","vehicleType":"Car"},{"title":"Kawasaki Ninja ZX-10R","images":["https://thumb.wikimedia.org/wikipedia/commons/thumb/9/94/Kwasaki_ZX-10R_tokyo.JPG/500px-Kwasaki_ZX-10R_tokyo.JPG"],"category":"Over 500–1300 cc","vehicleType":"Superbike"},{"title":"Toyota Fortuner","images":["https://thumb.wikimedia.org/wikipedia/commons/thumb/6/66/2015_Toyota_Fortuner_%28New_Zealand%29.jpg/500px-2015_Toyota_Fortuner_%28New_Zealand%29.jpg"],"category":"Everyday","vehicleType":"Car"}];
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
  const {user,logout,vehicles,loading,lockedVehicles,fetchVehicles}=useContext(ApexContext);
  const [slow,setSlow]=useState(false);
  useEffect(()=>{
    if(!loading){setSlow(false);return;}
    const timer=setTimeout(()=>setSlow(true),3500);
    return ()=>clearTimeout(timer);
  },[loading]);
  const [[start,end],dates]=useState(initial);
  const [refresh,recheck]=useState(0);
  const admin=user?.role==='admin';
  const [f,filters]=useState(()=>admin?{...base}:previousFilters);
  const [saved,save]=useState(savedIds);
  const [ids,compare]=useState(()=>cleanIds(params().get('compare')).slice(0,3));
  const [focus,pin]=useState('');
  const [limit,show]=useState(previousLimit);
  const [login,signIn]=useState(false);
  const help=useRef(null), refine=useRef(null), results=useRef(null);
  const browse=()=>results.current.scrollIntoView({behavior:'smooth',block:'start'});
  const filterCount=[f.available,f.group,f.max].filter(Boolean).length;
  useEffect(()=>{previousLimit=limit;},[limit]);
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
  useEffect(()=>{if(!admin)previousFilters=f;},[f,admin]);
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
  const bikesOnly=f.type==='Superbike';
  const carsOnly=f.type==='Car';
  const hasPanel=bikesOnly||carsOnly;
  const tileNames=carsOnly?groups.slice(3):stylesForBikes;
  const activeTile=carsOnly?f.group:f.style;
  const selectTile=value=>update(carsOnly?{group:value}:{style:value});
  const categoryOf=v=>carsOnly?v.category:ridingStyle(v);
  const filtered=vehicles.filter(v=>{
    if(f.type!=='All'&&v.vehicleType!==f.type)return false;
    if(!carsOnly&&f.group&&v.category!==f.group)return false;
    if(f.saved&&!saved.includes(v._id))return false;
    if(f.available&&quotes&&(price(v)==null||lockedVehicles[v._id]))return false;
    if(f.max&&quotes&&(price(v)==null||price(v)>Number(f.max)))return false;
    const hay=[v.title,v.brand,v.category,v.vehicleType==='Superbike'?ridingStyle(v):'',v.engineCC,v.transmission,v.fuelType].join(' ').toLowerCase();
    return f.query.trim().toLowerCase().split(/\s+/).every(s=>hay.includes(s));
  });
  // Count after search, dates and budget, before selecting a category.
  const list=hasPanel&&activeTile ? filtered.filter(v=>categoryOf(v)===activeTile) : filtered;
  const counts=hasPanel?filtered.reduce((counts,v)=>{
    const key=categoryOf(v); counts[key]=(counts[key]||0)+1;return counts;
  },{}):{};
  if(f.order==='Featured') list.sort((a,b)=>rank(a)-rank(b));
  if(f.order==='Lowest rental')list.sort((a,b)=>(price(a)??Infinity)-(price(b)??Infinity));
  if(f.order==='Lowest deposit')list.sort((a,b)=>a.securityDeposit-b.securityDeposit);
  if(f.order==='Largest engine')list.sort((a,b)=>b.engineCC-a.engineCC);
  const featured=vehicles.find(v=>v._id===focus)||list[0];
  const series=featured&&quotes?.[featured._id];
  const best=series&&Math.min(...series.filter(Number.isFinite));
  const flag=v=>!v.isAvailable?'In maintenance':price(v)===null||lockedVehicles[v._id]?'Unavailable':price(v)!=null?'Available':error?'Check details':'Unconfirmed';
  const open=v=>{modal.current.close();chart.current.close();onViewVehicle(v._id);};
  const highlight=v=>{pin(v._id);chart.current.showModal();};
  const weekend=()=>{const a=tomorrow(),sat=add(a,(6-new Date(a).getUTCDay()+7)%7);dates([sat,add(sat,2)]);};
  const details=v=><button className="go" disabled={!v.isAvailable||!!lockedVehicles[v._id]} onClick={()=>open(v)}>{!v.isAvailable?'Out of service':lockedVehicles[v._id]?'Temporarily locked':'View Details'} <ArrowRight size={15}/></button>;
  const reset=()=>update(base);
  return <div className="wor">
    <style>{styles}</style>
    <div className="mast">
      <header className="bound line">
        <button className="brand" aria-label="WheelsOnRoad home" onClick={()=>{reset();window.scrollTo({top:0,behavior:'smooth'});}}>
          <svg width="43" height="30" viewBox="0 0 46 30" fill="none" aria-hidden="true"><path d="M1 3h8l4 15L22 3h7l2 15L39 3h7L32 28h-7l-2-14-9 14H7Z" fill="#ff782f"/></svg>
          Wheels<span>On</span>Road
        </button>
        <nav>
          {admin?<><button className="sign" onClick={()=>onPageChange('admin')}>Back to admin</button><button aria-label="Sign out" onClick={logout}><LogOut size={17}/></button></>:<>
          <button className="navFleet" onClick={()=>{update({saved:false});browse();}}>Fleet</button>
          <button className="how" onClick={()=>help.current.showModal()}>How it works</button>
          <button aria-label={'Saved rides ('+saved.length+')'} aria-pressed={f.saved} onClick={()=>{update({...base,saved:!f.saved});browse();}}><Heart size={18} fill={f.saved?'currentColor':'none'}/><span>Saved</span>{saved.length>0&&<b>{saved.length}</b>}</button>
          {user?<><button className="tripsLink" title="My bookings" aria-label="My bookings" onClick={()=>onPageChange('dashboard')}><CalendarDays size={18}/><span>My bookings</span></button><button aria-label="Sign out" onClick={logout}><LogOut size={17}/></button></>:
          <button className="sign" onClick={()=>signIn(true)}><User size={17}/> Sign in</button>}
          </>}
        </nav>
      </header>
      <div className={'scene '+(f.type==='Superbike'?'two':'')}/>
      <section className="bound lead">
        <span className="eyebrow"><MapPin size={15}/> Bengaluru, India</span>
        <h1>Find your <em>ride.</em></h1>
        <p>Self-drive cars and bikes for your next trip.</p>
      </section>
    </div>
    <AuthModal isOpen={login} onClose={()=>signIn(false)}/>
    <main className="bound wrap">
      <form className="trip" onSubmit={e=>{e.preventDefault();if(ok){recheck(n=>n+1);browse();}}}>
        <label className="lookup"><Search/><span>Search fleet<input type="search" aria-label="Search fleet" placeholder="Brand, model or engine size" value={f.query} onChange={e=>update({query:e.target.value})}/></span></label>
        <label><CalendarDays/><span>Pickup<input aria-label="Pickup" type="date" required min={tomorrow()} max={add(tomorrow(),363)} value={start} onChange={e=>{
          const a=e.target.value;dates([a,a?add(a,ok?days:2):end]);}}/></span></label>
        <label><CalendarDays/><span>Return<input aria-label="Return" type="date" required min={start?add(start,1):tomorrow()} max={start?add(start,31):undefined} value={end} onChange={e=>dates([start,e.target.value])}/></span></label>
        <button className="go find">Find rides <ArrowRight size={19}/></button>
      </form>
      <div className="hints line"><small><Clock size={14}/>{ok?days+' day'+(days===1?'':'s')+' · ':''}Pickup and return at 10 am IST</small>
        <button onClick={weekend}>Next weekend <ArrowUpRight size={15}/></button></div>
      {!ok&&<p role="alert">Choose a trip of 1–31 days starting tomorrow or later, within one year.</p>}
      {error&&<div className="line panel" role="alert">Live quotes unavailable. Showing weekday rates.<button onClick={()=>recheck(n=>n+1)}>Retry</button></div>}
      {!admin&&<dialog ref={help} aria-label="How it works">
        <div className="line"><h2>How it works</h2><button aria-label="Close guide" onClick={()=>help.current.close()}><X/></button></div>
        <h3>1. Choose your dates</h3><p>Rentals start and end in Bengaluru. Use the price calendar on any ride to compare seven pickup dates.</p>
        <h3>2. Make a shortlist</h3><p>Save favourites on this browser, or compare up to three vehicles and share your selection with a link.</p>
        <h3>3. Check your total</h3><p>Rental prices include weekend charges. The refundable deposit is listed separately. Open vehicle details to confirm availability before booking.</p>
        <p>This is a portfolio demo. No payments are collected.</p>
        <button className="go" onClick={()=>{help.current.close();browse();}}>Explore fleet <ArrowRight size={16}/></button>
      </dialog>}
      <dialog className="calendar" ref={chart} aria-label="Price calendar">
        <div className="line"><span className="eyebrow">Price calendar</span><button aria-label="Close calendar" onClick={()=>chart.current.close()}><X/></button></div>
        <h2>{featured?.title}</h2>
        <p>Pick a departure date for your {days}-day rental. Prices exclude the deposit.</p>
          {error?<p role="alert">Live quotes unavailable. Refresh or check the vehicle details.</p>:series&&ok?<>
            <div className="prices">{series.map((value,i)=>{
              const a=add(start,i);
              return <button key={a} disabled={value==null||!valid(a,add(end,i))} aria-pressed={!i}
                aria-label={label(a)+' '+(value==null?'unavailable':money(value))}
                onClick={()=>{dates([a,add(end,i)]);say('');}}>
                <small>{label(a).split(',')[0]}</small><b>{a.slice(-2)}</b>
                <i style={{height:value?Math.round(38*value/Math.max(...series))+2:2,background:value===best?'#70e1bd':'#718099'}}/>
                <strong>{value==null?'Busy':money(value)}</strong>
              </button>;
            })}</div>
            <small className="mint">{!Number.isFinite(best)?'No openings this week':series[0]==null?'Available from '+label(add(start,series.findIndex(Number.isFinite))):series[0]>best?'Save '+money(series[0]-best)+' by starting '+label(add(start,series.indexOf(best))):'Lowest rental for this week'} · Before deposit</small>
          </>:<p>{!ok?'Check your dates.':featured?'Checking availability…':'Adjust your filters to see prices.'}</p>}

        <div className="line"><button onClick={()=>recheck(n=>n+1)}><RotateCcw size={15}/> Refresh</button><button className="go" onClick={()=>chart.current.close()}>Done</button></div>
      </dialog>
      <dialog ref={refine} className="refine" aria-label="Ride filters">
        <div className="line"><h2>Filters</h2><button aria-label="Close filters" onClick={()=>refine.current.close()}><X/></button></div>
        <h3>Category</h3>
        <div className="chips">{groups.filter((g,i)=>f.type==='All'||(f.type==='Car'?i>=3:i<3)).map(g=><button key={g} aria-pressed={f.group===g} onClick={()=>update({group:f.group===g?'':g})}>{g}</button>)}</div>
        <label><h3>Maximum rental for the trip (₹)</h3><input aria-label="Maximum trip rental" type="number" placeholder="No limit" min="0" value={f.max} onChange={e=>update({max:e.target.value})}/></label>
        <label className="inline"><input type="checkbox" checked={f.available} onChange={()=>update({available:!f.available})}/> Available only</label>
        <p>Availability and budget filters require live quotes.</p>
        <div className="line"><button onClick={()=>update({max:'',group:'',available:false})}>Clear filters</button><button className="go" onClick={()=>refine.current.close()}>Show {list.length} rides</button></div>
      </dialog>
      <section className="results" ref={results}>
        <div className="line heading"><h2>{f.saved?'Saved rides':'Explore the fleet'} <small aria-live="polite">{loading?'…':list.length}</small></h2>
        {!admin&&<button className="help" onClick={()=>help.current.showModal()}><Info size={15}/> How it works</button>}</div>
        <div className="line tools">
          <div className="chips tabs">{['All','Car','Superbike'].map(t=><button key={t} aria-pressed={f.type===t} onClick={()=>update({type:t,group:'',style:''})}>{t==='Superbike'?<><Bike size={18}/>Bikes</>:t==='Car'?<><Car size={18}/>Cars</>:<><LayoutGrid size={16}/>All</>}</button>)}</div>
          <div className="chips utility">
            <button onClick={()=>refine.current.showModal()}><SlidersHorizontal size={16}/> Filters {filterCount>0&&'('+filterCount+')'}</button>
            <label className="sorting"><ArrowUpDown size={15}/><select aria-label="Sort rides" value={f.order} onChange={e=>update({order:e.target.value})}>{['Featured','Lowest rental','Lowest deposit','Largest engine'].map(s=><option key={s}>{s}</option>)}</select><ChevronDown size={15}/></label>
          </div>
        </div>
        {(filterCount>0||f.saved||f.query||f.style)&&<div className="chips applied">{[f.style,f.group, f.max&&'Up to '+money(Number(f.max)), f.available&&'Available only', f.saved&&'Saved', f.query].filter(Boolean).map((x,i)=><small key={i}>{x}</small>)}<button onClick={reset}><X size={14}/> Clear all</button></div>}
      </section>
      <div className={hasPanel?'bikeLayout':''}>
        {hasPanel&&<aside className="stylePanel" aria-label={carsOnly?'Car categories':'Bike categories'}>
          <div className="line"><h3>Categories</h3>{activeTile&&<button className="clearStyle" onClick={()=>selectTile('')}>Reset</button>}</div>
          <div className={carsOnly?'styleTiles carTiles':'styleTiles'}>{tileNames.map(type=>{
            const number=counts[type]||0;
            return <button key={type} aria-label={type} aria-pressed={activeTile===type}
              onClick={()=>selectTile(activeTile===type?'':type)}>
              {carsOnly?<CarArt type={type}/>:<BikeArt type={type}/>}<span>{type}</span>
              <small>{loading?'…':number+(number===1?' ride':' rides')}</small>
            </button>;
          })}</div>
        </aside>}
        <div className={hasPanel?'bikeResults':''}>
      {!vehicles.length&&!f.saved&&!admin&&<>
        <p role="status" style={{marginBottom:18,color:'#d4d5da'}}>{loading?(slow?'The rental server is waking up. Live availability will appear automatically.':'Connecting to the live fleet…'):'Live fleet unavailable.'} Preview models only. { !loading&&<button className="go" onClick={()=>{fetchVehicles();recheck(n=>n+1)}}>Retry</button>}</p>
        <div className="rides">{previewModels.filter(v=>(f.type==='All'||v.vehicleType===f.type)&&v.title.toLowerCase().includes(f.query.trim().toLowerCase())).map(v=><article key={v.title}>
          <div className="picture"><Picture v={v}/></div>
          <div className="body"><span className="kind">{v.category}</span><h2>{v.title}</h2></div>
        </article>)}</div>
      </>}
      {loading&&!vehicles.length&&(admin||f.saved)&&<p role="status">Loading fleet…</p>}
      {!loading&&!list.length&&(vehicles.length>0||admin||f.saved)&&<div className="panel"><h2>{!vehicles.length?'Fleet unavailable':f.saved?'No saved rides match':'No rides match'}</h2><button onClick={!vehicles.length?()=>fetchVehicles():reset}>{!vehicles.length?'Retry':'Show all rides'}</button></div>}
      {!loading&&!admin&&!f.saved&&<Picks fleet={vehicles} saved={saved} allowed={list} open={open} quotes={quotes}/>}
      {days>=7&&ok&&<p style={{color:'#ffab76',marginBottom:16}}>Weekly rate · 10% off the rental is included in your trip quote.</p>}
      <div className="rides">{list.slice(0,limit).map(v=>{
        const id=v._id,chosen=ids.includes(id),liked=saved.includes(id);
        return <article key={id}>
          <button className="picture" aria-label={'Open '+v.title} onClick={()=>open(v)}><Picture v={v}/></button>
          <span className={'status '+(flag(v)==='Available'?'ready':'')}>{flag(v)}</span>
          {!admin&&<button className="heart" aria-label={'Save '+v.title} aria-pressed={liked} onClick={()=>heart(id)}><Heart fill={liked?'currentColor':'none'} size={19}/></button>}
          <div className="body">
            <span className="kind">{v.vehicleType==='Car'?<Car size={15}/>:<Bike size={15}/>}{v.vehicleType==='Superbike'?ridingStyle(v)+' · ':''}{v.category}</span>
            <h2>{v.title}</h2><p>{[v.engineCC&&v.engineCC+' cc',v.powerHP&&v.powerHP+' hp',v.transmission,v.fuelType].filter(Boolean).join(' · ')}</p>
            <div className="line cost"><div><b>{money(price(v)??v.dailyRate)}</b> <small>{price(v)!=null?'for '+days+(days===1?' day':' days'):'/ weekday'}</small></div>{details(v)}</div>
            <small>Refundable deposit {money(v.securityDeposit)}{price(v)!=null?' · Total '+money(price(v)+v.securityDeposit):''}</small>
            <div className="line actions"><button aria-pressed={chosen} disabled={!chosen&&ids.length===3} onClick={()=>choose(id)}>{chosen?<Check size={15}/>:<Scale size={15}/>}Compare</button>
            <button onClick={()=>highlight(v)}><CalendarDays size={15}/>Price calendar</button></div>
          </div>
        </article>;
      })}</div>
      {list.length>limit&&<button className="more" onClick={()=>show(n=>n+12)}>Show more rides · {list.length-limit} left</button>}
      </div></div>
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
      <footer className="line"><span>WheelsOnRoad &nbsp; / &nbsp; Bengaluru</span><small>Portfolio demo · No real charges</small><button onClick={()=>window.scrollTo({top:0,behavior:'smooth'})}>Back to top ↑</button></footer>
    </main>
  </div>;
}
export default FleetPage;
const styles=`
.wor{--orange:#ff7837;--stroke:#34363b;background:#101113;color:#fff;min-height:100vh;font-family:Inter,Arial,sans-serif;color-scheme:dark}
.wor *{box-sizing:border-box}
.wor .bound{width:min(89%,1220px);margin:auto}
.wor .mast{position:relative;background:#0a0b0d;isolation:isolate}
.wor .scene{position:absolute;inset:0 0 0 auto;width:69%;z-index:-1;background:linear-gradient(90deg,#0a0b0d 0%,#0a0b0da8 17%,transparent 51%),linear-gradient(0deg,#101113 0%,transparent 23%,transparent 66%,#090a0cc9 100%),url(https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=1700&q=86) center 48%/cover}
.wor .scene.two{background-image:linear-gradient(90deg,#0a0b0d,transparent 62%),linear-gradient(0deg,#101113,transparent 29%,#090a0c99),url(https://images.unsplash.com/photo-1558981806-ec527fa84c39?w=1600&q=85)}
.wor .line,.wor nav,.wor .chips,.wor .trip,.wor .trip label,.wor .dock,.wor .inline,.wor .sorting,.wor .eyebrow,.wor .kind,.wor .hints small,.wor .heading h2,.wor header button,.wor main button{display:flex;align-items:center;gap:9px}
.wor .line,.wor .chips{flex-wrap:wrap}
.wor .line,.wor .dock{justify-content:space-between}
.wor header{height:78px;border-bottom:1px solid #ffffff29}
.wor nav{gap:22px}
.wor header button,.wor main button,.wor select,.wor .trip input,.wor .refine input{font:inherit;font-size:14px;font-weight:600;border:none;color:inherit;background:none;cursor:pointer}
.wor main button,.wor header button{justify-content:center;padding:10px 14px;border-radius:10px;transition:background .15s,color .15s}
.wor header .brand{gap:0;font-size:23px;font-weight:800;letter-spacing:-1.15px;padding:0}
.wor .brand svg{margin-right:9px}
.wor .brand span,.wor .wrap .mint,.wor header button:hover,.wor nav button[aria-pressed=true]{color:var(--orange)}
.wor nav button{padding:9px 5px}
.wor nav .sign{border:1px solid #ffffff73;border-radius:24px;padding:10px 19px;background:#17191d80}
.wor .lead{padding:70px 0 118px}
.wor .eyebrow{text-transform:uppercase;color:#ff9b63;font-size:12px;font-weight:750;letter-spacing:2px}
.wor h1{font-size:clamp(52px,5.8vw,88px);letter-spacing:-.061em;line-height:1.04;margin:17px 0 14px;font-weight:800}
.wor h1 em{color:var(--orange);font-style:italic}
.wor .lead p{font-size:clamp(16px,1.45vw,21px);color:#e2e3e6;letter-spacing:-.02em}
.wor .wrap{position:relative;margin-top:-49px;padding-bottom:105px}
.wor .trip{color-scheme:light;background:#fff;color:#17191e;padding:17px 19px;border-radius:19px;box-shadow:0 14px 35px #0003;gap:0}
.wor .trip label{flex:1;min-width:0;gap:15px;padding:3px 6px 3px 2.1vw;border-left:1px solid #dcdde1}
.wor .trip label.lookup{flex:1.42;padding-left:12px;border:0}
.wor .trip svg{flex:none;color:#e86424;width:21px}
.wor .trip label span{font-size:13px;font-weight:700;width:100%;min-width:0}
.wor .trip input{display:block;width:100%;min-width:0;max-width:100%;padding:0;margin-top:5px;height:23px;color:#464b53;font-weight:500;font-size:15px}
.wor .trip input[type=date]{max-width:159px}
.wor .trip input[type=search]{cursor:text}
.wor .trip input::placeholder{color:#676c76}
.wor .wrap .go{background:var(--orange);color:#180e09;font-weight:700;border:0}
.wor .go:hover{background:#ff9969}
.wor .wrap .find{padding:0 2.3vw;height:60px;border-radius:13px;font-size:16px}
.wor .find svg{color:inherit}
.wor small,.wor main p{font-size:13px;line-height:1.55;color:#adb2bc}
.wor .hints{margin:11px 5px 30px}
.wor .hints button,.wor .applied button,.wor .heading .help{color:#ffa477;padding:5px 0;font-size:13px}
.wor .results{scroll-margin-top:22px}
.wor h2{font-size:29px;letter-spacing:-.04em;margin:0}
.wor .heading h2 small{font-size:13px;font-weight:550;letter-spacing:0;border-radius:18px;padding:2px 10px;background:#25272c;color:#d6d8df}
.wor .heading .help{display:none}
.wor .tools{margin:18px 0 22px}
.wor .chips button,.wor .sorting,.wor dialog button{border:1px solid var(--stroke);color:#e1e3e8;padding:11px 17px}
.wor .chips button:hover,.wor dialog button:hover,.wor .actions button:hover,.wor .sorting:hover{background:#2c2e32}
.wor .tabs button{border-radius:30px;min-width:86px}
.wor .tabs button[aria-pressed=true]{background:#fff;color:#15171d;border-color:white}
.wor .sorting{padding:0 12px;border-radius:10px;position:relative;gap:0}
.wor .sorting svg{position:absolute;pointer-events:none}
.wor .sorting svg:last-child{right:12px}
.wor select{appearance:none;padding:12px 23px;line-height:16px}
.wor option{background:#18191b}
.wor .applied{margin:-6px 0 16px;overflow-wrap:anywhere}
.wor .applied small{background:#27282c;padding:6px 12px;border-radius:30px}
.wor .rides{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}
.wor article,.wor .panel,.wor dialog,.wor .placeholder{background:#1a1b1f;border:1px solid #303236;border-radius:18px;color:white}
.wor article{position:relative;overflow:hidden;display:flex;flex-direction:column}
.wor article:hover{border-color:#595b60}
.wor .placeholder{height:370px;background:linear-gradient(115deg,#1a1b1f,#24262a,#1a1b1f)}
.wor .panel{padding:22px}
.wor article .picture{width:100%;padding:0;overflow:hidden;border-radius:0;aspect-ratio:1.78;background:#23252a}
.wor article img,.wor th img{width:100%;height:100%;object-fit:cover;transition:transform .3s}
.wor article .picture:hover img{transform:scale(1.04)}
.wor article .heart,.wor .status{position:absolute;top:14px;background:#101113cf;backdrop-filter:blur(12px);color:white;border-radius:25px}
.wor article .heart{right:14px;padding:10px}
.wor article .heart[aria-pressed=true],.wor .actions button[aria-pressed=true]{color:#ff905d}
.wor .status{left:14px;font-size:12px;font-weight:600;padding:7px 11px;pointer-events:none}
.wor .ready:before{content:"";display:inline-block;width:7px;height:7px;background:#72e8b4;border-radius:50%;margin-right:7px}
.wor .body{padding:20px;display:flex;flex-direction:column;flex:1}
.wor .kind{font-size:12px;color:#ff9d6f;letter-spacing:.05em;font-weight:600}
.wor .body h2{font-size:22px;margin:8px 0 5px}
.wor .body p{margin-bottom:19px;font-size:14px}
.wor .cost{margin:auto 0 6px}
.wor .cost b{font-size:22px;letter-spacing:-.04em}
.wor .cost .go{font-size:13px;padding:11px 13px}
.wor .actions{margin-top:16px;border-top:1px solid var(--stroke);padding-top:8px}
.wor .actions button{font-size:13px;padding:9px 3px;color:#d0d3da}
.wor .more{margin:30px auto;border:1px solid var(--stroke)}
.wor .dock{position:fixed;bottom:16px;left:50%;transform:translateX(-50%);max-width:96%;padding:9px;background:#202227fa;border:1px solid #52545a;box-shadow:0 8px 34px #000a;border-radius:15px;z-index:40;white-space:nowrap}
.wor .dock .chips{flex-wrap:nowrap}
.wor .dock .chips button{padding:4px;gap:3px}
.wor .dock img{width:46px;height:32px;border-radius:5px;object-fit:cover}
.wor dialog{width:min(900px,95vw);margin:auto;max-height:92dvh;padding:26px}
.wor dialog::backdrop{background:#02060cd9;backdrop-filter:blur(5px)}
.wor dialog p,.wor dialog .line{margin:12px 0;font-size:15px}
.wor dialog h3{margin:22px 0 12px;font-size:17px}
.wor dialog:not([aria-label="Compare rides"]){max-width:580px}
.wor dialog.calendar{max-width:700px}
.wor .prices{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;margin:20px 0}
.wor .prices button{flex-direction:column;gap:6px;min-width:0;height:140px;padding:12px 0;background:#24262a}
.wor button:disabled{opacity:.52;cursor:not-allowed}
.wor .prices i{width:34%;border-radius:4px 4px 0 0;margin-top:auto}
.wor .prices b{font-size:19px}
.wor .prices strong{font-size:13px}
.wor dialog button[aria-pressed=true]{border-color:#ff905d;color:#ffa479;background:#33211c}
.wor .refine input[type=number]{width:100%;background:#101113;border:1px solid var(--stroke);padding:14px;border-radius:10px;cursor:text}
.wor .inline{margin:20px 0;accent-color:#ff7637}
.wor .inline input{height:18px;width:18px}
.wor table{width:100%;margin:14px 0;border-collapse:collapse}
.wor th,.wor td{text-align:left;padding:10px 8px;border-bottom:1px solid var(--stroke);font-size:14px}
.wor tbody th{color:#b2c1d3}
.wor thead th:not(:first-child){min-width:150px}
.wor th img{height:110px;display:block;margin-bottom:10px;border-radius:8px}
.wor tbody tr:nth-child(4){color:#81ebca;background:#16302e;font-weight:700}
.wor footer{border-top:1px solid var(--stroke);margin-top:42px;padding-top:24px}
@media(max-width:1060px){
 .wor .bound{width:93%}.wor .rides{grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}
 .wor .trip label{padding-left:10px;gap:7px}.wor .trip input{font-size:14px}.wor .trip label.lookup{flex:1.25}.wor .trip{padding:14px}
 .wor .scene{width:75%}.wor nav{gap:14px}
}
@media(max-width:820px){
 .wor .trip{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}.wor .trip label.lookup,.wor .find{grid-column:1/-1}
 .wor .trip label.lookup{border-bottom:1px solid #ddd;padding:0 4px 10px}.wor .trip label:nth-child(2){border:none;padding-left:4px}
 .wor .wrap .find{height:46px}.wor .lead{padding:48px 0 105px}.wor .how,.wor .navFleet{display:none}.wor .heading .help{display:flex}
 .wor .hints{margin-bottom:22px}.wor .lead p{max-width:290px;line-height:1.5}
}
@media(max-width:660px){
 @media(max-width:360px){.wor header .brand svg{display:none}} .wor nav button[aria-label="Sign out"]{padding:4px} .wor .bound{width:92%}.wor header{height:64px}.wor header .brand{font-size:18px}.wor .brand svg{width:30px;margin-right:4px}
 .wor nav{gap:2px}.wor nav button{font-size:12px;padding:4px;min-height:38px}.wor nav .tripsLink{color:#ff914f}.wor nav button:has(+button[aria-label="Sign out"]) svg:not(.lucide-calendar-days){display:none}.wor nav button span,.wor nav .sign svg{display:none}.wor nav .sign{padding:8px 12px}
 .wor .scene{width:100%;background-image:linear-gradient(180deg,#090a0de6,#090a0db5 38%,transparent 65%,#101113),url(https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=900&q=82);background-position:center 24%}
 .wor .scene.two{background-image:linear-gradient(180deg,#090a0de6,#090a0db5 38%,transparent 65%,#101113),url(https://images.unsplash.com/photo-1558981806-ec527fa84c39?w=900&q=82)}
 .wor .lead{padding:23px 0 164px}.wor h1{font-size:43px;margin:9px 0}.wor .eyebrow{font-size:10px}.wor .lead p{display:none}
 .wor .trip label:not(.lookup) svg{display:none}.wor .trip input{font-size:14px}.wor .trip label span{font-size:12px}
 .wor .hints{gap:2px;margin-inline:0}.wor .hints small,.wor .hints button{font-size:11px;gap:3px}.wor .hints svg{display:none}
 .wor h2{font-size:23px}.wor .heading .help{font-size:12px}.wor .tabs,.wor .utility{width:100%;flex-wrap:nowrap}
 .wor .tools{margin:14px 0}.wor .tabs button{flex:1;min-width:auto;padding:10px}
 .wor .utility{justify-content:space-between}.wor .utility button,.wor .sorting{font-size:13px;padding:9px 11px}.wor .sorting{padding-block:0}.wor select{font-size:13px;padding-block:9px}
 .wor .rides{grid-template-columns:minmax(0,1fr)}.wor dialog{padding:15px}.wor .dock .chips{gap:3px}.wor .dock img{width:28px}.wor .dock .go{padding:10px 6px}
 .wor .prices{grid-template-columns:repeat(4,minmax(0,1fr))}.wor .prices button{height:105px}.wor .prices i{max-height:22px}
}
.wor .bikeLayout{display:grid;grid-template-columns:174px minmax(0,1fr);gap:24px;align-items:start}
.wor .stylePanel{border:1px solid var(--stroke);background:#16171a;border-radius:18px;padding:13px}
.wor .stylePanel h3{font-size:17px;letter-spacing:-.03em;margin:4px 0 14px}
.wor .styleTiles{display:grid;gap:10px}
.wor .styleTiles button{--bike-bg:#1c1e22;flex-direction:column;gap:3px;width:100%;background:var(--bike-bg);border:1px solid #393b42;padding:10px 3px 12px;color:#f1f2f3;border-radius:13px}
.wor .styleTiles button:hover{border-color:#fa9b68}
.wor .styleTiles button[aria-pressed=true]{--bike-bg:#35241f;border-color:#ff8043;color:#ffb68e}
.wor .styleTiles svg{max-width:95%;height:auto}
.wor .styleTiles small{font-size:12px;font-weight:400}
.wor .stylePanel .clearStyle{font-size:12px;padding:5px;color:#ff9d6f}
.wor .stylePanel .line{margin-bottom:6px}
.wor .stylePanel .line h3{margin-bottom:7px}
.wor .bikeResults{min-width:0}
.wor .bikeResults .rides{grid-template-columns:repeat(auto-fit,minmax(min(290px,100%),1fr));gap:18px}
.wor .bikeResults .rides article{width:100%;max-width:500px}
.wor .bikeResults .body{padding:16px}
.wor .bikeResults .cost .go{padding:10px 9px}
.wor .bikeResults .kind{letter-spacing:.015em}
@media(max-width:940px){
 .wor .bikeLayout{display:block}
 .wor .stylePanel{padding:0;border:none;background:transparent;margin-bottom:20px}
 .wor .styleTiles{grid-template-columns:repeat(6,minmax(0,1fr));gap:8px}
 .wor .carTiles{grid-template-columns:repeat(3,minmax(0,1fr))}
 .wor .styleTiles button{font-size:13px;padding:6px 2px}
 .wor .styleTiles svg{max-width:88px;width:90%}
}
@media(max-width:660px){
 .wor .styleTiles{grid-template-columns:repeat(3,minmax(0,1fr))}
 .wor .styleTiles button{min-height:94px;gap:1px}
 .wor .styleTiles small{font-size:11px}
 .wor .bikeResults .rides{grid-template-columns:1fr}
 .wor .bikeResults .rides article{max-width:none}
}

@media(prefers-reduced-motion:reduce){.wor *{transition:none!important}}

`;
