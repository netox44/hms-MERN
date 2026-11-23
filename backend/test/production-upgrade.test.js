const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
try { process.loadEnvFile(require('node:path').join(__dirname, '../.env')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const TEST_URI = String(process.env.MONGO_TEST_URI || '').trim();




if (!TEST_URI) {
  test('integration suite requires MONGO_TEST_URI (use a dedicated replica-set test database)', {
    skip: 'Set MONGO_TEST_URI to a disposable database whose name contains "test".',
  }, () => {});
} else {
  const databaseName = (() => {
    try { return decodeURIComponent(new URL(TEST_URI).pathname.replace(/^\//, '').split('/')[0] || ''); }
    catch { return ''; }
  })();
  if (!/test/i.test(databaseName)) {
    throw new Error('Safety check: MONGO_TEST_URI must target a database with "test" in its name.');
  }

  const mongoose=require('mongoose');
  const request=require('supertest');
  const jwt=require('jsonwebtoken');
  const {randomUUID}=require('node:crypto');
  process.env.NODE_ENV='test';
  process.env.JWT_SECRET='isolated-test-key-never-use-in-production-123456789';
  process.env.FRONTEND_URL='http://localhost:5173';
for (const key of ['EMAIL_HOST','EMAIL_USER','EMAIL_PASSWORD','EMAIL_PASS']) delete process.env[key];
  let app,adminToken,guestToken,room,guest;
const token=user=>jwt.sign({userId:user._id},process.env.JWT_SECRET,{algorithm:'HS256',expiresIn:'10m'});
const User=require('../models/User');
const Guest=require('../models/Guest');
const Room=require('../models/Room');
const RoomType=require('../models/RoomType');
const Reservation=require('../models/Reservation');
const Bill=require('../models/Bill');
const Invoice=require('../models/Invoice');
const SiteContent=require('../models/SiteContent');
const {validateContent}=require('../utils/contentValidation');
const {matchesImage}=require('../middleware/validateImage');
const {rejectUnsafeKeys}=require('../middleware/securityMiddleware');
before(async()=>{
 await mongoose.connect(TEST_URI, { serverSelectionTimeoutMS: 8000, maxPoolSize: 5, minPoolSize: 0 });
 await mongoose.connection.dropDatabase();
 app=require('../server');
 const admin=await User.create({name:'Test Administrator',email:'admin@example.test',password:'testing-only-password',role:'admin'});
 const user=await User.create({name:'Test Guest',email:'guest@example.test',password:'testing-only-password',role:'guest'});
 guest=await Guest.create({user:user._id});
 adminToken=token(admin);guestToken=token(user);
 const type=await RoomType.create({name:'Isolated Test Category',capacity:2,basePrice:100,isActive:true});
 room=await Room.create({roomNumber:'TEST-ONLY',roomType:type._id,floor:1,pricePerNight:100,status:'available',isActive:true});
 await Promise.all([Reservation.init(),SiteContent.init(),Bill.init(),Invoice.init()]);
});
after(async()=>{await mongoose.disconnect();});
const auth=(method,path,tokenValue=adminToken)=>request(app)[method](path).set('Authorization',`Bearer ${tokenValue}`);
test('health and liveness report a connected database',async()=>{const r=await request(app).get('/api/health');assert.equal(r.status,200);assert.equal(r.body.database,'connected');assert.equal((await request(app).get('/api/live')).status,200);});
test('administrator can authenticate against the stored password hash',async()=>{const r=await request(app).post('/api/auth/login').send({email:'admin@example.test',password:'testing-only-password'});assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(r.body.user.role,'admin');assert.ok(r.body.token);});
test('a normally registered account promoted in MongoDB can sign in with the original password as administrator',async()=>{const registered=await request(app).post('/api/auth/register').send({name:'Promoted Owner',email:'promoted-owner@example.test',password:'original-registered-password',privacyConsent:true});assert.equal(registered.status,201,JSON.stringify(registered.body));const promoted=await User.findById(registered.body.user._id);assert.equal(promoted.role,'guest');await User.updateOne({_id:promoted._id},{$set:{role:'admin'}});const response=await request(app).post('/api/auth/login').send({email:'promoted-owner@example.test',password:'original-registered-password'});assert.equal(response.status,200,JSON.stringify(response.body));assert.equal(response.body.user.role,'admin');assert.ok(response.body.token);});
test('security headers and request identifiers are present',async()=>{const r=await request(app).get('/');assert.equal(r.headers['x-content-type-options'],'nosniff');assert.ok(r.headers['x-request-id']);assert.equal(r.headers['x-powered-by'],undefined);});
test('untrusted browser origins are rejected',async()=>{assert.equal((await request(app).get('/api/health').set('Origin','https://untrusted.example.test')).status,403);});
test('CORS permits idempotent reservation header',async()=>{const r=await request(app).options('/api/reservations').set('Origin','http://localhost:5173').set('Access-Control-Request-Method','POST').set('Access-Control-Request-Headers','Idempotency-Key');assert.equal(r.status,204);assert.match(r.headers['access-control-allow-headers'],/Idempotency-Key/);});
test('JSON database operator injection is rejected',async()=>{const r=await request(app).post('/api/auth/login').send({email:{$ne:null},password:'x'});assert.equal(r.status,400);});
test('prototype keys are rejected',()=>{assert.throws(()=>rejectUnsafeKeys(JSON.parse('{"__proto__":{"admin":true}}')));});
test('public content starts empty without fake inventory',async()=>{const r=await request(app).get('/api/site-content');assert.equal(r.status,200);assert.deepEqual(r.body.content,{});});
test('anonymous content publishing is unauthorized',async()=>{assert.equal((await request(app).put('/api/site-content').send({revision:0,content:{}})).status,401);});
test('guest content publishing is forbidden',async()=>{assert.equal((await auth('put','/api/site-content',guestToken).send({revision:0,content:{}})).status,403);});
test('admin publishes and public content reflects changes',async()=>{const r=await auth('put','/api/site-content').send({revision:0,content:{hotel:{name:'The Grandelle'},copy:{'hero.title':'A tested headline'}}});assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(r.body.revision,1);const pub=await request(app).get('/api/site-content');assert.equal(pub.body.content.copy['hero.title'],'A tested headline');});
test('stale CMS revision cannot overwrite another editor',async()=>{const r=await auth('put','/api/site-content').send({revision:0,content:{hotel:{name:'Must not overwrite'}}});assert.equal(r.status,409);const r2=await auth('put','/api/site-content').send({revision:1,content:{hotel:{name:'The Grandelle'}}});assert.equal(r2.status,200);assert.equal(r2.body.revision,2);});
test('unsafe image URLs are rejected before publication',async()=>{for(const url of ['javascript:alert(1)','http://example.test/a.jpg','data:image/svg+xml,test']){const r=await auth('put','/api/site-content').send({revision:2,content:{images:{lobby:url}}});assert.equal(r.status,400);}});
test('content validator rejects unexpected sections and malformed structures',()=>{assert.throws(()=>validateContent({secrets:{}}));assert.throws(()=>validateContent({gallery:'invalid'}));assert.throws(()=>validateContent({copy:{constructor:'x'}}));assert.throws(()=>validateContent({hotel:{coordinates:[1000,1000]}}));assert.throws(()=>validateContent({hotel:{email:'not-an-email'}}));});
test('payment preferences are editable but validated before publication',()=>{const result=validateContent({paymentMethods:[{code:'cash',label:'Cash at hotel',description:'Settle at reception.',enabled:true}],paymentPlans:[{code:'pay_at_hotel',label:'Pay on arrival',description:'Settle on arrival.',depositPercentage:0,enabled:true},{code:'deposit_40',label:'40% deposit',description:'Request a deposit.',depositPercentage:40,enabled:true}]});assert.equal(result.paymentMethods[0].code,'cash');assert.equal(result.paymentPlans[1].depositPercentage,40);assert.throws(()=>validateContent({paymentPlans:[{code:'deposit',label:'Invalid',description:'',depositPercentage:120,enabled:true}]}));assert.throws(()=>validateContent({paymentMethods:[{code:'bitcoin',label:'Crypto',description:'',enabled:true}]}));});
test('real file signatures, not claimed MIME types, determine upload acceptance',()=>{assert.equal(matchesImage({mimetype:'image/jpeg',buffer:Buffer.from('this is not a jpeg')}),false);assert.equal(matchesImage({mimetype:'image/png',buffer:Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0])}),true);});
test('media upload rejects a spoofed image before any cloud call',async()=>{const r=await auth('post','/api/media').field('title','Test').attach('image',Buffer.from('not an image - never upload'),{filename:'fake.jpg',contentType:'image/jpeg'});assert.equal(r.status,415);});
test('room inventory endpoints return actual stored records',async()=>{const r=await request(app).get('/api/rooms');assert.equal(r.status,200);assert.ok(r.body.rooms.some(x=>x._id===String(room._id)));});
const from=new Date(Date.now()+30*86400000).toISOString().slice(0,10);
const to=new Date(Date.now()+32*86400000).toISOString().slice(0,10);
const payload=()=>({room:String(room._id),checkInDate:from,checkOutDate:to,adults:2,children:0,specialRequests:''});
test('invalid reservation dates do not create bookings',async()=>{const r=await auth('post','/api/reservations',guestToken).send({...payload(),checkInDate:'invalid'});assert.equal(r.status,400);assert.equal(await Reservation.countDocuments(),0);});
test('atomic reservation creation calculates server-side rates',async()=>{const r=await auth('post','/api/reservations',guestToken).set('Idempotency-Key','test-stable-key-0000001').send({...payload(),totalAmount:1});assert.equal(r.status,201,JSON.stringify(r.body));assert.equal(r.body.reservation.totalAmount,200);assert.equal(r.body.reservation.paymentMethodPreference,'easypaisa');assert.equal(r.body.reservation.paymentPlan,'advance_25');assert.equal(r.body.reservation.requestedDeposit,50);assert.equal(r.body.reservation.advanceStatus,'paid');assert.equal(r.body.reservation.advanceAmount,50);assert.match(String(r.body.reservation.advanceReference||''),/^SIM-/);});
test('one canonical bill and invoice are created and accessible to the owning guest',async()=>{
 const reservation=await Reservation.findOne();
 const created=await auth('post','/api/billing').send({reservationId:String(reservation._id),roomCharges:200,serviceCharges:0,tax:0,discount:0,paidAmount:0});
 assert.equal(created.status,201,JSON.stringify(created.body));
 const bill=created.body.bill;
 assert.ok(bill._id);
 assert.equal(bill.paymentStatus,'unpaid');
 assert.equal(bill.paymentMethod,'');
 assert.equal(await Bill.countDocuments({reservation:reservation._id}),1);
 assert.equal(await Invoice.countDocuments({bill:bill._id}),1);
 const guestView=await auth('get',`/api/billing/reservation/${reservation._id}`,guestToken);
 assert.equal(guestView.status,200,JSON.stringify(guestView.body));
 assert.equal(String(guestView.body.bill._id),String(bill._id));
 const invoiceView=await auth('get',`/api/invoices/bill/${bill._id}`,guestToken);
 assert.equal(invoiceView.status,200,JSON.stringify(invoiceView.body));
});
test('card and cash payments accumulate with receipt evidence and never store full card data',async()=>{
 const reservation=await Reservation.findOne();
 const bill=await Bill.findOne({reservation:reservation._id});
 const card=await auth('patch',`/api/billing/${bill._id}/payment`).send({paidAmount:50,paymentMethod:'card',cardLast4:'4821',paymentReference:'POS-TEST-001'});
 assert.equal(card.status,200,JSON.stringify(card.body));
 assert.equal(card.body.bill.paidAmount,50);
 const cash=await auth('patch',`/api/billing/${bill._id}/payment`).send({paidAmount:25,paymentMethod:'cash'});
 assert.equal(cash.status,200,JSON.stringify(cash.body));
 assert.equal(cash.body.bill.paidAmount,75);
 assert.equal(cash.body.bill.payments.length,2);
 assert.equal(cash.body.bill.payments[0].cardLast4,'4821');
 assert.equal(cash.body.bill.payments[0].reference,'POS-TEST-001');
 assert.equal('cardNumber' in cash.body.bill.payments[0],false);
 assert.equal('cvv' in cash.body.bill.payments[0],false);
 assert.equal((await Invoice.findOne({bill:bill._id})).status,'issued');
 const invalid=await auth('patch',`/api/billing/${bill._id}/payment`).send({paidAmount:150,paymentMethod:'cash'});
 assert.equal(invalid.status,400);
});
test('simultaneous payment updates cannot overwrite one another',async()=>{
 const reservation=await Reservation.findOne();
 const bill=await Bill.findOne({reservation:reservation._id});
 const before=Number(bill.paidAmount||0);
 const payload={paidAmount:100,paymentMethod:'cash'};
 const responses=await Promise.all([
  auth('patch',`/api/billing/${bill._id}/payment`).send(payload),
  auth('patch',`/api/billing/${bill._id}/payment`).send(payload),
 ]);
 assert.equal(responses.filter(response=>response.status===200).length,1,JSON.stringify(responses.map(response=>response.body)));
 assert.equal(responses.filter(response=>[400,409].includes(response.status)).length,1,JSON.stringify(responses.map(response=>response.body)));
 assert.equal(Number((await Bill.findById(bill._id)).paidAmount),before+100);
});
test('unique bill and invoice indexes reject duplicate financial records',async()=>{
 const reservation=await Reservation.findOne();
 const bill=await Bill.findOne({reservation:reservation._id});
 await assert.rejects(Bill.create({reservation:reservation._id,guest:guest._id,totalAmount:1}),error=>error.code===11000);
 await assert.rejects(Invoice.create({invoiceNumber:`INV-duplicate-${randomUUID()}`,bill:bill._id,guest:guest._id,totalAmount:1}),error=>error.code===11000);
});
test('invalid payment preferences are rejected without creating a reservation',async()=>{const r=await auth('post','/api/reservations',guestToken).set('Idempotency-Key',randomUUID()).send({...payload(),paymentMethod:'bitcoin',paymentPlan:'pay_at_hotel'});assert.equal(r.status,400);assert.equal(await Reservation.countDocuments(),0);});
test('identical retried booking is idempotent',async()=>{const r=await auth('post','/api/reservations',guestToken).set('Idempotency-Key','test-stable-key-0000001').send(payload());assert.equal(r.status,201,JSON.stringify(r.body));assert.equal(await Reservation.countDocuments(),1);});
test('overlapping bookings are rejected',async()=>{const r=await auth('post','/api/reservations',guestToken).set('Idempotency-Key',randomUUID()).send(payload());assert.equal(r.status,409);});
test('concurrent reservations cannot double-book a room',async()=>{await Reservation.deleteMany({});const responses=await Promise.all([auth('post','/api/reservations',guestToken).set('Idempotency-Key',randomUUID()).send(payload()),auth('post','/api/reservations',guestToken).set('Idempotency-Key',randomUUID()).send(payload())]);assert.deepEqual(responses.map(r=>r.status).sort(),[201,409],JSON.stringify(responses.map(r=>r.body)));assert.equal(await Reservation.countDocuments(),1);});
test('API route misses return structured 404',async()=>{const r=await request(app).get('/api/nonexistent-test-route');assert.equal(r.status,404);assert.equal(r.body.success,false);});

test('reservation modification atomically recalculates dates and rates',async()=>{
 const row=await Reservation.findOne();
 const checkInDate=new Date(Date.now()+35*86400000).toISOString().slice(0,10);
 const checkOutDate=new Date(Date.now()+38*86400000).toISOString().slice(0,10);
 const result=await auth('patch',`/api/reservations/${row._id}`,guestToken).send({checkInDate,checkOutDate,adults:2,children:0});
 assert.equal(result.status,200,JSON.stringify(result.body));assert.equal(result.body.reservation.totalAmount,300);
});
test('reservation modification cannot overlap an existing booking',async()=>{
 const row=await Reservation.findOne();
 const from=new Date(Date.now()+50*86400000),to=new Date(Date.now()+52*86400000);
 await Reservation.create({room:room._id,guest:guest._id,checkInDate:from,checkOutDate:to,status:'confirmed',totalAmount:200});
 const response=await auth('patch',`/api/reservations/${row._id}`,guestToken).send({checkInDate:from.toISOString(),checkOutDate:to.toISOString()});
 assert.equal(response.status,409,JSON.stringify(response.body));
});
test('oversized images are rejected with actionable status',async()=>{
 const response=await auth('post','/api/media').field('title','Oversize').attach('image',Buffer.alloc(5*1024*1024+1),{filename:'oversize.jpg',contentType:'image/jpeg'});
 assert.equal(response.status,413);
});
test('database outages fail fast while liveness remains available',async()=>{
 await mongoose.disconnect();
 assert.equal((await request(app).get('/api/site-content')).status,503);
 assert.equal((await request(app).get('/api/health')).status,503);
 assert.equal((await request(app).get('/api/live')).status,200);
});

}
