const mongoose=require("mongoose");
const schema=new mongoose.Schema({
 key:{type:String,required:true,unique:true,enum:["public"]},
 content:{type:mongoose.Schema.Types.Mixed,default:{}},
 revision:{type:Number,default:0},
 updatedBy:{type:mongoose.Schema.Types.ObjectId,ref:"User"},
},{timestamps:true,minimize:false});
module.exports=mongoose.model("SiteContent",schema);
