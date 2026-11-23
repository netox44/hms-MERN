require("dotenv").config();
const connectDB=require("../config/db");
const mongoose=require("mongoose");
(async()=>{
 await connectDB();
 for(const name of ["SiteContent","Reservation","Bill","Invoice","User","Notification","HousekeepingTask","MaintenanceRequest","ServiceRequest","BookingEnquiry","ServiceBooking"]){
  
  
  
  await require(`../models/${name}`).createIndexes();
  console.log(`${name}: declared indexes ensured.`);
 }
 await mongoose.disconnect();
})().catch(async error=>{console.error("Index setup failed:",error.message);await mongoose.disconnect();process.exit(1);});
