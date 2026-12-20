'use strict';
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const Vehicle = require('./src/models/Vehicle');
const rows = require('./fleet.json');
const groups = ['100–200 cc','Over 200–500 cc','Over 500–1300 cc','Everyday','Luxury','Sports'];
const idFor = key => new mongoose.Types.ObjectId(crypto.createHash('sha256').update('wheelsonroad/catalog/'+key).digest('hex').slice(0,24));
const oldSample = / (Superbike|Supercar) ([1-9][0-9]?|100)$/;
const demo = {title:oldSample,model:/^(Model|Series)-([1-9][0-9]?|100)$/};
function validate(){
  for(const k of ['title','sourceId','photo']) {
    if(rows.length!==300 || new Set(rows.map(v=>v[k])).size!==300) throw Error('Invalid fleet '+k);
  }
  groups.forEach((g,i)=>{
    const list=rows.filter(v=>v.category===g);
    if(list.length!==50) throw Error('Invalid group '+g);
    for(const v of list){
      const cc=v.engineCC;
      if(!(cc>0) || (i<3 && !(cc>=100 && cc<=1300 && (cc<=200?0:cc<=500?1:2)===i))) throw Error(v.title);
      if(!/^https:\/\/(thumb|upload)\.wikimedia\.org\/wikipedia\/commons\//.test(v.photo)) throw Error('Photo source');
    }
  });
}
function documentFor(row){
  const {sourceId,photo,credit,license,licenseUrl,file,revision,...data}=row;
  const doc=new Vehicle({transmission:null,...data,_id:idFor(sourceId),name:data.title,images:[photo],
    locationBranch:'Bengaluru demo',isAvailable:true,
    weekendSurgeRate:Math.round(data.dailyRate*1.2),securityDeposit:data.dailyRate*3,
    specifications:{...data.specifications,'Photo credit':credit,'Image license':license},
    externalLinks:{specifications:'https://en.wikipedia.org/w/index.php?oldid='+revision,
      officialWebsite:'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(file),
      brochure:licenseUrl || undefined,video:data.vehicleType==='Car'?'https://github.com/gor3a/vehicle-makes-models':undefined}
  });
  const error=doc.validateSync(); if(error) throw error;
  return doc.toObject({flattenMaps:true});
}
async function syncFleet(){
  validate();
  const db=mongoose.connection;
  if(db.name!=='wheelsonroad' && process.env.WHEELS_IMPORT!=='true'){
    console.log('Skipping fleet import outside wheelsonroad');
    return;
  }
  const docs=rows.map(documentFor);
  const key=crypto.createHash('sha256').update(JSON.stringify(rows)).digest('hex');
  const migrations=db.collection('fleet_imports');
  if(!await migrations.findOne({_id:key})){
    // Stable IDs keep existing reservations intact. Preserve reviews and availability.
    await Vehicle.collection.bulkWrite(docs.map(({_id,averageRating,reviewCount,reviews,isAvailable,...data})=>({
      updateOne:{filter:{_id},update:{$set:data,$setOnInsert:{createdAt:new Date(),averageRating,reviewCount,reviews,isAvailable}},upsert:true}
    })),{ordered:true});
    if(await Vehicle.countDocuments({_id:{$in:docs.map(x=>x._id)}})!==300) throw Error('Incomplete fleet import');
    // Mark only the old generated demo models. No deletion or change to booking references.
    await Vehicle.collection.updateMany(demo,{$set:{isAvailable:false,archivedSample:true}});
    await migrations.updateOne({_id:key},{$set:{count:docs.length,completed:new Date()}},{upsert:true});
    console.log('WheelsOnRoad catalog installed: 300 distinct models');
  }
}
const Booking = require('./src/models/Booking');
const DAY = 86400000;
function tripDays(start, end, now = Date.now()) {
  const parse = s => {
    if(typeof s !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(s)) return NaN;
    const t = Date.parse(s+'T10:00:00+05:30');
    return Number.isFinite(t) && new Date(t).toISOString().slice(0,10) === s ? t : NaN;
  };
  const a=parse(start), b=parse(end);
  if(!(a>now && b>a && b-a<=31*DAY && a-now<=365*DAY)) return null;
  return Array.from({length:7},(_,offset)=>{
    const from=a+offset*DAY, to=b+offset*DAY;
    let weekends=0;
    for(let t=from;t<to;t+=DAY) if([0,6].includes(new Date(t).getUTCDay())) weekends++;
    return {from,to,weekends,days:(to-from)/DAY};
  });
}
function tripQuotes(days, vehicles, reservations) {
  const busy=new Map();
  for(const r of reservations){
    const id=String(r.vehicle);
    let mask=busy.get(id)||0;
    days.forEach(({from,to},i)=>{
      if(+r.startDate<=to && +r.endDate>=from) mask|=1<<i;
    });
    busy.set(id,mask);
  }
  return Object.fromEntries(vehicles.map(v=>[String(v._id),days.map(({days,weekends},i)=>{
    if(!v.isAvailable || (busy.get(String(v._id)) & (1<<i))) return null;
    return (days-weekends)*v.dailyRate+weekends*(v.weekendSurgeRate||v.dailyRate);
  })]));
}
async function planTrip(req,res) {
  const days=tripDays(req.query.start,req.query.end);
  if(!days) return res.status(400).json({message:'Choose a future trip of 1–31 days within a year.'});
  try{
    // One fleet query and one overlap query for all seven possible departures.
    // Only price arrays leave the server. A null entry is unavailable.
    const [vehicles,reservations]=await Promise.all([
      Vehicle.collection.find({archivedSample:{$ne:true}},{projection:{dailyRate:1,weekendSurgeRate:1,isAvailable:1}}).toArray(),
      Booking.find({status:{$ne:'Cancelled'},startDate:{$lte:new Date(days[6].to)},endDate:{$gte:new Date(days[0].from)}})
        .select('vehicle startDate endDate -_id').lean()
    ]);
    res.set('Cache-Control','no-store').json({quotes:tripQuotes(days,vehicles,reservations)});
  }catch{
    res.status(503).json({message:'Trip search unavailable. Please retry.'});
  }
}

function registerCatalog(app){
  app.get('/api/trip-options',planTrip);
  // Old samples remain accessible for historic booking lookups, never in browse or similar results.
  app.get('/api/vehicles', async (req,res,next)=>{
    try{
      const query={archivedSample:{$ne:true}};
      for(const key of ['vehicleType','category']){
        const v=req.query[key]; if(typeof v==='string' && v && v!=='All') query[key]=v;
      }
      const term=req.query.search;
      if(typeof term==='string' && term.length)query.title=new RegExp(term.slice(0,80).replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i');
      const result=await Vehicle.collection.find(query).sort({createdAt:-1,_id:1}).toArray();
      res.json(result);
    }catch(e){next(e)}
  });
  app.get('/api/vehicles/:id/similar',async(req,res,next)=>{
    try{
      if(!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json([]);
      const vehicle=await Vehicle.findById(req.params.id);
      if(!vehicle)return res.status(404).json([]);
      res.json(await Vehicle.find({category:vehicle.category,vehicleType:vehicle.vehicleType,isAvailable:true,_id:{$ne:vehicle._id}}).limit(4).lean());
    }catch(e){next(e)}
  });
  app.post('/api/bookings',async(req,res,next)=>{
    try{
      if(!mongoose.isObjectIdOrHexString(req.body?.vehicleId))return res.status(400).json({message:'Select a vehicle'});
      if(!await Vehicle.exists({_id:req.body.vehicleId,isAvailable:true}))return res.status(409).json({message:'Vehicle unavailable'});
      next();
    }catch(e){next(e)}
  });
}
module.exports={tripDays,tripQuotes,registerCatalog,syncFleet,validate,documentFor};
