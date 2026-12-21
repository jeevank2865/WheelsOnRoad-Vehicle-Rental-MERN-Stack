import React,{useEffect,useState,useContext,useRef,useMemo} from 'react';
import {createPortal} from 'react-dom';
import {ApexContext} from '../Context/ApexContext';
import {ArrowUpRight,CalendarDays,FileText,KeyRound,MapPin,Sparkles,Users,Wrench,X} from 'lucide-react';

const root='http://localhost:5000/api/';
const money=n=>'₹'+Number(n).toLocaleString('en-IN');
const local=d=>!Number.isFinite(+new Date(d))?"":new Date(+new Date(d)+19800000).toISOString().slice(0,16);
const date=d=>new Date(d).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'});
const hubs=[['MG Road',12.9755,77.6068],['Indiranagar',12.9784,77.6408],['Majestic',12.9757,77.5728]];
async function request(path,body,method='POST'){
  const token=localStorage.getItem('apexlease_token');
  const headers={'Content-Type':'application/json'};
  if(token&&!path.startsWith('auth/reset'))headers.Authorization='Bearer '+token;
  const res=await fetch(root+path,{method:body?method:'GET',headers,body:body?JSON.stringify(body):undefined,cache:'no-store'});
  const data=await res.json();
  if(!res.ok)throw Error(data.message||'Please try again.');
  return data;
}
function useTask(){
  const [error,fail]=useState(''),[busy,wait]=useState(false);
  const pending=useRef(false);
  async function run(work){
    if(pending.current)return;
    pending.current=true;fail('');wait(true);
    try{await work()}catch(e){fail(e.response?.data?.message||e.message||'Please retry.')}
    finally{pending.current=false;wait(false)}
  }
  return {run,busy,error,fail};
}
function Sheet({title,close,children,busy=false}){
  const modal=useRef(null);
  useEffect(()=>{const el=modal.current;el.showModal();return ()=>el.close()},[]);
  return createPortal(<dialog ref={modal} className="worSheet" aria-label={title} onCancel={e=>{e.preventDefault();if(!busy)close()}}>
    <style>{css}</style><div className="rtHead"><strong>Wheels<span>On</span>Road</strong><button type="button" aria-label="Close" disabled={busy} onClick={close}><X size={18}/></button></div>
    <h2>{title}</h2>{children}
  </dialog>,document.body);
}
function Secret({label,value,set,current=false}){
  const [visible,reveal]=useState(false);
  return <label>{label}<span className="rtSecret"><input aria-label={label} required minLength={current?1:10} autoComplete={current?'current-password':'new-password'} type={visible?'text':'password'} value={value} onChange={e=>set(e.target.value)}/><button type="button" onClick={()=>reveal(!visible)}>{visible?'Hide':'Show'}</button></span></label>;
}
export function Account({onClose,security=false}){
  const {user,login,register}=useContext(ApexContext);
  const [mode,set]=useState(security?'security':'login'),[email,mail]=useState(user?.email||''),[name,rename]=useState(''),[password,pass]=useState(''),[code,key]=useState(''),[notice,say]=useState('');
  const {busy,run,error,fail}=useTask();
  function open(m){set(m);fail('');pass('');key('');say('')}
  const title={security:'Protect your account',login:'Welcome back',register:'Create an account',reset:'Reset your password'}[mode];
  function submit(e){
    e.preventDefault();
    run(async()=>{
      if(mode==='security'){
        const result=await request('auth/recovery-code',{email,password});key(result.code);pass('');return;
      }
      if(mode==='reset'){
        await request('auth/reset',{email,password,code:code.trim()});open('login');say('Password updated. Sign in with your new password.');return;
      }
      if(mode==='register')await register(name,email.trim(),password,'customer');
      else await login(email.trim(),password);
      onClose();
    });
  }
  return <Sheet title={title} close={onClose} busy={busy}>
    {notice&&<p role="status">{notice}</p>}
    {security&&code?<><p>Store this one-use code in your password manager. You won’t see it again. Your previous code has expired.</p><code>{code}</code><button className="rtGo" onClick={onClose}>I’ve saved my code</button></>:
    <form onSubmit={submit}>
      {mode==='register'&&<label>Full name<input required autoComplete="name" value={name} onChange={e=>rename(e.target.value)}/></label>}
      {!security&&<label>Email<input type="email" required autoComplete="email" value={email} onChange={e=>mail(e.target.value)}/></label>}
      {security&&<p>Generate a one-time recovery code for {email}. This replaces any previous code. Save it before you sign out.</p>}
      {mode==='reset'&&<label>Recovery code<input required value={code} onChange={e=>key(e.target.value)} autoComplete="off"/><small>Use the code you saved in Account security. If you’re still signed in on another device, generate one there with your current password.</small></label>}
      <Secret current={security||mode==='login'} label={security?'Current password':mode==='reset'?'New password':'Password'} value={password} set={pass}/>
      {['register','reset'].includes(mode)&&<small>Use 10 or more characters, up to 72 bytes.</small>}
      {error&&<p role="alert">{error}</p>}
      <button className="rtGo" disabled={busy}>{busy?'Please wait…':{login:'Sign in',register:'Create account',reset:'Update password',security:'Generate recovery code'}[mode]}</button>
      {!security&&<div className="rtActions">{mode==='login'&&<button type="button" onClick={()=>open('reset')}>Forgot password?</button>}<button type="button" onClick={()=>open(mode==='login'?'register':'login')}>{mode==='login'?'Create account':'Back to sign in'}</button></div>}
    </form>}
  </Sheet>;
}
export function Security(){
  const [show,set]=useState(false);
  return <><button title="Account security" aria-label="Account security" onClick={()=>set(true)}><KeyRound size={17}/></button>{show&&<Account security onClose={()=>set(false)}/>}</>;
}
function Hub({name}){
  const [show,set]=useState(false);
  const point=hubs.find(h=>h[0]===name);
  if(!point)return <p>{name||'Bengaluru demo'}</p>;
  const [label,lat,lon]=point;
  const bbox=[lon-.011,lat-.007,lon+.011,lat+.007].join(',');
  return <div className="rtMap"><button type="button" aria-expanded={show} onClick={()=>set(!show)}><MapPin size={16}/>{label} · {show?'Hide map':'View map'}</button>
    {show&&<><iframe title={label+' demo pickup map'} src={'https://www.openstreetmap.org/export/embed.html?bbox='+bbox+'&layer=mapnik&marker='+lat+','+lon}/><a href={'https://www.google.com/maps/dir/?api=1&destination='+lat+','+lon} target="_blank" rel="noreferrer">Directions to demo point <ArrowUpRight size={14}/></a></>}
  </div>;
}
function Totals({total,deposit,discount}){
  return <dl>{[['Rental before discount',total-deposit+(discount||0)],...(discount?[['Weekly savings',-discount]]:[]),['Refundable deposit',deposit],['Booking total',total]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{money(v)}</dd></div>)}</dl>;
}
let checkoutLibrary;
function loadCheckout(){
  if(window.Razorpay)return Promise.resolve();
  if(!checkoutLibrary)checkoutLibrary=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    const failed=()=>{clearTimeout(timer);script.remove();checkoutLibrary=null;reject(Error('Checkout could not load. Check your connection and retry.'))};
    const timer=setTimeout(failed,15000);
    script.src='https://checkout.razorpay.com/v1/checkout.js';
    script.onload=()=>{clearTimeout(timer);if(window.Razorpay)resolve();else failed()};
    script.onerror=failed;
    document.head.appendChild(script);
  });
  return checkoutLibrary;
}
let settings;
function useGateway(){
  const [gateway,set]=useState('loading');
  useEffect(()=>{
    let mounted=true;
    if(!settings)settings=request('payments/config').catch(()=>{settings=null;return {mode:'offline'}});
    settings.then(data=>{if(mounted)set(data.mode)});
    return ()=>{mounted=false};
  },[]);
  return gateway;
}
function TestCheckout({b,refresh,eligible}){
  const {run,busy,error}=useTask();
  const [notice,say]=useState('');
  const [started,start]=useState(Boolean(b.gatewayMode));
  const sync=()=>run(async()=>{
    const state=await request('payments/sync',{bookingId:b._id});
    say(paymentLabel(state));refresh();
  });
  const pay=()=>run(async()=>{
    say('');
    await loadCheckout();
    const order=await request('payments/create-order',{bookingId:b._id});
    start(true);
    if(order.mode!=='test'||!order.key.startsWith('rzp_test_')||order.amount!==b.totalCost*100)
      throw Error('Review your updated booking before paying.');
    const response=await new Promise((resolve,reject)=>{
      const checkout=new window.Razorpay({
        key:order.key,order_id:order.order,amount:order.amount,currency:'INR',
        name:'WheelsOnRoad',description:'Test booking · '+b._id.slice(-6),
        theme:{color:'#df622a'},retry:{enabled:true},
        handler:resolve,modal:{ondismiss:()=>resolve(null)}
      });
      checkout.on('payment.failed',()=>say('Payment attempt failed. Retry in checkout or check status here.'));
      checkout.open();
    });
    if(!response){say('Checkout closed. Check status before retrying.');refresh();return;}
    try{
      const state=await request('payments/verify',{bookingId:b._id,...response});
      say(state.reference?paymentLabel(state):'Awaiting capture. Check status again shortly.');
    }catch{
      say('Verification pending. Check status before retrying.');
    }finally{refresh()}
  });
  return <>
    {eligible&&!b.gatewayReference&&<button disabled={busy} onClick={pay}>Razorpay test · {money(b.totalCost)}</button>}
    {started&&<button disabled={busy} onClick={sync}>Check payment status</button>}
    <small style={{flexBasis:'100%'}}>{b.gatewayReference?
      b.gatewayReference+' · '+b.gatewayMethod+' · Refunded '+money((b.refundedPaise||0)/100):
      'Test only · UPI apps, QR and cards depend on device and account. Starting checkout locks date changes.'}</small>
    {notice&&<small role="status">{notice}</small>}
    {error&&<small role="alert">{error}</small>}
  </>;
}
export function GatewayDesk(){
  const mode=useGateway();
  const [rows,setRows]=useState([]),[query,search]=useState(''),[notice,say]=useState('');
  const {run,busy,error}=useTask();
  const load=async()=>setRows((await request('bookings/all')).filter(b=>b.gatewayMode==='test'));
  useEffect(()=>{
    if(mode==='test')load().catch(()=>say('Could not load payments. Refresh the list.'));
  },[mode]);
  const matches=rows.filter(b=>[b._id,b.gatewayReference,b.vehicleTitle,b.user?.email].join(' ').toLowerCase().includes(query.toLowerCase()));
  return <section className="panel" style={{marginBottom:20}}>
    <h2>Razorpay · Test checkout</h2>
    <p>{mode==='test'?'Test payments only. No money moves.':mode==='demo'?'Not connected. Demo checkout is active.':mode==='loading'?'Checking connection…':'Connection unavailable.'}</p>
    <p>UPI apps · UPI QR · Debit and credit cards</p>
    {mode==='demo'&&<details><summary>Connect a test account</summary>
      <p>Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and a separate RAZORPAY_WEBHOOK_SECRET on the backend. Use test credentials only and enable automatic capture.</p>
      <p style={{overflowWrap:'anywhere'}}>Webhook · {root}payments/webhook</p>
      <p>Subscribe to payment.captured, payment.failed, refund.processed and refund.failed. The manual UPI preferences below do not configure Razorpay.</p>
    </details>}
    {mode==='test'&&<>
      <input aria-label="Search test transactions" placeholder="Booking, reference or email" value={query} onChange={e=>search(e.target.value)}/>
      <button disabled={busy} onClick={()=>run(load)}>Refresh transactions</button>
      {!matches.length&&<p>No matching test orders.</p>}
      {matches.map(b=><div key={b._id} style={{padding:'14px 0',borderTop:'1px solid #34363b'}}>
        <b>{b.vehicleTitle} · {money(b.totalCost)} · {paymentLabel(b)}</b>
        <p>#{b._id} · {b.status} · {b.gatewayReference||'No capture'} · Refunded {money((b.refundedPaise||0)/100)}</p>
        <button disabled={busy} onClick={()=>run(async()=>{const result=await request('payments/sync',{bookingId:b._id});say(paymentLabel(result));await load()})}>Sync status</button>
        {['TEST_CAPTURED','TEST_PARTIAL'].includes(b.paymentStatus)&&<form key={b.refundedPaise} onSubmit={e=>{
          e.preventDefault();
          const amount=Math.round(Number(e.currentTarget.elements.refundAmount.value)*100);
          if(!window.confirm('Request a test refund of '+money(amount/100)+' for '+b.gatewayReference+'?'))return;
          run(async()=>{
            await request('payments/refund',{bookingId:b._id,amount,expectedRefunded:b.refundedPaise});
            say('Refund requested. Sync status to confirm processing.');await load();
          });
        }}>
          <label>Test refund (₹)<input name="refundAmount" type="number" required min="1" max={(b.gatewayAmount-b.refundedPaise)/100} step="0.01" readOnly={!!b.refundRequest}
            defaultValue={(b.refundRequest?.amount??(b.gatewayAmount-b.refundedPaise))/100}/></label>
          <button disabled={busy} className="primary">{b.refundRequest?'Retry pending refund':'Request refund'}</button>
        </form>}
      </div>)}
    </>}
    {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
  </section>;
}

export function Checkout({vehicle,bookingData:d,onClose,onConfirmed}){
  const [station,set]=useState(hubs[0][0]),[booking,book]=useState(null),[paid,pay]=useState(false);
  const {error,busy,run}=useTask();
  const {fetchMyBookings}=useContext(ApexContext);
  const gateway=useGateway();
  const total=d.breakdown.totalRental+d.deposit;
  async function reserve(){
    const b=await request('bookings',{vehicleId:vehicle._id,startDate:d.pickup,endDate:d.ret,station,totalCost:total});
    book(b);fetchMyBookings?.();
  }
  async function demo(){
    await request('bookings/'+booking._id,{action:'demo-pay'},'PUT');pay(true);fetchMyBookings?.();
  }
  return <Sheet title={paid?'Demo payment recorded':booking?'Reservation submitted':'Review your trip'} busy={busy} close={booking?onConfirmed:onClose}>
    <h3>{vehicle.title}</h3><p>{date(d.pickup)} → {date(d.ret)} IST</p>
    {!booking&&<label>Demo pick-up & return<select value={station} onChange={e=>set(e.target.value)}>{hubs.map(h=><option key={h[0]}>{h[0]}</option>)}</select></label>}
    <Hub name={station}/>
    <Totals total={total} deposit={d.deposit} discount={d.breakdown.discount}/>
    {booking&&<p role="status">#{booking._id.slice(-6).toUpperCase()} · Awaiting admin approval. Manage this reservation in My bookings.</p>}
    <small>Demo only. No money is collected and no real vehicle is reserved.</small>
    {error&&<p role="alert">{error}</p>}
    <button disabled={busy} className="rtGo" onClick={()=>paid||(booking&&gateway!=='demo')?onConfirmed():run(booking?demo:reserve)}>{busy?'Please wait…':paid?'Done':booking&&gateway!=='demo'?'Continue to My bookings':booking?'Simulate payment · '+money(total):'Request booking'}</button>
    {booking&&!paid&&gateway==='demo'&&<button onClick={onConfirmed} disabled={busy}>Pay later in My bookings</button>}
  </Sheet>;
}
export function BookingActions({b,refresh}){
  const [mode,set]=useState(''),[start,from]=useState(local(b.startDate)),[end,to]=useState(local(b.endDate));
  const {error,busy,run,fail}=useTask();
  const v=b.vehicle||{};
  const gateway=useGateway();
  const editable=v._id&&['Confirmed','Pending Approval'].includes(b.status)&&Date.parse(b.startDate)>Date.now()&&b.paymentStatus!=='CONFIRMED';
  const a=Date.parse(start+':00+05:30'),z=Date.parse(end+':00+05:30');
  const days=Math.ceil((z-a)/86400000);
  const valid=a>Date.now()&&days>0&&days<=31&&a<Date.now()+365*86400000;
  let base=0;
  if(valid)for(let i=0;i<days;i++)base+=[0,6].includes(new Date(a+i*86400000+19800000).getUTCDay())?(v.weekendSurgeRate||v.dailyRate):v.dailyRate;
  const discount=days>=7?Math.round(base*.1):0,total=base-discount+v.securityDeposit;
  const title={invoice:'Demo invoice',cancel:'Cancel reservation?',reschedule:'Reschedule trip','demo-pay':'Demo payment',map:'Pick-up & return'};
  function open(m){fail('');set(m)}
  const reschedule=mode==='reschedule';
  const submit=()=>run(async()=>{
    await request('bookings/'+b._id,{action:mode,...(reschedule?{startDate:new Date(a).toISOString(),endDate:new Date(z).toISOString(),totalCost:total}:{})},'PUT');
    set('');refresh();
  });
  return <div className="rtActions">
    <style>{css}</style>
    <button onClick={()=>open('invoice')}><FileText size={15}/>Invoice</button>
    {b.station&&<button onClick={()=>open('map')}><MapPin size={15}/>Pick-up</button>}
    {gateway==='test'&&!b.demoPaidAt&&(editable||b.gatewayMode)&&<TestCheckout b={b} eligible={editable} refresh={refresh}/>}
    {editable&&<>
      {!b.gatewayMode&&!b.demoPaidAt&&gateway==='demo'&&<button onClick={()=>open('demo-pay')}>Demo payment</button>}
      {!b.gatewayMode&&<button onClick={()=>open('reschedule')}>Reschedule</button>}
      {(!b.gatewayReference||b.paymentStatus==='TEST_REFUNDED')?<button onClick={()=>open('cancel')}>Cancel trip</button>:<small>Contact the desk for refunds before cancellation.</small>}
      {gateway==='offline'&&<small>Payment service unavailable. Reload to retry.</small>}
    </>}
    {mode&&<Sheet title={title[mode]} busy={busy} close={()=>set('')}>
      <h3>{b.vehicleTitle||v.title||'Vehicle'} · #{b._id.slice(-6).toUpperCase()}</h3>
      <p>{date(b.startDate)} → {date(b.endDate)} IST</p>
      {mode==='map'?<Hub name={b.station}/>:mode==='invoice'?<>
        <small>Invoice reference · {b._id}</small><p>{b.user?.name} · {b.station||v.locationBranch} · {b.status}</p>
        <Totals total={b.totalCost} deposit={b.securityDeposit} discount={b.discount}/>
        {b.gatewayReference&&<p>Razorpay test · {b.gatewayReference} · {b.gatewayMethod} · Refunded {money(b.refundedPaise/100)}</p>}
        <p>{paymentLabel(b)} · Demo document. Not a tax invoice or proof of payment.</p>
        <button className="rtGo" onClick={()=>window.print()}>Print / Save as PDF</button>
      </>:<>
        {reschedule?<><label>New pick-up · IST<input value={start} type="datetime-local" onChange={e=>from(e.target.value)}/></label><label>New return · IST<input value={end} type="datetime-local" onChange={e=>to(e.target.value)}/></label>
          {valid?<Totals total={total} deposit={v.securityDeposit} discount={discount}/>:<small>Choose future dates up to 31 days apart.</small>}<p>New dates require approval again and reset any simulated payment.</p></>:<p>{mode==='cancel'?'This releases your dates. You cannot undo this cancellation.':'Simulate '+money(b.totalCost)+' without transferring money. Approval is separate.'}</p>}
        {error&&<p role="alert">{error}</p>}
        <button className="rtGo" disabled={busy||(reschedule&&(!valid||!Number.isFinite(total)))} onClick={submit}>{busy?'Saving…':reschedule?'Request date change':mode==='cancel'?'Yes, cancel trip':'Simulate payment'}</button>
        <button disabled={busy} onClick={()=>set('')}>Go back</button>
      </>}
    </Sheet>}
  </div>;
}
export const paymentLabel=b=>b.paymentStatus==='CANCELLED'?'Payment cancelled':b.demoPaidAt?'Demo payment recorded':({TEST_CAPTURED:'Test payment captured',TEST_PARTIAL:'Partially refunded · Test',TEST_REFUNDED:'Refunded · Test',TEST_FAILED:'Test payment failed',PAYMENT_PENDING:'Payment pending',CONFIRMED:'Payment confirmed',FAILED:'Payment failed'}[b.paymentStatus]||'Payment status unavailable');

// Content-based retrieval: compare TF-IDF vectors to a preference centroid.
export function recommend(fleet,ids){
  const docs=fleet.map(v=>[v.vehicleType,v.category,v.brand,v.transmission,v.fuelType,v.specifications?.Class,'rate'+Math.floor(Math.log2(Math.max(1,v.dailyRate)))].filter(Boolean));
  const df=new Map();
  docs.forEach(tokens=>new Set(tokens).forEach(t=>df.set(t,(df.get(t)||0)+1)));
  const vectors=docs.map(tokens=>{
    const values=new Map(tokens.map(t=>[t,1+Math.log((1+docs.length)/(1+df.get(t)))]));
    const norm=Math.hypot(...values.values())||1;
    values.forEach((x,k)=>values.set(k,x/norm));return values;
  });
  const profile=new Map();
  fleet.forEach((v,i)=>{if(ids.has(v._id))vectors[i].forEach((x,k)=>profile.set(k,(profile.get(k)||0)+x))});
  if(!profile.size)return [];
  return fleet.map((v,i)=>{
    let score=0;
    vectors[i].forEach((x,k)=>{score+=x*(profile.get(k)||0)});
    return {v,score};
  }).filter(x=>x.score>0&&!ids.has(x.v._id)).sort((a,b)=>b.score-a.score).map(x=>x.v);
}
export function Picks({fleet,saved,allowed,open,quotes}){
  const {myBookings=[]}=useContext(ApexContext);
  const history=(myBookings||[]).filter(b=>b.status!=='Cancelled').map(b=>b.vehicle?._id).filter(Boolean).join(',');
  const ranked=useMemo(()=>recommend(fleet,new Set([...saved,...history.split(',')])),[fleet,saved,history]);
  const matches=new Set(allowed.map(v=>v._id));
  const picks=ranked.filter(v=>v.isAvailable&&matches.has(v._id)&&quotes?.[v._id]?.[0]!=null).slice(0,3);
  return <><style>{css}</style>{picks.length>0&&<section className="rtPicks"><h3><Sparkles size={17}/>Picked for your trip</h3><small>Similar to saved rides and past bookings · Rental for selected dates</small>
    <div>{picks.map(v=><button key={v._id} onClick={()=>open(v)}><img src={v.images?.[0]} alt=""/><span>{v.title}<small>{money(quotes[v._id][0])} · {v.category}</small></span></button>)}</div>
  </section>}</>;
}
export function Calendar({id}){
  const [ranges,set]=useState(null);
  useEffect(()=>{let active=true;request('vehicles/'+id+'/calendar').then(r=>{if(active)set(r)}).catch(()=>{if(active)set(false)});return()=>{active=false}},[id]);
  return <details className="rtCal"><style>{css}</style><summary><CalendarDays size={16}/> Next four weeks · IST</summary>
    {ranges?<><div>{Array.from({length:28},(_,i)=>{
      const start=Date.parse(local(Date.now()+(i+1)*86400000).slice(0,10)+'T10:00:00+05:30');
      const taken=ranges.some(t=>Date.parse(t.startDate)<=start+86400000&&Date.parse(t.endDate)>=start);
      return <span key={i} className={taken?'taken':''} title={taken?'Unavailable':'Open'} aria-label={date(start)+(taken?' unavailable':' available')}>{new Date(start).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',month:'short',day:'numeric'})}</span>;
    })}</div><small>One-day trips starting at 10 am. Crossed-out dates are unavailable. Check your exact times below.</small></>:<p>{ranges===false?'Calendar unavailable. Check your dates below.':'Loading dates…'}</p>}
  </details>;
}
function Desk({rows,vehicles,refresh}){
  const [mode,set]=useState(''),[list,save]=useState([]),[query,search]=useState(''),[item,select]=useState(null),[value,note]=useState(''),[message,say]=useState('');
  const {error,busy,run,fail}=useTask();
  const people=mode==='customers';
  function open(m){
    set(m);save([]);search('');select(null);say('');
    run(async()=>save(await request('operations/'+m)));
  }
  const entries=(people?list:vehicles).filter(x=>[x.name,x.title,x.email,x.locationBranch].join(' ').toLowerCase().includes(query.toLowerCase()));
  const [limit,more]=useState(15);
  const history=item?(people?rows.filter(b=>b.user?._id===item._id):list.filter(b=>b.vehicle===item._id)):[];
  const submit=()=>run(async()=>{
    await request('operations/'+mode+'/'+item._id,people?{note:value}:{pause:item.isAvailable,reason:value},'PUT');
    if(people)save(old=>old.map(v=>v._id===item._id?{...v,deskNote:value}:v));
    else{await refresh();save(await request('operations/maintenance'))}
    select(null);say(people?'Note saved.':'Fleet availability updated.');
  });
  const done=rows.filter(b=>b.status==='Completed').length;
  const cancelled=rows.filter(b=>b.status==='Cancelled').length;
  const popular=new Map();
  for(const b of rows)if(b.vehicle?.title&&b.status!=='Cancelled')popular.set(b.vehicle.title,(popular.get(b.vehicle.title)||0)+1);
  const top=[...popular].sort((a,b)=>b[1]-a[1])[0];
  return <><div className="rtDesk">
    <style>{css}</style>
    <div><strong>Rental history</strong><small>{done} completed · {cancelled} cancelled{rows.length?' ('+Math.round(100*cancelled/rows.length)+'%)':''}{top?' · Most booked: '+top[0]+' ('+top[1]+')':''}</small></div>
    <button onClick={()=>open('customers')}><Users/> Customers</button><button onClick={()=>open('maintenance')}><Wrench/> Maintenance · {vehicles.filter(v=>!v.isAvailable).length}</button>
  </div>
  {mode&&<Sheet title={people?'Customers':'Fleet maintenance'} close={()=>set('')} busy={busy}>
    {message&&<p role="status">{message}</p>}
    {item?<><h3>{item.title||item.name}</h3>
      <small>{people?item.email:item.isAvailable?'Available for hire':'Out of service'}</small>
      {(people||item.isAvailable)&&<label>{people?'Private desk note':'Service reason'}<textarea maxLength={people?300:120} value={value} placeholder={people?'Rental preferences only. Avoid sensitive information.':'e.g. Brake inspection'} onChange={e=>note(e.target.value)}/></label>}
      <button className="rtGo" disabled={busy||(!people&&item.isAvailable&&!value.trim())} onClick={submit}>{people?'Save note':item.isAvailable?'Take out of service':'Return to service'}</button>
      <button disabled={busy} onClick={()=>{select(null);fail('')}}>Back to list</button>
      <h3>{people?'Booking history':'Recent service history'}</h3>
      {!history.length&&<p>No records available.</p>}
      {history.map(b=><p key={b._id}>{people?(b.vehicle?.title||'Vehicle')+' · '+date(b.startDate)+' · '+b.status:date(b.at)+' · '+b.reason}</p>)}
    </>:<>
      <input type="search" aria-label="Search directory" placeholder={people?'Search name or email':'Search fleet'} value={query} onChange={e=>{search(e.target.value);more(15)}}/>
      {busy?<p>Loading…</p>:!entries.length&&!error?<p>No matching records.</p>:entries.slice(0,limit).map(x=><button className="rtEntry" key={x._id} onClick={()=>{select(x);note(x.deskNote||'');say('');fail('')}}>{people?x.name:x.title}<small>{people?x.email:x.isAvailable?'In fleet':'Out of service'}</small></button>)}
      {limit<entries.length&&<button onClick={()=>more(limit+15)}>Show more</button>}
    </>}
    {error&&<p role="alert">{error}</p>}
  </Sheet>}</>;
}
export {Desk};
const css=`
.worSheet{margin:auto;width:min(92vw,490px);padding:24px;border:1px solid #42444a;border-radius:22px;box-sizing:border-box;background:#191a1e;color:#fff;color-scheme:dark;max-height:90dvh;overflow:auto;font:14px/1.48 Inter,Arial,sans-serif;overflow-wrap:anywhere}
.worSheet::backdrop{background:#050607cc;backdrop-filter:blur(6px)}
.worSheet *{box-sizing:border-box}
.worSheet .rtHead,.worSheet dl div,.worSheet .rtSecret,.rtActions,.worAdmin .rtDesk,.rtPicks h3,.rtCal summary{display:flex;align-items:center;gap:10px}
.worSheet .rtHead,.worSheet dl div{justify-content:space-between}
.worSheet .rtHead strong{font-size:19px;letter-spacing:-.7px}
.worSheet .rtHead span,.worSheet a,.rtPicks h3 svg,.rtCal summary svg{color:#ff884a}
.worSheet h2{font-size:26px;letter-spacing:-1px;margin:15px 0}
.worSheet h3{margin-top:16px}
.worSheet p,.worSheet code{margin:13px 0;display:block;color:#d4d7dc}
.worSheet [role=alert]{color:#ffaaa2}.worSheet [role=status]{color:#98e2b9}
.worSheet label{font-weight:600;display:grid;gap:6px;margin:15px 0}
.worSheet small,.rtCal small{display:block;color:#b9bac1;font-size:13px;font-weight:400}
.worSheet input,.worSheet select,.worSheet textarea{background:#101114;color:white;font:inherit;font-size:16px;min-width:0;width:100%;border:1px solid #45474d;border-radius:11px;padding:12px}
.worSheet button,.worTrips .rtActions button{border:1px solid #42444a;border-radius:22px;padding:8px 13px;min-height:40px;background:#222429;color:#fff;font:600 13px Inter,Arial,sans-serif;display:inline-flex;align-items:center;gap:7px;justify-content:center;cursor:pointer}
.worSheet button:disabled{opacity:.6;cursor:wait}
.worSheet button:hover,.worTrips .rtActions button:hover{border-color:#ff884a}
.worSheet button.rtGo{display:flex;background:#ff823f;color:#171311;font-size:15px;width:100%;margin:16px 0 10px;min-height:48px;border:0}
.worSheet button.rtEntry{width:100%;border-radius:13px;justify-content:space-between;text-align:left;margin:4px 0}
.worSheet .rtActions{justify-content:space-between;flex-wrap:wrap}
.worSheet dl,.worSheet code{border-radius:14px;padding:16px;background:#111215;margin:14px 0;user-select:all}
.worSheet dl div+div{margin-top:9px}.worSheet dl div:last-child{padding-top:11px;border-top:1px solid #45464a;font-size:16px;font-weight:700}
.worSheet iframe{width:100%;height:224px;border:0;border-radius:13px;margin:10px 0}
.worTrips .rtActions{padding:0 20px 16px;flex-wrap:wrap}
.worAdmin .rtDesk{padding:16px 20px;margin-bottom:15px;border:1px solid #35363a;background:#191a1e;border-radius:16px;flex-wrap:wrap}
.rtDesk>div{flex:1;min-width:min(100%,240px)}
.rtDesk button{white-space:nowrap}
.wor .rtPicks{margin:10px 0 24px;background:linear-gradient(120deg,#2c201a,#18191d 65%);border:1px solid #49362d;border-radius:18px;padding:19px}
.wor .rtPicks small{display:block;margin-top:5px;color:#c5c6cc;font-size:12px}
.wor .rtPicks>div{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr));gap:10px;margin-top:14px}
.wor .rtPicks button{display:flex;align-items:center;gap:12px;text-align:left;justify-content:flex-start;border-radius:12px;border:1px solid #3a3c40;background:#151619;color:#fafafa;padding:9px;font-weight:700;cursor:pointer}
.wor .rtPicks button:hover{border-color:#ff8646}
.wor .rtPicks img{width:80px;height:56px;border-radius:9px;object-fit:cover}
.ridePage .rtCal{background:#1a1b1f;padding:14px;border-radius:14px;margin-bottom:10px}
.ridePage .rtCal summary{cursor:pointer;color:white;font-weight:600}
.rtCal>div{display:grid;grid-template-columns:repeat(7,1fr);gap:3px;margin:10px 0}
.rtCal span{font-size:11px;padding:8px 1px;text-align:center;background:#203930;color:#a7e9c7;border-radius:6px}
.rtCal .taken{text-decoration:line-through;background:#412525;color:#ffb7b7}
@media(max-width:600px){.worSheet{padding:17px}.worAdmin .rtDesk button{flex:auto;font-size:12px;padding:6px 8px}.rtCal span{font-size:10px}}
@media(prefers-reduced-motion:no-preference){
.worSheet[open],.wor .rides article,.worTrips article,.worAdmin .panel,.wor .rtPicks{animation:worIn .28s ease-out both}
@keyframes worIn{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:translateY(0)}}
.wor .rides article .picture img{transition:transform .35s ease}
.wor .rides article:hover .picture img{transform:scale(1.04)}
}
@media print{body:has(.worSheet[open])>*:not(.worSheet){display:none!important}.worSheet[open]{position:static;color:black;background:white;border:0;width:100%;margin:0;max-height:none;overflow:visible}.worSheet::backdrop{background:white}.worSheet button{display:none!important}.worSheet p,.worSheet small,.worSheet dl,.worSheet .rtHead span{color:black;background:white}}
`;
