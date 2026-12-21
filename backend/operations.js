'use strict';
// Mounted before the legacy catalog. All schedule writes share a per-vehicle
// transaction fence, including maintenance and customer date changes.
const mongoose = require('mongoose');
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('./src/models/User');
const Booking = require('./src/models/Booking');
const Vehicle = require('./src/models/Vehicle');
const {tripDays,tripQuotes} = require('./catalog');
const {protect,authorize} = require('./src/middlewares/authMiddleware');
const day=86400000;
const stations=['MG Road','Indiranagar','Majestic'];
const oid=s=>new mongoose.Types.ObjectId(s);
const deny=(status,message)=>{throw Object.assign(Error(message),{http:status})};
const identifier=s=>typeof s==='string'&&/^[a-f0-9]{24}$/i.test(s)?oid(s):deny(400,'Invalid record.');
const handle=fn=>async(req,res,next)=>{
  try{await fn(req,res,next)}catch(err){
    if(err.http)return res.status(err.http).json({message:err.message});
    if(err.code===11000)return res.status(409).json({message:'Account already registered.'});
    console.error('Rental request failed',err.name,err.code);
    res.status(503).json({message:'Service unavailable. Refresh and try again.'});
  }
};
const digest=code=>crypto.createHash('sha256').update(code).digest('hex');
const time=value=>{
  const n=typeof value==='string'?Date.parse(value):NaN;
  if(!Number.isFinite(n))deny(400,'Choose valid dates.');
  return new Date(n);
};
function period({startDate,endDate}){
  const start=time(startDate),end=time(endDate);
  if(+start<=Date.now()||+start>Date.now()+365*day||end<=start||end-start>31*day)
    deny(400,'Choose a future rental of up to 31 days, starting within a year.');
  return {startDate:start,endDate:end};
}
function fare(v,start,end){
  const days=Math.ceil((end-start)/day);
  let weekends=0;
  for(let i=0;i<days;i++)if([0,6].includes(new Date(+start+i*day+19800000).getUTCDay()))weekends++;
  const base=(days-weekends)*v.dailyRate+weekends*(v.weekendSurgeRate||v.dailyRate);
  const discount=days>=7?Math.round(base*.1):0;
  return {totalDays:days,discount,securityDeposit:v.securityDeposit,totalCost:base-discount+v.securityDeposit};
}
async function exclusive(id,task){
  return mongoose.connection.transaction(async session=>{
    const v=await Vehicle.collection.findOneAndUpdate({_id:id,archivedSample:{$ne:true}},{$inc:{calendarVersion:1}},{session,returnDocument:'after',includeResultMetadata:false});
    if(!v)deny(404,'Vehicle no longer listed.');
    return task(v,session);
  });
}
const clashes=(vehicle,dates,except)=>({vehicle,status:{$ne:'Cancelled'},startDate:{$lte:dates.endDate},endDate:{$gte:dates.startDate},...(except?{_id:{$ne:except}}:{})});
async function check(v,dates,except,session){
  if(!v.isAvailable||await Booking.collection.findOne(clashes(v._id,dates,except),{session}))deny(409,'This vehicle is unavailable for those dates.');
}
// Mock amounts are in paise. No user-supplied account, card or PIN is accepted.
function recordMock(b,patch,method,outcome,amount,key){
  const entry={id:'WOR-'+crypto.randomBytes(8).toString('hex').toUpperCase(),method,outcome,amount,key,at:new Date()};
  patch.mockHistory=[...(patch.mockHistory||b.mockHistory||[]),entry].slice(-60);
  return entry;
}
function refundMock(b,patch,amount,key){
  const charge=b.mockCharge;
  if(!charge||!Number.isSafeInteger(amount)||amount<=0||amount>charge.amount-charge.refunded)
    deny(409,'Review the remaining refundable balance.');
  recordMock(b,patch,charge.method,'refunded',amount,key);
  const refunded=charge.refunded+amount;
  patch.mockCharge={...charge,refunded};
  patch.paymentStatus=refunded===charge.amount?'MOCK_REFUNDED':'MOCK_PARTIAL';
}
function registerOperations(app){
  const admin=[protect,authorize('admin')];
  const users=User.collection, bookings=Booking.collection;
  const attempts=new Map();
  app.use('/api/auth',handle(async(req,res,next)=>{
    res.set('Cache-Control','no-store');
    if(req.method!=='POST')return next();
    const {email,password}=req.body;
    if(typeof email!=='string'||!/^\S+@\S+\.\S+$/.test(email.trim())||email.length>254||typeof password!=='string'||!password)deny(400,'Enter your email and password.');
    req.body.email=email.trim().toLowerCase();
    const key=req.body.email;
    const now=Date.now();
    const entry=attempts.get(key)||{until:0};
    const bucket=entry.until>now?entry:{until:now+600000,n:0};
    if(++bucket.n>20)deny(429,'Too many attempts. Try again in ten minutes.');
    attempts.set(key,bucket);
    if(attempts.size>5000)attempts.delete(attempts.keys().next().value);
    if(['/reset','/register','/signup'].includes(req.path)&&(password.length<10||Buffer.byteLength(password)>72))
      deny(400,'Use at least 10 characters and at most 72 bytes.');
    next();
  }));
  const present=user=>({_id:user._id,email:user.email,name:user.name,role:user.role});
  const login=user=>({...present(user),token:jwt.sign({id:user._id,version:user.sessionVersion||0},process.env.JWT_SECRET,{expiresIn:'7d'})});
  app.post(['/api/auth/register','/api/auth/signup'],handle(async(req,res)=>{
    const {name,email,password}=req.body;
    if(typeof name!=='string'||!name.trim()||name.length>90)deny(400,'Enter a name.');
    res.status(201).json(login(await User.create({name:name.trim(),email,password,role:'customer'})));
  }));
  app.post('/api/auth/login',handle(async(req,res)=>{
    const user=await users.findOne({email:req.body.email});
    if(!user||!await bcrypt.compare(req.body.password,user.password))deny(401,'Incorrect email or password.');
    res.json(login(user));
  }));

  app.post('/api/auth/recovery-code',protect,handle(async(req,res)=>{
    const user=await users.findOne({_id:req.user._id,email:req.body.email});
    if(!user||!await bcrypt.compare(req.body.password,user.password))deny(403,'Check your current password.');
    const code=crypto.randomBytes(20).toString('hex');
    const result=await users.updateOne({_id:user._id,password:user.password},{$set:{recoveryDigest:digest(code)}});
    if(!result.matchedCount)deny(409,'Sign in again.');
    res.json({code});
  }));
  app.post('/api/auth/reset',handle(async(req,res)=>{
    const {email,code,password}=req.body;
    if(typeof code!=='string'||!/^[a-f0-9]{40}$/.test(code))deny(400,'Invalid or used recovery code.');
    const result=await users.updateOne({email,recoveryDigest:digest(code)},{$set:{password:await bcrypt.hash(password,12)},$unset:{recoveryDigest:''},$inc:{sessionVersion:1}});
    if(!result.matchedCount)deny(400,'Invalid or used recovery code.');
    res.json({success:true});
  }));
  app.get('/api/auth/profile',protect,(req,res)=>res.json(present(req.user)));
  app.get('/api/trip-options',handle(async(req,res)=>{
    const options=tripDays(req.query.start,req.query.end);
    if(!options)deny(400,'Choose dates within the next year.');
    const [vehicles,reservations]=await Promise.all([
      Vehicle.collection.find({archivedSample:{$ne:true}},{projection:{dailyRate:1,weekendSurgeRate:1,isAvailable:1}}).toArray(),
      bookings.find({status:{$ne:'Cancelled'},startDate:{$lte:new Date(options[6].to)},endDate:{$gte:new Date(options[0].from)}},{projection:{vehicle:1,startDate:1,endDate:1}}).toArray()
    ]);
    const quotes=tripQuotes(options,vehicles,reservations);
    if(options[0].days>=7)for(const series of Object.values(quotes))series.forEach((n,i)=>{if(n!==null)series[i]=n-Math.round(n*.1)});
    res.set('Cache-Control','no-store').json({quotes});
  }));
  app.post('/api/vehicles/:id/check-availability',handle(async(req,res)=>{
    const v=await Vehicle.collection.findOne({_id:identifier(req.params.id),archivedSample:{$ne:true}});
    if(!v)deny(404,'Vehicle not found.');
    const dates=period(req.body);
    const available=v.isAvailable&&!await bookings.findOne(clashes(v._id,dates));
    res.json({available,message:available?'Available for your trip':'Already reserved or under maintenance',...fare(v,dates.startDate,dates.endDate)});
  }));
  app.get('/api/vehicles/:id/calendar',handle(async(req,res)=>{
    const periods=await bookings.find({vehicle:identifier(req.params.id),status:{$ne:'Cancelled'},endDate:{$gte:new Date()}},{projection:{_id:0,startDate:1,endDate:1}}).sort({startDate:1}).limit(62).toArray();
    res.json(periods);
  }));
  app.use(['/api/bookings','/api/operations','/api/payments'],(req,res,next)=>{res.set('Cache-Control','no-store');next()});
  const report=all=>handle(async(req,res)=>{
    const data=await Booking.find(all?{}:{user:req.user._id}).select('-razorpaySignature -razorpayOrderId -razorpayPaymentId -checkoutLock -checkoutUntil -refundHistory -refundRequest.by -refundRequest.id').populate('vehicle','title brand images category vehicleType locationBranch dailyRate weekendSurgeRate securityDeposit').populate('user','email name').sort({createdAt:-1}).lean();
    res.json(data);
  });
  app.get('/api/bookings/mybookings',protect,report(false));
  app.get('/api/bookings/all',...admin,report(true));
  app.post('/api/bookings',protect,handle(async(req,res)=>{
    const dates=period(req.body),id=identifier(req.body.vehicleId);
    const reservation=await exclusive(id,async(v,session)=>{
      await check(v,dates,null,session);
      const cost=fare(v,dates.startDate,dates.endDate);
      if(req.body.totalCost!=null&&req.body.totalCost!==cost.totalCost)deny(409,'Price changed. Check availability again.');
      const station=stations.includes(req.body.station)?req.body.station:v.locationBranch;
      const record={user:req.user._id,vehicle:id,...dates,...cost,status:'Pending Approval',paymentStatus:'PAYMENT_PENDING',station,vehicleTitle:v.title,createdAt:new Date(),updatedAt:new Date(),__v:0};
      await bookings.insertOne(record,{session});return record;
    });
    req.io?.emit('vehicleAvailabilityUpdated',{vehicleId:id});
    res.status(201).json(reservation);
  }));
  const change=asAdmin=>handle(async(req,res)=>{
    const query={_id:identifier(req.params.id),...(!asAdmin?{user:req.user._id}:{})};
    const initial=await bookings.findOne(query);
    if(!initial)deny(404,'Booking not found.');
    const updated=await exclusive(initial.vehicle,async(v,session)=>{
      const b=await bookings.findOne(query,{session});
      const {action,status}=req.body;
      let patch={updatedAt:new Date()};
      if (b.checkoutUntil>new Date()) deny(409,'Checkout is starting. Try again shortly.');
      if (b.gatewayMode && !asAdmin && action!=='cancel') deny(409,'An order already exists. Cancel and rebook to change dates.');
      if (b.gatewayReference && !asAdmin && b.paymentStatus!=='TEST_REFUNDED') deny(409,'Contact the rental desk for a refund first.');
      if(action==='mock-pay'||action==='mock-refund'){
        if(b.gatewayMode||b.razorpayOrderId||b.paymentStatus==='CONFIRMED')deny(409,'This booking uses another payment method.');
        const {key,method,outcome,amount,expectedRefunded,chargeId}=req.body;
        if(typeof key!=='string'||!/^[-a-zA-Z0-9]{12,64}$/.test(key))deny(400,'Missing attempt reference.');
        if(b.mockHistory?.some(e=>e.key===key))return b;
        if(action==='mock-refund'){
          if(!asAdmin)deny(403,'Only admins can issue refunds.');
          if(!b.mockCharge||chargeId!==b.mockCharge.id||expectedRefunded!==b.mockCharge.refunded)
            deny(409,'Payment changed. Refresh before retrying.');
          refundMock(b,patch,amount,key);
        }else{
          if(asAdmin||b.demoPaidAt||b.mockCharge||!['Pending Approval','Confirmed'].includes(b.status)||b.startDate<=new Date())
            deny(409,'Payment unavailable. Refresh your booking.');
          if(!['UPI','QR','Card'].includes(method)||!['approved','declined','expired'].includes(outcome))
            deny(400,'Choose a demo method and outcome.');
          const due=b.totalCost*100;
          if(!Number.isSafeInteger(due)||due<1||amount!==due||req.body.startDate!==b.startDate.toISOString())
            deny(409,'Trip changed. Refresh and check the total.');
          const entry=recordMock(b,patch,method,outcome,due,key);
          if(outcome==='approved'){
            patch.demoPaidAt=entry.at;
            patch.mockCharge={id:entry.id,amount:due,method,refunded:0};
            patch.paymentStatus='MOCK_PAID';
          }else patch.paymentStatus=outcome==='expired'?'MOCK_EXPIRED':'MOCK_DECLINED';
        }
      }else if(asAdmin){
        if(!['Pending Approval','Confirmed','Active (Rented)','Completed','Cancelled'].includes(status))deny(400,'Choose a booking status.');
        if(status!=='Cancelled'&&['Cancelled','Completed'].includes(b.status))await check(v,b,b._id,session);
        if(status==='Active (Rented)'&&!v.isAvailable)deny(409,'Vehicle is in maintenance.');
        patch.status=status;
      }else{
        if(!['Pending Approval','Confirmed'].includes(b.status)||b.startDate<=new Date()||b.paymentStatus==='CONFIRMED')deny(409,'Contact the rental desk for this booking.');
        if(action==='cancel')patch.status='Cancelled';
        else if(action==='reschedule'){
          const dates=period(req.body);
          await check(v,dates,b._id,session);
          const cost=fare(v,dates.startDate,dates.endDate);
          if(cost.totalCost!==req.body.totalCost)deny(409,'Rates changed. Refresh and review your total.');
          Object.assign(patch,dates,cost,{status:'Pending Approval',demoPaidAt:null,paymentStatus:'PAYMENT_PENDING'});
        }else if(action==='demo-pay'){
          if(b.demoPaidAt)return b;
          patch.demoPaidAt=new Date();
        }else deny(400,'Choose an action.');
      }
      if((patch.status==='Cancelled'||action==='reschedule')&&b.mockCharge){
        const remaining=b.mockCharge.amount-b.mockCharge.refunded;
        if(remaining>0)refundMock(b,patch,remaining,crypto.randomUUID());
        if(action==='reschedule')Object.assign(patch,{mockCharge:null,paymentStatus:'PAYMENT_PENDING'});
      }
      if(patch.status==='Cancelled'&&!b.mockCharge&&!b.gatewayReference&&b.paymentStatus!=='CONFIRMED')patch.paymentStatus='CANCELLED';
      if(b.status==='Cancelled'&&patch.status!=='Cancelled'&&b.paymentStatus==='CANCELLED')patch.paymentStatus='PAYMENT_PENDING';
      return bookings.findOneAndUpdate(query,{$set:patch},{session,returnDocument:'after',includeResultMetadata:false,projection:{_id:1,status:1,totalCost:1,demoPaidAt:1,paymentStatus:1,mockCharge:1,mockHistory:1}});
    });
    req.io?.emit('vehicleAvailabilityUpdated',{vehicleId:initial.vehicle});
    res.json({_id:updated._id,status:updated.status,totalCost:updated.totalCost,demoPaidAt:updated.demoPaidAt,paymentStatus:updated.paymentStatus,mockCharge:updated.mockCharge,mockHistory:updated.mockHistory});
  });
  app.put('/api/bookings/:id',protect,change(false));
  app.put('/api/bookings/:id/status',...admin,change(true));
  app.get('/api/operations/customers',...admin,handle(async(req,res)=>{
    res.json(await users.find({role:'customer'},{projection:{name:1,email:1,createdAt:1,deskNote:1}}).sort({createdAt:-1}).toArray());
  }));
  app.put('/api/operations/customers/:id',...admin,handle(async(req,res)=>{
    const note=req.body.note;
    if(typeof note!=='string'||note.length>300)deny(400,'Notes must be 300 characters or fewer.');
    const result=await users.updateOne({_id:identifier(req.params.id),role:'customer'},{$set:{deskNote:note.trim()}});
    if(!result.matchedCount)deny(404,'Customer not found.');
    res.json({success:true});
  }));
  app.put('/api/operations/maintenance/:id',...admin,handle(async(req,res)=>{
    const id=identifier(req.params.id),{pause,reason}=req.body;
    if(typeof pause!=='boolean'||(pause&&(typeof reason!=='string'||!reason.trim()||reason.length>120)))deny(400,'Enter a maintenance reason.');
    await exclusive(id,async(v,session)=>{
      if(pause&&await bookings.findOne({vehicle:id,status:{$nin:['Cancelled','Completed']},$or:[{endDate:{$gte:new Date()}},{status:'Active (Rented)'}]},{session}))deny(409,'Resolve existing reservations first.');
      await Vehicle.collection.updateOne({_id:id},{$set:{isAvailable:!pause}},{session});
      await mongoose.connection.collection('service_log').insertOne({vehicle:id,admin:req.user._id,at:new Date(),pause,reason:pause?reason.trim():'Returned to service'},{session});
    });
    req.io?.emit('vehicleAvailabilityUpdated',{vehicleId:id});res.json({success:true});
  }));
  app.get('/api/operations/maintenance',...admin,handle(async(req,res)=>{
    res.json(await mongoose.connection.collection('service_log').find({},{projection:{admin:0}}).sort({at:-1}).limit(100).toArray());
  }));
}
module.exports={registerOperations,fare};
