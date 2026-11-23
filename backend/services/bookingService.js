const crypto=require("node:crypto");
const mongoose=require("mongoose");
const Room=require("../models/Room");
const Reservation=require("../models/Reservation");
const fail=(status,message)=>Object.assign(new Error(message),{status});
const fingerprint=data=>crypto.createHash("sha256").update(JSON.stringify([String(data.guest),String(data.room),new Date(data.checkInDate).toISOString(),new Date(data.checkOutDate).toISOString(),data.adults,data.children,data.specialRequests,data.paymentMethodPreference,data.paymentPlan])).digest("hex");
async function reserveRoom(data,idempotencyKey){
 const key=typeof idempotencyKey==="string"&&/^[a-zA-Z0-9_-]{16,100}$/.test(idempotencyKey)?idempotencyKey:undefined;
 if(idempotencyKey && !key)throw fail(400,"Invalid booking request key.");
 const hash=fingerprint(data);
 const replay=async(session)=>{
  if(!key)return null;
  const query=Reservation.findOne({guest:data.guest,idempotencyKey:key}).select("+requestFingerprint");if(session)query.session(session);
  const row=await query;
  if(row && row.requestFingerprint!==hash)throw fail(409,"This booking request key has already been used for different details.");
  return row;
 };
 const prior=await replay();if(prior)return prior;
 try{
  return await mongoose.connection.transaction(async session=>{
   
   
   const room=await Room.findOneAndUpdate({_id:data.room,isActive:true,status:"available"},{$inc:{bookingRevision:1}},{returnDocument:"after",session});
   if(!room)throw fail(409,"This room is no longer available. Please choose another room.");
   const prior=await replay(session);if(prior)return prior;
   const collision=await Reservation.findOne({room:data.room,status:{$in:["pending","confirmed","checked-in"]},checkInDate:{$lt:data.checkOutDate},checkOutDate:{$gt:data.checkInDate}}).session(session);
   if(collision)throw fail(409,"This room was just reserved for those dates. Please choose another room.");
   const [reservation]=await Reservation.create([{...data,totalAmount:Math.ceil((data.checkOutDate-data.checkInDate)/86400000)*room.pricePerNight,...(key?{idempotencyKey:key,requestFingerprint:hash}:{})}],{session});
   return reservation;
  },{readConcern:{level:"snapshot"},writeConcern:{w:"majority"}});
 }catch(error){
  if(error.code===11000){const row=await replay();if(row)return row;}
  if(error.code===20||error.codeName==="IllegalOperation")throw fail(503,"Reservations are temporarily unavailable. Please contact the hotel. Database transaction support is required.");
  throw error;
 }
}
async function modifyBooking(original,changes){
 try {
  return await mongoose.connection.transaction(async session=>{
   
   
   const ids=[...new Set([String(original.room),String(changes.room)])].sort();
   for(const id of ids)await Room.updateOne({_id:id},{$inc:{bookingRevision:1}},{session});
   const current=await Reservation.findById(original._id).session(session);
   if(!current || ["checked-in","checked-out","cancelled"].includes(current.status) || current.paymentStatus==="paid")throw fail(409,"This reservation changed and can no longer be edited. Please reload it.");
   if(current.updatedAt.getTime()!==original.updatedAt.getTime())throw fail(409,"Another update changed this reservation. Please reload it before editing.");
   const target=await Room.findOne({_id:changes.room,isActive:true,status:"available"}).populate({path:"roomType",match:{isActive:true}}).session(session);
   if(!target || !target.roomType)throw fail(409,"This room is no longer available.");
   if(changes.adults+changes.children>target.roomType.capacity)throw fail(400,"The selected room cannot accommodate this guest count.");
   const conflict=await Reservation.exists({_id:{$ne:current._id},room:target._id,status:{$in:["pending","confirmed","checked-in"]},checkInDate:{$lt:changes.checkOutDate},checkOutDate:{$gt:changes.checkInDate}}).session(session);
   if(conflict)throw fail(409,"The selected room is not available for those dates.");
   const updatedTotal=Math.ceil((changes.checkOutDate-changes.checkInDate)/86400000)*target.pricePerNight;
   Object.assign(current,changes,{totalAmount:updatedTotal,requestedDeposit:Math.round(updatedTotal*Number(current.depositPercentage||0))/100});
   await current.save({session});return current;
  },{readConcern:{level:"snapshot"},writeConcern:{w:"majority"}});
 } catch(error){
  if(error.code===20 || error.codeName==="IllegalOperation")throw fail(503,"Reservation changes are temporarily unavailable. Please contact the hotel.");
  throw error;
 }
}
module.exports={reserveRoom,modifyBooking,fingerprint};
