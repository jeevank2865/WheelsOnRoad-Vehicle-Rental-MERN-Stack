'use strict';
// Portfolio inventory is fictional. Reject live credentials even if accidentally supplied.
const crypto = require('node:crypto');
const {Types} = require('mongoose');
const bookings = require('../models/Booking').collection;
const {RAZORPAY_KEY_ID:key, RAZORPAY_KEY_SECRET:secret, RAZORPAY_WEBHOOK_SECRET:webhookSecret} = process.env;
const enabled = Boolean(/^rzp_test_[a-zA-Z0-9]+$/.test(key || '') && secret && webhookSecret && secret !== webhookSecret);
const fail = (status,message) => { throw Object.assign(new Error(message),{status}); };
const wrap = fn => async (req,res) => {
  if (!enabled) return res.status(503).json({message:'Razorpay test checkout is not configured.'});
  try { await fn(req,res); }
  catch(e) {
    res.status(e.status || 502).json({message:e.status ? e.message : 'Gateway unavailable. Check payment status before retrying.'});
  }
};
const valid = (value,signature,token) => typeof signature==='string' && /^[0-9a-f]{64}$/.test(signature) &&
  crypto.timingSafeEqual(crypto.createHmac('sha256',token).update(value).digest(),Buffer.from(signature,'hex'));
async function api(path,body,idempotency) {
  const headers = {Authorization:'Basic '+Buffer.from(key+':'+secret).toString('base64'),'Content-Type':'application/json'};
  if (idempotency) headers['X-Refund-Idempotency']=idempotency;
  const response=await fetch('https://api.razorpay.com/v1/'+path,{
    method:body?'POST':'GET',headers,body:JSON.stringify(body),signal:AbortSignal.timeout(10000),redirect:'error'
  });
  if (!response.ok) fail(502,'Razorpay could not confirm the request. Refresh the payment status.');
  return response.json();
}
async function owned(req,allowAdmin=false) {
  const id=req.body?.bookingId;
  if(typeof id!=='string'||!/^[a-f0-9]{24}$/i.test(id)) fail(400,'Invalid booking.');
  const query={_id:new Types.ObjectId(id)};
  if(!allowAdmin||req.user.role!=='admin') query.user=req.user._id;
  const b=await bookings.findOne(query);
  if(!b) fail(404,'Booking not found.');
  return b;
}
const summary=b=>({paymentStatus:b.paymentStatus,reference:b.gatewayReference,refunded:b.refundedPaise||0});
const config=(req,res)=>res.json({mode:enabled?'test':'demo'});
const createOrder=wrap(async(req,res)=>{
  const b=await owned(req);
  if(!['Confirmed','Pending Approval'].includes(b.status)||b.startDate<=new Date()||b.demoPaidAt||
    !['PAYMENT_PENDING','TEST_FAILED'].includes(b.paymentStatus)||b.gatewayReference) fail(409,'Check the booking status before paying.');
  const amount=b.totalCost*100;
  if(!Number.isSafeInteger(amount)||amount<100) fail(400,'Invalid booking total.');
  let order=b.razorpayOrderId;
  if(!order){
    const pending=crypto.randomUUID();
    const locked=await bookings.updateOne({_id:b._id,user:b.user,status:b.status,totalCost:b.totalCost,
      startDate:b.startDate,endDate:b.endDate,paymentStatus:b.paymentStatus,demoPaidAt:null,razorpayOrderId:null,
      $or:[{checkoutUntil:null},{checkoutUntil:{$lt:new Date()}}]},
      {$set:{checkoutLock:pending,checkoutUntil:new Date(Date.now()+30000)}});
    if(!locked.matchedCount) fail(409,'Booking changed or checkout already starting. Refresh and retry.');
    try {
      const o=await api('orders',{amount,currency:'INR',receipt:String(b._id),notes:{bookingId:String(b._id)}});
      if(!/^order_[a-zA-Z0-9]+$/.test(o.id)||o.amount!==amount||o.currency!=='INR')fail(502,'Order mismatch.');
      const saved=await bookings.updateOne({_id:b._id,checkoutLock:pending,status:b.status,razorpayOrderId:null},
        {$set:{razorpayOrderId:o.id,gatewayMode:'test',gatewayAmount:amount},$unset:{checkoutLock:'',checkoutUntil:''}});
      if(!saved.matchedCount) fail(409,'Booking changed. Refresh your bookings.');
      order=o.id;
    } finally {
      await bookings.updateOne({_id:b._id,checkoutLock:pending},{$unset:{checkoutLock:'',checkoutUntil:''}});
    }
  } else if(b.gatewayMode!=='test'||b.gatewayAmount!==amount) fail(409,'Order requires review.');
  res.json({order,key,amount,currency:'INR',mode:'test'});
});

