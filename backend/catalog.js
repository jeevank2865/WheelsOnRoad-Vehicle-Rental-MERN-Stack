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
function registerCatalog(app){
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
module.exports={registerCatalog,syncFleet,validate,documentFor};
