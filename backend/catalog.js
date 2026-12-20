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
// Scooters use the existing two-wheeler enum, with their actual style in specifications.
const scooters = [
  {"sourceId": 9666546, "title": "Honda Activa", "brand": "Honda", "model": "Activa", "vehicleType": "Superbike", "category": "100–200 cc", "engineCC": 110, "dailyRate": 450, "transmission": "Automatic", "fuelType": "Petrol", "description": "110 cc · Automatic scooter · Single cylinder", "specifications": {"Class": "Scooter", "Transmission type": "CVT"}, "file": "Gold_Metallic_Honda_Activa.jpg", "revision": 1364743936, "photo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ec/Gold_Metallic_Honda_Activa.jpg/960px-Gold_Metallic_Honda_Activa.jpg", "credit": "Aash Gates", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"},
  {"sourceId": 56800367, "title": "TVS NTORQ 125", "brand": "TVS", "model": "NTORQ 125", "vehicleType": "Superbike", "category": "100–200 cc", "engineCC": 124.79, "dailyRate": 575, "transmission": "Automatic", "fuelType": "Petrol", "description": "124.79 cc · Automatic scooter · Single cylinder", "specifications": {"Class": "Scooter", "Transmission type": "CVT"}, "file": "TVS_Ntorq_125_Race_XP.jpg", "revision": 1390064734, "photo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4f/TVS_Ntorq_125_Race_XP.jpg/960px-TVS_Ntorq_125_Race_XP.jpg", "credit": "MotorideSA", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"},
  {"sourceId": 33397341, "title": "Suzuki Access 125", "brand": "Suzuki", "model": "Access 125", "vehicleType": "Superbike", "category": "100–200 cc", "engineCC": 124, "dailyRate": 500, "transmission": "Automatic", "fuelType": "Petrol", "description": "124 cc · Automatic scooter · Single cylinder", "specifications": {"Class": "Scooter", "Transmission type": "CVT"}, "file": "Japan-Mobility-Show-2025-RuinDig_2481.jpg", "revision": 1375529166, "photo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/05/Japan-Mobility-Show-2025-RuinDig_2481.jpg/960px-Japan-Mobility-Show-2025-RuinDig_2481.jpg", "credit": "RuinDig/Yuki Uchida", "license": "CC BY 4.0", "licenseUrl": "https://creativecommons.org/licenses/by/4.0"},
  {"sourceId": 46471373, "title": "TVS Jupiter", "brand": "TVS", "model": "Jupiter", "vehicleType": "Superbike", "category": "100–200 cc", "engineCC": 110, "dailyRate": 450, "transmission": "Automatic", "fuelType": "Petrol", "description": "110 cc · Automatic scooter · Single cylinder", "specifications": {"Class": "Scooter", "Transmission type": "CVT"}, "file": "TVS_Jupiter.jpg", "revision": 1375360882, "photo": "https://upload.wikimedia.org/wikipedia/commons/9/9c/TVS_Jupiter.jpg", "credit": "ADITYA MOTORIDE", "license": "CC BY 3.0", "licenseUrl": "https://creativecommons.org/licenses/by/3.0"},
  {"sourceId": 24798291, "title": "Honda Aviator", "brand": "Honda", "model": "Aviator", "vehicleType": "Superbike", "category": "100–200 cc", "engineCC": 109, "dailyRate": 400, "transmission": "Automatic", "fuelType": "Petrol", "description": "109 cc · Automatic scooter · Single cylinder", "specifications": {"Class": "Scooter", "Transmission type": "CVT"}, "file": "Honda_Aviator.jpg", "revision": 1335853176, "photo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e1/Honda_Aviator.jpg/960px-Honda_Aviator.jpg", "credit": "Punith331994", "license": "CC BY-SA 3.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0"},
  {"sourceId": 34782743, "title": "TVS Wego", "brand": "TVS", "model": "Wego", "vehicleType": "Superbike", "category": "100–200 cc", "engineCC": 110, "dailyRate": 400, "transmission": "Automatic", "fuelType": "Petrol", "description": "110 cc · Automatic scooter · Single cylinder", "specifications": {"Class": "Scooter", "Transmission type": "CVT"}, "file": "TVS_Wego.jpg", "revision": 1376317772, "photo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ed/TVS_Wego.jpg/960px-TVS_Wego.jpg", "credit": "Jairodz", "license": "CC BY 3.0", "licenseUrl": "https://creativecommons.org/licenses/by/3.0"},
  {"sourceId": 41269093, "title": "Hero Honda Pleasure", "brand": "Hero Honda", "model": "Pleasure", "vehicleType": "Superbike", "category": "100–200 cc", "engineCC": 102, "dailyRate": 375, "transmission": "Automatic", "fuelType": "Petrol", "description": "102 cc · Automatic scooter · Single cylinder", "specifications": {"Class": "Scooter", "Transmission type": "CVT"}, "file": "Hero_Honda_Pleasure_(side_view).jpg", "revision": 1365283808, "photo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/03/Hero_Honda_Pleasure_%28side_view%29.jpg/960px-Hero_Honda_Pleasure_%28side_view%29.jpg", "credit": "David Brossard; cropped by Physikusin", "license": "CC BY-SA 2.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0"},
  {"sourceId": 36014625, "title": "Honda PCX 125", "brand": "Honda", "model": "PCX 125", "vehicleType": "Superbike", "category": "100–200 cc", "engineCC": 125, "dailyRate": 600, "transmission": "Automatic", "fuelType": "Petrol", "description": "125 cc · Automatic scooter · Single cylinder", "specifications": {"Class": "Scooter", "Transmission type": "CVT"}, "file": "Honda_PCX125_2011_Front.JPG", "revision": 1378450335, "photo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f0/Honda_PCX125_2011_Front.JPG/960px-Honda_PCX125_2011_Front.JPG", "credit": "Khaosaming", "license": "CC BY-SA 3.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/3.0"},
  {"sourceId": 64387220, "title": "Yamaha NMAX 155", "brand": "Yamaha", "model": "NMAX 155", "vehicleType": "Superbike", "category": "100–200 cc", "engineCC": 155.1, "dailyRate": 750, "transmission": "Automatic", "fuelType": "Petrol", "description": "155.1 cc · Automatic scooter · Single cylinder", "specifications": {"Class": "Scooter", "Transmission type": "CVT"}, "file": "Yamaha_nmax_cpd150_YCP.JPG", "revision": 1389211851, "photo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/Yamaha_nmax_cpd150_YCP.JPG/960px-Yamaha_nmax_cpd150_YCP.JPG", "credit": "Rainmaker47", "license": "CC BY-SA 4.0", "licenseUrl": "https://creativecommons.org/licenses/by-sa/4.0"},
  {"sourceId": 1938009, "title": "Suzuki Burgman 650", "brand": "Suzuki", "model": "Burgman 650", "vehicleType": "Superbike", "category": "Over 500–1300 cc", "engineCC": 638, "dailyRate": 1550, "transmission": "Automatic", "fuelType": "Petrol", "description": "638 cc · Automatic scooter · Parallel twin", "specifications": {"Class": "Scooter", "Transmission type": "CVT"}, "file": "BURGMAN650_K6.JPG", "revision": 1376481918, "photo": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/BURGMAN650_K6.JPG/960px-BURGMAN650_K6.JPG", "credit": "©2007 by MMcM\n\nOriginal uploader is MichaelMcMike at de.wikipedia", "license": "CC BY-SA 2.0 de", "licenseUrl": "https://creativecommons.org/licenses/by-sa/2.0/de/deed.en"}
];
async function importScooters(migrations){
  const key='scooters-v1';
  if(await migrations.findOne({_id:key})) return;
  const docs=scooters.map(documentFor);
  // Insert only new IDs. Preserve previous rentals and any admin changes.
  await Vehicle.collection.bulkWrite(docs.map(({_id,...data})=>({
    updateOne:{filter:{_id},update:{$setOnInsert:{...data,createdAt:new Date()}},upsert:true}
  })));
  if(await Vehicle.countDocuments({_id:{$in:docs.map(d=>d._id)}})!==docs.length) throw Error('Incomplete scooter import');
  await migrations.updateOne({_id:key},{$set:{count:docs.length,completed:new Date()}},{upsert:true});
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
  await importScooters(migrations);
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