// Re-read Razorpay for callbacks, webhook retries and manual reconciliation.
// Monotonic updates prevent delayed failures from overwriting a captured payment.
async function reconcile(b,paymentId) {
  if(!b?.razorpayOrderId||b.gatewayMode!=='test')fail(409,'No test checkout found.');
  const filter={_id:b._id,razorpayOrderId:b.razorpayOrderId,gatewayMode:'test'};
  const payments=paymentId?[await api('payments/'+paymentId)]:
    (await api('orders/'+b.razorpayOrderId+'/payments')).items;
  const p=payments.find(x=>['captured','refunded'].includes(x.status))||payments.find(x=>x.status==='authorized')||payments[0];
  if(!p)return b;
  if((paymentId&&p.id!==paymentId)||!/^pay_[a-zA-Z0-9]+$/.test(p.id)||p.order_id!==b.razorpayOrderId||
     p.currency!=='INR'||p.amount!==b.gatewayAmount||p.amount!==b.totalCost*100)fail(409,'Payment does not match this booking.');
  if(['captured','refunded'].includes(p.status)){
    const refunded=p.amount_refunded??0;
    if(!Number.isSafeInteger(refunded)||refunded<0||refunded>p.amount)fail(409,'Refund requires review.');
    const paymentStatus=refunded===p.amount?'TEST_REFUNDED':refunded?'TEST_PARTIAL':'TEST_CAPTURED';
    await bookings.updateOne({...filter,$and:[{$or:[{gatewayReference:null},{gatewayReference:p.id}]},
      {$or:[{refundedPaise:null},{refundedPaise:{$lte:refunded}}]}]},
      {$set:{paymentStatus,gatewayReference:p.id,gatewayMethod:p.method,refundedPaise:refunded}});
  } else if(p.status==='failed'){
    await bookings.updateOne({...filter,gatewayReference:null,status:{$ne:'Cancelled'}},{$set:{paymentStatus:'TEST_FAILED'}});
  }
  const current=await bookings.findOne(filter);
  if(current?.refundRequest && current.refundedPaise>=current.refundRequest.target){
    await bookings.updateOne({...filter,'refundRequest.id':current.refundRequest.id},{$unset:{refundRequest:''}});
  }
  return current;
}
const verifyPayment=wrap(async(req,res)=>{
  const b=await owned(req);
  const {razorpay_order_id:order,razorpay_payment_id:id,razorpay_signature:sig}=req.body;
  if(!order||order!==b.razorpayOrderId||typeof id!=='string'||!/^pay_[a-zA-Z0-9]+$/.test(id)||
    !valid(b.razorpayOrderId+'|'+id,sig,secret))fail(400,'Payment verification failed.');
  res.json(summary(await reconcile(b,id)));
});
const sync=wrap(async(req,res)=>{
  const b=await owned(req,true);
  res.json(summary(await reconcile(b,b.gatewayReference)));
});
const webhook=wrap(async(req,res)=>{
  if(!Buffer.isBuffer(req.body)||!valid(req.body,req.get('X-Razorpay-Signature'),webhookSecret))
    fail(400,'Invalid webhook signature.');
  const {event,payload}=JSON.parse(req.body.toString());
  const id=payload?.payment?.entity?.id||payload?.refund?.entity?.payment_id;
  if(typeof id==='string'&&/^pay_[a-zA-Z0-9]+$/.test(id)){
    const order=payload.payment?.entity?.order_id;
    const match=typeof order==='string'?{razorpayOrderId:order}:{gatewayReference:id};
    const b=await bookings.findOne({...match,gatewayMode:'test'});
    if(b){
      await reconcile(b,id);
      const refundId=payload.refund?.entity?.id;
      if(event==='refund.failed'&&typeof refundId==='string'){
        await bookings.updateOne({_id:b._id,'refundRequest.providerId':refundId},{$unset:{refundRequest:''}});
      }
    }
  }
  res.sendStatus(200);
});
const refund=wrap(async(req,res)=>{
  const b=await owned(req,true);
  const {amount,expectedRefunded}=req.body;
  if(b.gatewayMode!=='test'||!b.gatewayReference||!['TEST_CAPTURED','TEST_PARTIAL'].includes(b.paymentStatus)||
    expectedRefunded!==b.refundedPaise||!Number.isSafeInteger(amount)||amount<100||amount>b.gatewayAmount-b.refundedPaise)
    fail(409,'Check the remaining refundable amount.');
  const intent=b.refundRequest||{id:crypto.randomUUID(),amount,target:b.refundedPaise+amount,by:req.user._id};
  if(intent.amount!==amount)fail(409,'A different refund is pending.');
  if(!b.refundRequest){
    const locked=await bookings.updateOne({_id:b._id,refundedPaise:expectedRefunded,refundRequest:null},
      {$set:{refundRequest:intent}});
    if(!locked.matchedCount)fail(409,'Refund already requested. Refresh status.');
  }
  const result=await api('payments/'+b.gatewayReference+'/refund',{amount,speed:'normal'},intent.id);
  if(result.payment_id!==b.gatewayReference||result.amount!==amount)fail(502,'Check refund in Razorpay.');
  await bookings.updateOne({_id:b._id,'refundRequest.id':intent.id},
    {$addToSet:{refundHistory:{id:result.id,amount,by:intent.by}},...(result.status==='failed'?{$unset:{refundRequest:''}}:{$set:{'refundRequest.providerId':result.id}})});
  if(result.status==='failed')fail(409,'Refund failed. Review in Razorpay.');
  res.json(summary(await reconcile(b,b.gatewayReference)));
});
module.exports={config,createOrder,verifyPayment,sync,refund,webhook};
