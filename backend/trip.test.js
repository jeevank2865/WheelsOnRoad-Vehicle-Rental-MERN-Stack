const test = require('node:test');
const assert = require('node:assert/strict');
const {tripDays,tripQuotes,validate,documentFor} = require('./catalog');
const now=Date.parse('2027-01-01T00:00Z');
const dates=tripDays('2027-01-02','2027-01-04',now);
const vehicle={_id:'one',dailyRate:100,weekendSurgeRate:120,securityDeposit:300,isAvailable:true};
test('reject invalid, past, reversed and oversized trips',()=>{
  for(const pair of [['2027-01-01','2027-01-04'],['2027-01-04','2027-01-04'],['2027-02-30','2027-03-04'],['2027-01-02','2027-02-03'],[{},null],['2029-01-02','2029-01-04']])
    assert.equal(tripDays(...pair,Date.parse('2027-01-01T06:00Z')),null);
});
test('Bengaluru weekend pricing excludes deposit and does not count the return day',()=>{
  assert.equal(new Date(dates[0].from).toISOString(),'2027-01-02T04:30:00.000Z');
  assert.deepEqual(tripQuotes(dates,[vehicle],[]).one,[240,220,200,200,200,200,220]);
});
test('overlaps block matching vehicle only, including boundary per checkout',()=>{
  const other={...vehicle,_id:'two'};
  const q=tripQuotes(dates,[vehicle,other],[{vehicle:'one',startDate:new Date(dates[0].to),endDate:new Date(dates[0].to+30000)}]);
  assert.deepEqual(q.one,[null,null,null,200,200,200,220]);
  assert.equal(q.two[0],240);
  assert.ok(tripQuotes(dates,[{...vehicle,isAvailable:false}],[]).one.every(x=>x===null));
});
test('catalog validation and independent seven-day rental totals',()=>{
  validate();
  const vehicles=require('./fleet.json').map(documentFor);
  const quotes=tripQuotes(dates,vehicles,[]);
  for(const v of vehicles)dates.forEach(({weekends,days},i)=>{
    assert.equal(quotes[v._id][i],v.weekendSurgeRate*weekends+v.dailyRate*(days-weekends));
  });
});
