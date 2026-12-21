import {Security,Desk,paymentLabel,GatewayDesk} from '../Components/RentalTools';
import React,{useState,useEffect,useContext,useRef} from 'react';
import axios from 'axios';
import {ApexContext} from '../Context/ApexContext';
import {ArrowUpRight,ArrowRight,Bike,Car,CalendarDays,Clock,CheckCircle,ChevronLeft,ChevronRight,Download,IndianRupee,LayoutDashboard,LogOut,Plus,RefreshCw,Search,Settings,Trash2,X,Pencil,MapPin,Upload} from 'lucide-react';

const host=['localhost','127.0.0.1'].includes(window.location.hostname)?'http://localhost:5000':'https://wheelsonroad-api.onrender.com';
const api=host+'/api/';
const auth=()=>({headers:{Authorization:'Bearer '+localStorage.getItem('apexlease_token')},timeout:30000});
const statuses=['Pending Approval','Confirmed','Active (Rented)','Completed','Cancelled'];
const shifts=['Pick-ups today','Returns today','Overdue returns'];
const dayKey=d=>d&&Number.isFinite(+new Date(d))?Math.floor((+new Date(d)+19800000)/86400000):NaN;
function matchesStatus(b,filter,today){
  if(filter===shifts[0])return b.status==='Confirmed'&&dayKey(b.startDate)===today;
  if(filter===shifts[1])return b.status==='Active (Rented)'&&dayKey(b.endDate)===today;
  if(filter===shifts[2])return b.status==='Active (Rented)'&&dayKey(b.endDate)<today;
  return filter==='All'||b.status===filter;
}
const types={Superbike:['100–200 cc','Over 200–500 cc','Over 500–1300 cc'],Car:['Everyday','Luxury','Sports']};
const tabs=[['Overview',LayoutDashboard],['Bookings',CalendarDays],['Fleet',Car],['Payments',Settings]];
const money=n=>Number.isFinite(n)?'₹'+n.toLocaleString('en-IN'):'—';
const fmt=(d,opts={day:'numeric',month:'short',year:'numeric'})=>d&&Number.isFinite(+new Date(d))?new Date(d).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',...opts}):'—';
const identify=b=>'#'+b._id.slice(-6).toUpperCase();
const person=b=>b.user?.name||b.user?.email||'Customer unavailable';
const charge=b=>Number.isFinite(b.totalCost)&&Number.isFinite(b.securityDeposit)?b.totalCost-b.securityDeposit:null;
const search=(q,...fields)=>fields.join(' ').toLowerCase().includes(q.trim().toLowerCase());
function imageUrl(url){
  if(!url)return '';
  if(url.startsWith('/uploads/'))return host+url;
  return url.replace(/^http:\/\/localhost:5000\/uploads\//,host+'/uploads/');
}
function Photo({v}){
  const [bad,setBad]=useState('');
  const src=imageUrl(v?.images?.[0]);
  return <span className="thumb">{src&&src!==bad?<img loading="lazy" alt="" src={src} onError={()=>setBad(src)}/>:v?.vehicleType==='Superbike'?<Bike/>:<Car/>}</span>;
}
function csv(rows){
  const cell=value=>{
    const text=String(value??'');
    return '"'+(/^\s*[=+@-]/.test(text)?"'":'')+text.replace(/"/g,'""')+'"';
  };
  const data=[['ID','Vehicle','Customer','Pick-up','Return','Days','Rental INR','Deposit INR','Total INR','Booking','Payment'],
    ...rows.map(b=>[b._id,b.vehicle?.title,person(b),fmt(b.startDate),fmt(b.endDate),b.totalDays,charge(b),b.securityDeposit,b.totalCost,b.status,b.paymentStatus])];
  const url=URL.createObjectURL(new Blob(['\uFEFF'+data.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='WheelsOnRoad-bookings.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function Pager({count,page,setPage}){
  if(count<=12)return null;
  return <div className="pager line"><small>{page*12+1}–{Math.min(count,(page+1)*12)} of {count}</small><div className="row">
    <button aria-label="Previous page" disabled={!page} onClick={()=>setPage(page-1)}><ChevronLeft/></button>
    <button aria-label="Next page" disabled={(page+1)*12>=count} onClick={()=>setPage(page+1)}><ChevronRight/></button>
  </div></div>;
}
function Modal({title,close,children,locked}){
  const ref=useRef(null);
  useEffect(()=>{const el=ref.current;el.showModal();return ()=>el.close();},[]);
  return <dialog ref={ref} aria-label={title} onCancel={e=>{e.preventDefault();if(!locked)close();}}>
    <div className="line"><h2>{title}</h2><button type="button" aria-label="Close" disabled={locked} onClick={close}><X/></button></div>
    {children}
  </dialog>;
}
function Editor({vehicle,settings,close,save}){
  const pay=!!settings;
  const [form,setForm]=useState(()=>{
    if(pay)return Object.fromEntries(['upiId','upiName','upiDescription','paymentInstructions','qrCodeImageUrl','upiEnabled'].map(k=>[k,k==='upiEnabled'?settings[k]!==false:settings[k]??'']));
    const fields={title:'',brand:'',model:'',year:new Date().getFullYear(),vehicleType:'Superbike',category:types.Superbike[0],description:'',engineCC:'',powerHP:'',dailyRate:'',weekendSurgeRate:'',securityDeposit:'',transmission:'Manual',locationBranch:''};
    return {...Object.fromEntries(Object.keys(fields).map(k=>[k,vehicle?.[k]??fields[k]])),cover:imageUrl(vehicle?.images?.[0])};
  });
  const [busy,setBusy]=useState(''),[error,setError]=useState('');
  const photo=pay?'qrCodeImageUrl':'cover';
  function change(k,value){
    setForm(old=>({...old,[k]:value,...(k==='vehicleType'?{category:types[value][0]}:{})}));
  }
  function field(k,label,opts={}){
    const props={name:k,value:form[k],onChange:e=>change(k,e.target.value),required:!opts.optional};
    return <label className={opts.wide?'wide':''}>{label}
      {opts.choices?<select {...props}>{opts.choices.map(x=><option key={x} value={x}>{x==='Superbike'?'Bike / scooter':x}</option>)}</select>:
       opts.area?<textarea {...props} rows="3"/>:<input {...props} type={opts.type||(opts.min!=null?'number':'text')} min={opts.min} step={opts.step} max={opts.max}/>}
    </label>;
  }
  async function upload(e){
    const file=e.target.files?.[0];if(!file)return;
    e.target.value='';
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)){setError('Choose a JPEG, PNG or WebP image.');return;}
    setBusy('Uploading…');setError('');
    try{
      const data=new FormData();data.append('vehicleImage',file);
      const result=await axios.post(host+'/upload',data,auth());
      if(!result.data.image_url)throw Error();
      change(photo,imageUrl(result.data.image_url));
    }catch{setError('Upload failed. Retry or use an image URL.');}
    finally{setBusy('');}
  }
  async function submit(e){
    e.preventDefault();if(busy)return;
    setError('');
    const body=Object.fromEntries(Object.entries(form).map(([k,v])=>[k,typeof v==='string'?v.trim():v]));
    if(body[photo]&&!/^(https?:\/\/|\/uploads\/)/i.test(body[photo]))return setError('Use an HTTP or HTTPS image link.');
    if(pay&&body.upiEnabled&&(!body.upiId||!body.upiName))return setError('Enter the UPI ID and merchant name.');
    if(!pay){
      if(!body.title||!body.brand||!body.locationBranch||!body.cover)return setError('Enter a title, brand, branch and cover photo.');
      for(const k of ['year','engineCC','powerHP','dailyRate','weekendSurgeRate','securityDeposit'])body[k]=Number(body[k]);
      body.images=[body.cover,...(vehicle?.images||[]).slice(1)];delete body.cover;
    }
    setBusy('Saving…');
    try{await save(body);}catch(err){setError(err.response?.data?.message||'Could not save changes. Please try again.');}
    finally{setBusy('');}
  }
  return <form onSubmit={submit} className="panel editor">
    <div className="line"><h2>{pay?'Manual UPI details':vehicle?'Edit vehicle':'Add vehicle'}</h2>{!pay&&<button type="button" disabled={!!busy} onClick={close}>Cancel</button>}</div>
    <fieldset disabled={!!busy}>
      {pay?<><label className="toggle wide"><input type="checkbox" checked={form.upiEnabled} onChange={e=>change('upiEnabled',e.target.checked)}/>Enable saved UPI preferences</label>
        {field('upiId','UPI ID',{optional:!form.upiEnabled})}{field('upiName','Merchant name',{optional:!form.upiEnabled})}
        {field('upiDescription','Transaction description',{wide:true,optional:true})}
        {field('paymentInstructions','Payment instructions',{wide:true,area:true,optional:true})}
      </>:<>
        {field('vehicleType','Vehicle type',{choices:Object.keys(types)})}
        {field('category','Category',{choices:[...new Set([...types[form.vehicleType],form.category])]})}
        {field('title','Listing title',{wide:true})}{field('brand','Brand')}{field('model','Model',{optional:true})}
        {field('year','Year',{min:1885,max:new Date().getFullYear()+1})}{field('locationBranch','Pick-up branch')}
        {field('engineCC','Engine (cc)',{min:vehicle?0:1,step:'any'})}{field('powerHP','Power (hp)',{min:vehicle?0:0.1,step:'any'})}
        {field('transmission','Transmission',{choices:['Manual','Automatic','Quickshifter']})}
        {field('securityDeposit','Security deposit (₹)',{min:vehicle?0:1,step:'any'})}
        {field('dailyRate','Weekday / day (₹)',{min:1,step:'any'})}{field('weekendSurgeRate','Weekend / day (₹)',{min:1,step:'any'})}
        {field('description','Description',{wide:true,area:true,optional:true})}
      </>}
      {field(photo,pay?'QR image URL':'Cover image URL',{optional:pay,wide:true,type:form[photo]?.startsWith('/uploads/')?'text':'url'})}
      <div className="wide media">{form[photo]&&<img className={pay?'qr':''} alt={pay?'QR preview':'Cover preview'} src={imageUrl(form[photo])}/>}
        <label className="upload"><Upload/>Upload {pay?'QR code':'photo'}<input type="file" accept="image/png,image/jpeg,image/webp" onChange={upload}/></label>
      </div>
    </fieldset>
    {error&&<p role="alert">{error}</p>}
    <button className="primary" disabled={!!busy}>{busy||(pay?'Save payment settings':vehicle?'Save changes':'Add to fleet')}</button>
  </form>;
}

export function AdminPage({onPageChange}){
  const {user,logout,vehicles,loading:loadingFleet,fetchVehicles,addVehicle,updateVehicle,deleteVehicle}=useContext(ApexContext);
  const [tab,setTab]=useState('Overview'),[rows,setRows]=useState([]),[settings,setSettings]=useState(null);
  const [busy,setBusy]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [query,setQuery]=useState(''),[filter,setFilter]=useState('All'),[page,setPage]=useState(0);
  const [edit,setEdit]=useState(null),[action,setAction]=useState(null),[saving,setSaving]=useState(false),[issue,setIssue]=useState('');
  const [revision,refresh]=React.useReducer(n=>n+1,0);
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    const update=()=>setNow(Date.now());
    const timer=setInterval(update,60000);
    window.addEventListener('focus',update);
    return ()=>{clearInterval(timer);window.removeEventListener('focus',update);};
  },[]);
  const today=dayKey(now);
  const admin=user?.role==='admin';
  const overview=tab==='Overview',fleet=tab==='Fleet',payments=tab==='Payments';
  const resource=payments?'payment-settings':'bookings/all';
  useEffect(()=>{
    if(!admin)return;
    const controller=new AbortController();
    setBusy(true);setError('');
    axios.get(api+resource,{...auth(),signal:controller.signal}).then(({data})=>{
      if(controller.signal.aborted)return;
      if(resource==='bookings/all'){
        if(!Array.isArray(data))throw Error();
        setRows(data);
      }else setSettings(data);
    }).catch(e=>{
      if(!controller.signal.aborted)setError([401,403].includes(e.response?.status)?'Sign in with an admin account to continue.':'Could not load '+(resource==='bookings/all'?'bookings':'payment settings')+'. Please retry.');
    }).finally(()=>{if(!controller.signal.aborted)setBusy(false);});
    return ()=>controller.abort();
  },[admin,revision,resource]);
  useEffect(()=>{
    if(!notice)return;
    const timeout=setTimeout(()=>setNotice(''),5000);return ()=>clearTimeout(timeout);
  },[notice]);
  const home=()=>onPageChange('fleet');
  if(!admin)return <div className="worAdmin"><style>{styles}</style><main className="frame"><h1>Admin access required</h1><button onClick={home}>Back to fleet</button></main></div>;
  function navigate(next,status='All'){
    setTab(next);setFilter(status);setQuery('');setPage(0);setEdit(null);setNotice('');
    if(next==='Payments'&&!payments){setBusy(true);setSettings(null);}
    if(payments&&next!=='Payments'){setBusy(true);setError('');}
    window.scrollTo(0,0);
  }
  const pending=rows.filter(b=>b.status===statuses[0]);
  const active=rows.filter(b=>b.status===statuses[2]);
  const revenue=rows.reduce((n,b)=>n+(b.paymentStatus==='CONFIRMED'&&b.status!=='Cancelled'?(charge(b)??0):0),0);
  const bikes=vehicles.filter(v=>v.vehicleType==='Superbike').length;
  const days=Array.from({length:7},(_,i)=>{
    const day=new Date(now+i*86400000);
    return {day,count:rows.filter(b=>b.status==='Confirmed'&&dayKey(day)===dayKey(b.startDate)).length};
  });
  const peak=Math.max(1,...days.map(d=>d.count));
  const candidates=overview?(pending.length?pending.slice().reverse():rows):rows;
  const bookings=candidates.filter(b=>matchesStatus(b,filter,today)&&search(query,b._id,identify(b),person(b),b.user?.email,b.vehicle?.title,b.vehicle?.locationBranch));
  if(shifts.includes(filter))bookings.sort((a,b)=>new Date(a.endDate)-new Date(b.endDate));
  const inventory=vehicles.filter(v=>(filter==='All'||v.vehicleType===filter)&&search(query,v.title,v.brand,v.model,v.locationBranch,v.category));
  const list=fleet?inventory:bookings;
  const current=Math.min(page,Math.max(0,Math.ceil(list.length/12)-1));
  const shown=overview?list.slice(0,5):list.slice(current*12,current*12+12);
  const openAction=value=>{setAction(value);setIssue('');};
  async function apply(){
    if(saving)return;
    setSaving(true);setIssue('');
    try{
      if(action.remove){
        await deleteVehicle(action.remove._id);setNotice('Vehicle removed.');
      }else{
        const {booking,status}=action;
        const result=await axios.put(api+'bookings/'+booking._id+'/status',{status},auth());
        if(result.data.status!==status)throw Error();
        setRows(old=>old.map(b=>b._id===booking._id?{...b,status}:b));
        setNotice(identify(booking)+' updated to '+status+'.');
      }
      setAction(null);
    }catch{setIssue('Change failed. Check your connection and try again.');}
    finally{setSaving(false);}
  }
  const add=()=>{navigate('Fleet');setEdit({});};
  const failure=<div className="empty" role="alert">{error}<button onClick={refresh}>Retry</button></div>;
  const showData=!busy&&!error;
  const metrics=[
    ['Pending approval',pending.length,Clock,'Bookings',statuses[0]],
    ['Active rentals',active.length,CalendarDays,'Bookings',statuses[2]],
    ['Fleet size',vehicles.length,Car,'Fleet','All'],
    ['Rental income (INR)',money(revenue),IndianRupee,null,null]
  ];
  return <div className="worAdmin"><style>{styles}</style>
    <header><div className="frame line">
      <button className="logo" onClick={home} aria-label="WheelsOnRoad home"><svg viewBox="0 0 46 30" aria-hidden="true"><path d="M1 3h8l4 15L22 3h7l2 15L39 3h7L32 28h-7l-2-14-9 14H7Z" fill="#ff782f"/></svg>Wheels<span>On</span>Road</button>
      <div className="row links"><Security/><button onClick={home}>View site <ArrowUpRight/></button><button aria-label="Sign out" onClick={()=>{logout();home();}}><LogOut/></button></div>
    </div></header>
    <main className="frame">
      <div className="eyebrow">Administration</div>
      <div className="line title"><h1>{overview?'Dashboard':fleet?'Fleet inventory':payments?'Payments':'Bookings'}</h1>
        {!payments&&!edit&&<div className="row">
          <button aria-label="Refresh data" title="Refresh data" disabled={busy||loadingFleet} onClick={()=>{setNow(Date.now());refresh();fetchVehicles();}}><RefreshCw/></button>
          <button className="primary" onClick={add}><Plus/>Add vehicle</button>
        </div>}
      </div>
      <nav className="adminSections" aria-label="Admin sections">{tabs.map(([label,Icon])=><button key={label} aria-pressed={tab===label} onClick={()=>navigate(label)}><Icon aria-hidden="true"/><span>{label}</span></button>)}</nav>
      {notice&&<p className="notice" role="status"><CheckCircle/>{notice}</p>}
      {overview&&<>
        <section className="metrics">{metrics.map(([title,value,Icon,section,status])=>{
          const content=<><span className="line">{title}<Icon/></span><strong>{(section==='Fleet'?loadingFleet||!vehicles.length:!showData)?'—':value}</strong>{!section&&<small>Excludes deposits & cancellations</small>}</>;
          return section?<button className="panel" key={title} onClick={()=>navigate(section,status)}>{content}</button>:<div className="panel" key={title}>{content}</div>;
        })}</section>
        <section className="panel schedule" aria-label="Daily operations">
          <div><h2>Today</h2><small>{fmt(now)} · IST</small></div>
          {shifts.map((label,index)=>{
            const count=rows.filter(b=>matchesStatus(b,label,today)).length;
            return <button key={label} className={index===2&&count?'late':''} disabled={!showData} onClick={()=>navigate('Bookings',label)}><span>{label}</span><b>{showData?count:'—'}</b><ChevronRight/></button>;
          })}
        </section>
        {showData&&<Desk rows={rows} vehicles={vehicles} refresh={fetchVehicles}/>}
        <div className="insights">
          <section className="panel"><div className="line"><h2>Confirmed pick-ups</h2><small>Next 7 days · IST</small></div>
            <div className="bars">{days.map(({day,count},i)=><div key={i}><b>{showData?count:'—'}</b><div className="track"><i style={{height:showData?count/peak*100+'%':0}}/></div><small>{i===0?'Today':fmt(day,{day:'numeric',month:'short'})}</small></div>)}</div>
          </section>
          <section className="panel mix"><div className="line"><h2>Fleet mix</h2><button onClick={()=>navigate('Fleet')}>Inventory <ArrowRight/></button></div>
            {vehicles.length?<><div className="split"><i style={{width:bikes/vehicles.length*100+'%'}}/></div>
            <button onClick={()=>navigate('Fleet','Superbike')}><Bike/> Bikes & scooters <b>{bikes}</b><ChevronRight/></button>
            <button onClick={()=>navigate('Fleet','Car')}><Car/> Cars <b>{vehicles.length-bikes}</b><ChevronRight/></button></>:<p>{loadingFleet?'Loading fleet…':'No fleet data available.'}</p>}
          </section>
        </div>
      </>}
      {payments&&<GatewayDesk/>}
      {payments?<details className="manualPayment"><summary>Manual UPI settings</summary><p>Saved separately from simulator transactions.</p>{busy?<p role="status">Loading payment settings…</p>:error?failure:settings&&<Editor settings={settings} save={async body=>{
        const res=await axios.put(api+'payment-settings',body,auth());
        if(!res.data.success)throw Error();
        setSettings(res.data.settings||body);setNotice('Payment settings saved.');window.scrollTo(0,0);
      }}/>}</details>:edit?<Editor vehicle={edit._id?edit:null} close={()=>setEdit(null)} save={async body=>{
        if(edit._id)await updateVehicle(edit._id,body);else await addVehicle(body);
        setEdit(null);setNotice(edit._id?'Vehicle updated.':'Vehicle added.');window.scrollTo(0,0);
      }}/>:<section className="panel records">
        {overview?<div className="line"><h2>{pending.length?'Awaiting approval':'Latest bookings'}</h2><button className="link" onClick={()=>navigate('Bookings',pending.length?statuses[0]:'All')}>View all <ArrowRight/></button></div>:
          <div className="toolbar">
            <label className="search"><Search/><input type="search" aria-label="Search records" placeholder={fleet?'Vehicle, category or branch':'Customer, vehicle or booking ID'} value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}}/></label>
            <select aria-label={fleet?'Vehicle type':'Filter bookings'} value={filter} onChange={e=>{setFilter(e.target.value);setPage(0);}}>
              <option value="All">{fleet?'All vehicles':'All statuses'}</option>
              {fleet?<><option value="Superbike">Bikes & scooters</option><option value="Car">Cars</option></>:[...statuses,...shifts].map(s=><option key={s}>{s}</option>)}
            </select>
            {!fleet&&<button disabled={!showData||!list.length} onClick={()=>csv(list)}><Download/> CSV</button>}
            <small>{list.length} results</small>
          </div>}
        {(fleet?loadingFleet:busy)?<p className="empty" role="status">Loading…</p>:!fleet&&error?failure:!shown.length?
          <div className="empty">{query||filter!=='All'?<>No matches<button onClick={()=>navigate(tab)}>Clear filters</button></>:fleet?<>No fleet data available.<button onClick={()=>fetchVehicles()}>Retry</button></>:'No bookings yet.'}</div>:
          <>{shown.map(item=>{
            const v=fleet?item:item.vehicle;
            return <article key={item._id} className={fleet?'vehicle':'reservation'}>
              <div className="row identity"><Photo v={v}/><div><b>{v?.title||'Vehicle unavailable'}</b><small>{fleet?(v.isAvailable?v.category:'Maintenance'):identify(item)+' · '+person(item)}</small></div></div>
              {fleet?<><div><small>Pick-up branch</small><span className="row"><MapPin/>{v.locationBranch||'—'}</span></div>
                <div><small>Weekday / weekend</small>{money(v.dailyRate)} / {money(v.weekendSurgeRate)}</div>
                <div className="row actions"><button onClick={()=>{setEdit(v);window.scrollTo(0,0);}}><Pencil/> Edit</button><button aria-label={'Delete '+v.title} className="danger" onClick={()=>openAction({remove:v})}><Trash2/></button></div></>:
                <><div><small>Pick-up / return</small>{fmt(item.startDate)} → {fmt(item.endDate)}</div>
                <div><b>{money(item.totalCost)}</b><small className={item.paymentStatus==='CONFIRMED'?'good':'muted'}>{paymentLabel(item)}</small></div>
                <div className="line actions"><span className="pill" data-state={matchesStatus(item,shifts[2],today)?'Cancelled':item.status}>{matchesStatus(item,shifts[2],today)?'Overdue':item.status}</span>
                  <button aria-label={'Review '+identify(item)} onClick={()=>openAction({booking:item,status:item.status})}>Review <ChevronRight/></button></div></>}
            </article>;
          })}{!overview&&<Pager page={current} count={list.length} setPage={n=>{setPage(n);window.scrollTo(0,0);}}/>}</>}
      </section>}
    </main>
    {action&&<Modal title={action.remove?'Remove vehicle?':'Booking '+identify(action.booking)} locked={saving} close={()=>setAction(null)}>
      {action.remove?<p>Delete <b>{action.remove.title}</b> from the fleet? This cannot be undone.</p>:<BookingReview booking={action.booking} status={action.status} change={status=>openAction({...action,status})} saving={saving}/>}
      {issue&&<p role="alert">{issue}</p>}
      <div className="row confirm"><button disabled={saving} onClick={()=>setAction(null)}>Cancel</button>
        <button className={action.remove?'remove':'primary'} disabled={saving||(!action.remove&&action.status===action.booking.status)} onClick={apply}>{saving?'Saving…':action.remove?'Delete vehicle':'Save status'}</button>
      </div>
    </Modal>}
  </div>;
}
function BookingReview({booking:b,status,change,saving}){
  return <>
    <div className="row identity"><Photo v={b.vehicle}/><div><b>{b.vehicle?.title||'Vehicle unavailable'}</b><small>{b.station||b.vehicle?.locationBranch}</small></div></div>
    <p>{person(b)}<small>{b.user?.email}</small></p>
    <p>{fmt(b.startDate)} → {fmt(b.endDate)} · {b.totalDays} {b.totalDays===1?'day':'days'}</p>
    <dl>{[['Rental charge',money(charge(b))],['Security deposit',money(b.securityDeposit)],['Booking total',money(b.totalCost)],['Payment',paymentLabel(b)]].map(([label,value])=><div className="line" key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <label>Booking status<select disabled={saving} value={status} onChange={e=>change(e.target.value)}>{statuses.map(s=><option key={s}>{s}</option>)}</select></label>
    <small>Changing booking status does not confirm or refund a payment.</small>
  </>;
}

const styles=`
.worAdmin .manualPayment{margin:16px 0 32px;padding:16px 20px;border:1px solid #393b42;border-radius:16px;background:#191a1d}
.worAdmin .manualPayment summary{cursor:pointer;font-weight:650}
.worAdmin .manualPayment>p{margin:12px 0;color:#b9bbc2}
.worAdmin .manualPayment .editor{max-width:none;margin-top:16px}
.worAdmin .payDesk{display:grid;gap:16px}
.worAdmin .payDesk h2,.worAdmin .payDesk p,.worAdmin .payDesk h3{margin:0}
.worAdmin .payDesk header.payIntro{position:static;display:block;height:auto;background:transparent;border:0;padding:0}
.worAdmin .payDesk .payIntro p{margin-top:6px;color:#b9bbc2}
.worAdmin .payTools,.worAdmin .payRefund{display:flex;align-items:end;gap:12px;flex-wrap:wrap}
.worAdmin .payTools label,.worAdmin .payRefund label{display:grid;gap:6px;font-weight:600;min-width:0}
.worAdmin .payTools label{flex:1 1 200px}
.worAdmin .payDesk input{box-sizing:border-box;width:100%;min-height:44px;padding:9px 12px;background:#111215;color:white;border:1px solid #51545d;border-radius:10px;font:inherit}
.worAdmin .payRecord{border:1px solid #404149;border-radius:14px;background:#151619;overflow:hidden}
.worAdmin .payRecord summary{padding:16px;cursor:pointer;display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap}
.worAdmin .payRecord summary:after{content:'＋';color:#ff9a63}.worAdmin .payRecord[open] summary:after{content:'−'}
.worAdmin .payRecord summary strong{flex:1 1 120px}.worAdmin .payRecord small{display:block;color:#b8bbc3;font-size:13px}
.worAdmin .payStatus{border-radius:16px;background:#292b32;color:#f0e4dc;padding:4px 10px;font-size:13px}
.worAdmin .payBody{display:grid;gap:14px;padding:15px;border-top:1px solid #393a40}
.worAdmin .payEvent{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px 12px;padding:12px 0;border-bottom:1px solid #393a40}
.worAdmin .payEvent code{font-size:13px;overflow-wrap:anywhere}.worAdmin .payEvent time{color:#b8bbc3;font-size:13px;text-align:right}
.worAdmin .payRefund label{flex:1 1 160px}.worAdmin .payRefund input{max-width:260px}
@media(max-width:560px){.worAdmin .payEvent{grid-template-columns:1fr}.worAdmin .payEvent time{text-align:left}.worAdmin .payRefund label,.worAdmin .payRefund input{width:100%;max-width:none}.worAdmin .payRefund button{width:100%}}

.worAdmin{--orange:#ff803e;--edge:#34363b;--soft:#b0b4be;color-scheme:dark;background:#101113;color:#fafafa;font:14px/1.48 Inter,Arial,sans-serif;min-height:100vh;padding-bottom:55px}
.worAdmin *{box-sizing:border-box}
.worAdmin .frame{width:min(89%,1220px);margin:auto}
.worAdmin header{background:#0a0b0d;border-bottom:1px solid var(--edge)}
.worAdmin header .frame{height:76px}
.worAdmin :is(.row,.line,button,nav,.toolbar,.search,.eyebrow,.notice,.upload,.toggle){display:flex;align-items:center;gap:9px}
.worAdmin .line{justify-content:space-between}
.worAdmin button,.worAdmin .upload{font:inherit;font-weight:600;color:inherit;cursor:pointer;border:1px solid var(--edge);border-radius:24px;background:transparent;min-height:40px;justify-content:center;padding:0 15px;transition:background .15s,border-color .15s}
.worAdmin svg{width:17px;height:17px;flex:none}
.worAdmin button:hover:not(:disabled),.worAdmin .upload:hover{color:var(--orange);border-color:var(--orange)}
.worAdmin button:disabled{opacity:.53;cursor:default}
.worAdmin :focus-visible,.worAdmin .upload:focus-within{outline:2px solid var(--orange);outline-offset:2px}
.worAdmin :is(header,nav,.mix) button,.worAdmin button.link{border:0;padding:0}
.worAdmin header .links{gap:26px}
.worAdmin .logo{font-size:23px;letter-spacing:-1.15px;font-weight:800;gap:0}
.worAdmin .logo svg{width:43px;height:30px;margin-right:9px}
.worAdmin :is(.logo span,.eyebrow,button.link,.mix .line button,.mix button:nth-of-type(1) svg:first-child){color:var(--orange)}
.worAdmin .eyebrow{font-size:11px;letter-spacing:2px;font-weight:800;text-transform:uppercase;margin:34px 0 4px}
.worAdmin .eyebrow:before{content:'';width:24px;height:2px;background:currentColor}
.worAdmin h1{font-size:clamp(31px,4vw,50px);letter-spacing:-.05em;line-height:1.2}
.worAdmin h2{font-size:19px;letter-spacing:-.55px}
.worAdmin .primary,.worAdmin button.primary:hover:not(:disabled){background:var(--orange);color:#15120f;border:0;min-height:44px;padding:0 19px}
.worAdmin button.primary:hover:not(:disabled){background:#ffa46f}
.worAdmin button[aria-label="Refresh data"],.worAdmin .pager button,.worAdmin .danger,.worAdmin dialog button[aria-label=Close]{width:42px;height:42px;padding:0}
.worAdmin nav.adminSections{
  display:grid;
  grid-template-columns:repeat(4,minmax(0,1fr));
  gap:6px;
  margin:24px 0;
  padding:5px;
  border:1px solid var(--edge);
  border-radius:17px;
  background:#191a1e;
}
.worAdmin .adminSections button{
  position:relative;
  min-width:0;
  min-height:48px;
  padding:0 8px;
  border:1px solid transparent;
  border-radius:12px;
  color:#c2c5ce;
  gap:10px;
  font-size:15px;
  line-height:1.25;
}
.worAdmin .adminSections svg{width:19px;height:19px}
.worAdmin .adminSections button:hover:not(:disabled){background:#25262b;color:white;border-color:transparent}
.worAdmin .adminSections button[aria-pressed=true],
.worAdmin .adminSections button[aria-pressed=true]:hover:not(:disabled){
  background:#39271e;
  color:#ff985e;
  border-color:#9c512a;
}
.worAdmin .adminSections button:focus-visible{outline:2px solid #ffad7c;outline-offset:1px}
.worAdmin .panel,.worAdmin dialog{background:#1b1c20;border:1px solid var(--edge);border-radius:19px;padding:21px;min-width:0;color:#fafafa}
.worAdmin .metrics,.worAdmin .insights{display:grid;gap:16px;grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:16px}
.worAdmin .metrics .panel{display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;gap:0;text-align:left;font-weight:600;align-content:start;position:relative;overflow:hidden}
.worAdmin .metrics .panel:first-child{background:linear-gradient(120deg,#36261f,#211d1c);border-color:#684331}
.worAdmin .metrics span{width:100%;color:#d8dbe2;font-size:13px}
.worAdmin .metrics strong{display:block;font-size:clamp(23px,2.4vw,34px);letter-spacing:-.04em;margin-top:6px;overflow-wrap:anywhere}
.worAdmin .metrics svg{width:33px;height:33px;padding:7px;border-radius:10px;background:#ff803e19;color:#ff935d}
.worAdmin .metrics :nth-child(2) svg{color:#87e6c6;background:#65dbb214}
.worAdmin .metrics :nth-child(3) svg{color:#9dbfff;background:#8caff41c}
.worAdmin small{display:block;font-size:12px;color:var(--soft);font-weight:450}
.worAdmin .insights{grid-template-columns:1.6fr 1fr}
.worAdmin .bars{display:grid;grid-template-columns:repeat(7,1fr);margin-top:20px;text-align:center;gap:7px}
.worAdmin .bars b{font-size:13px}
.worAdmin .track{height:71px;margin:5px auto 9px;width:62%;background:#292b31;display:flex;align-items:end;border-radius:7px}
.worAdmin .track i{width:100%;border-radius:7px;background:linear-gradient(#ffaf76,#fb6d2c)}
.worAdmin .mix button{width:100%;font-size:13px;justify-content:flex-start;min-height:42px}
.worAdmin .mix .line button{width:auto;min-height:28px}
.worAdmin .mix b{margin-left:auto;font-size:16px}
.worAdmin .split{height:12px;background:#a7bcff;border-radius:8px;overflow:hidden;margin:24px 0 16px}
.worAdmin .split i{display:block;height:100%;background:var(--orange);border-right:3px solid #1b1c20}
.worAdmin .mix button:nth-of-type(2) svg:first-child{color:#a7bcff}
.worAdmin .records{padding-block:12px}
.worAdmin .records>.line,.worAdmin .toolbar{padding-block:6px 12px}
.worAdmin .toolbar{flex-wrap:wrap}
.worAdmin .toolbar small{margin-left:auto}
.worAdmin :is(input,select,textarea,.search){min-width:0;max-width:100%;padding:11px 12px;font:inherit;font-weight:450;color:white;background:#111215;border:1px solid #404248;border-radius:12px}
.worAdmin input::placeholder{color:#aaadb7}
.worAdmin .search{width:min(390px,42%);padding:0 13px;color:var(--soft)}
.worAdmin .search input{flex:1;border:none;padding-inline:0;outline:0}
.worAdmin .search:focus-within{border-color:var(--orange)}
.worAdmin article{border-top:1px solid var(--edge);display:grid;grid-template-columns:minmax(210px,1.3fr) 1fr .72fr 262px;gap:16px;align-items:center;padding:16px 0;font-size:13px;overflow-wrap:anywhere}
.worAdmin .vehicle{grid-template-columns:1.35fr .85fr .9fr 144px}
.worAdmin .vehicle .actions{justify-content:flex-end}
.worAdmin article b{font-size:15px}
.worAdmin .identity{gap:13px;min-width:0;overflow-wrap:anywhere}
.worAdmin .thumb{display:grid;place-items:center;flex:none;width:78px;height:55px;border-radius:10px;background:#101113;overflow:hidden}
.worAdmin .thumb img{width:100%;height:55px;object-fit:cover}
.worAdmin .pill{display:inline-block;color:#c2c8d7;background:#ffffff0c;padding:5px 10px;border-radius:20px;font-size:12px;font-weight:650}
.worAdmin [data-state="Pending Approval"]{color:#ffc282;background:#ff9a291a}
.worAdmin [data-state="Active (Rented)"]{color:#90ccff;background:#499eff16}
.worAdmin [data-state=Confirmed],.worAdmin .good,.worAdmin .notice{color:#91ebbe}
.worAdmin [data-state=Cancelled],.worAdmin .danger,.worAdmin [role=alert]{color:#ff9694}
.worAdmin .remove{background:#a53233}
.worAdmin .notice,.worAdmin [role=alert]{margin:12px 0}
.worAdmin .empty{display:grid;justify-items:center;padding:38px 6px;gap:15px}
.worAdmin .pager{border-top:1px solid var(--edge);padding:12px 0 0!important}
.worAdmin .editor{max-width:860px;margin:auto;padding:26px}
.worAdmin fieldset{display:grid;grid-template-columns:1fr 1fr;gap:18px 22px;min-width:0;border:0;padding:20px 0;margin:0}
.worAdmin :is(fieldset,dialog) label:not(.toggle,.upload){display:grid;gap:6px;font-weight:550;min-width:0;color:#d6d8df;font-size:13px}
.worAdmin .wide{grid-column:1/-1}
.worAdmin .toggle input{accent-color:var(--orange);width:18px;height:18px}
.worAdmin .media{display:flex;align-items:center;gap:15px;flex-wrap:wrap}
.worAdmin .media img{max-width:165px;max-height:120px;border-radius:10px}
.worAdmin .media .qr{max-height:180px;background:white;padding:6px}
.worAdmin .upload{position:relative;overflow:hidden}
.worAdmin .upload input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%}
.worAdmin dialog{width:min(92%,470px);max-height:90dvh;margin:auto;padding:24px;overflow-wrap:anywhere}
.worAdmin dialog::backdrop{background:#000b;backdrop-filter:blur(5px)}
.worAdmin dialog :is(p,.identity,dl,label){margin:18px 0}
.worAdmin dl{padding:12px 16px;border-radius:12px;background:#111215}
.worAdmin dl .line{padding:5px 0}
.worAdmin dt{color:var(--soft)}
.worAdmin .confirm{justify-content:flex-end;margin-top:24px}
.worAdmin .schedule{display:grid;grid-template-columns:150px repeat(3,1fr);gap:12px;align-items:center;margin-bottom:16px}
.worAdmin .schedule button{border-radius:12px;background:#141518;min-height:52px;font-size:13px}
.worAdmin .schedule b{margin-left:auto;font-size:19px}
.worAdmin .schedule button.late{color:#ffaba2;border-color:#783d3c;background:#321e20}
.worAdmin .schedule svg{color:var(--soft)}
@media(max-width:930px){
.worAdmin .schedule{grid-template-columns:repeat(3,1fr)}
.worAdmin .schedule>div{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between}
}
@media(max-width:660px){
.worAdmin .schedule{grid-template-columns:1fr;gap:7px;margin-bottom:10px}
.worAdmin .schedule button{min-height:44px}
}
@media(max-width:1150px){
.worAdmin .frame{width:94%}
.worAdmin article.reservation{grid-template-columns:1fr 1fr}
.worAdmin .reservation .actions{justify-content:flex-start}
}
@media(max-width:880px){
.worAdmin .metrics{grid-template-columns:1fr 1fr}
.worAdmin .insights{grid-template-columns:1fr}
.worAdmin article.vehicle{grid-template-columns:1fr 1fr}
.worAdmin .links span{display:none}
.worAdmin .vehicle .actions{justify-content:flex-start}
}
@media(max-width:660px){
.worAdmin .frame{width:92%}
.worAdmin .logo{font-size:18px}.worAdmin .logo svg{width:27px;margin-right:4px}
.worAdmin header .frame{height:64px}.worAdmin header .links{gap:12px;font-size:12px}.worAdmin .links button:first-child svg{display:none}
.worAdmin .eyebrow{margin:22px 0 8px;font-size:10px}
.worAdmin .title{flex-wrap:wrap}.worAdmin .title button{font-size:12px;padding:0 11px;min-height:38px;gap:4px}
.worAdmin .title .row{gap:5px}.worAdmin h1{font-size:27px}
.worAdmin nav.adminSections{gap:2px;padding:4px;margin:17px 0 16px;border-radius:15px}
.worAdmin .adminSections button{font-size:clamp(11px,3.1vw,13px);flex-direction:column;gap:6px;min-height:60px;padding:6px 0;border-radius:10px}
.worAdmin .adminSections svg{width:18px;height:18px}
.worAdmin .panel,.worAdmin .editor{padding:14px}
.worAdmin .metrics,.worAdmin .insights{gap:10px;margin-bottom:10px}
.worAdmin .metrics svg{width:25px;height:25px;padding:4px}
.worAdmin .metrics span{font-size:12px;gap:4px}
.worAdmin .metrics small{font-size:10px}
.worAdmin .metrics strong{margin-top:2px}
.worAdmin h2{font-size:16px}.worAdmin .bars{gap:3px}.worAdmin .bars small{font-size:10px}.worAdmin .bars .track{height:50px}
.worAdmin .mix .split{margin:14px 0 8px}
.worAdmin .records>.line button,.worAdmin .toolbar button{font-size:12px}
.worAdmin article:is(.reservation,.vehicle){grid-template-columns:1fr;gap:12px}
.worAdmin .reservation .actions{justify-content:space-between}
.worAdmin .vehicle .actions{justify-content:space-between}
.worAdmin article>div:not(.identity,.actions){display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap}
.worAdmin .search{width:100%}.worAdmin .toolbar select{flex:1;font-size:13px}.worAdmin .toolbar small{width:100%}
.worAdmin fieldset{grid-template-columns:minmax(0,1fr);gap:13px}
.worAdmin :is(.editor input,.editor textarea,.editor select,.search input){font-size:16px}
.worAdmin dialog{padding:17px}
}
`;
