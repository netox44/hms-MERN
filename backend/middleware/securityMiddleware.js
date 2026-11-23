const crypto=require("node:crypto");
const {rateLimit}=require("express-rate-limit");
const rejectUnsafeKeys=(value,depth=0)=>{
 if(depth>20)throw new Error("Payload is too deeply nested.");
 if(Array.isArray(value)){for(const item of value)rejectUnsafeKeys(item,depth+1);return;}
 if(value && typeof value==="object")for(const key of Object.keys(value)){
  if(key.startsWith("$")||["__proto__","constructor","prototype"].includes(key))throw new Error("Unsafe request field.");
  rejectUnsafeKeys(value[key],depth+1);
 }
};
const requestContext=(req,res,next)=>{req.id=crypto.randomUUID();res.set("X-Request-ID",req.id);next();};
const requestLogger=(req,res,next)=>{
 const started=process.hrtime.bigint();
 res.on("finish",()=>{
  if(process.env.NODE_ENV==="test" || !req.originalUrl.startsWith("/api"))return;
  const durationMs=Number(process.hrtime.bigint()-started)/1e6;
  const level=res.statusCode>=500?"error":res.statusCode>=400?"warn":"info";
  console.log(JSON.stringify({level,event:"http_request",requestId:req.id,method:req.method,path:req.path,status:res.statusCode,durationMs:Number(durationMs.toFixed(1)),timestamp:new Date().toISOString()}));
 });
 next();
};
const validatePayload=(req,res,next)=>{try{rejectUnsafeKeys(req.body);rejectUnsafeKeys(req.query);next();}catch(e){res.status(400).json({success:false,message:e.message});}};
const limiter=(limit,windowMs)=>rateLimit({windowMs,limit,standardHeaders:"draft-8",legacyHeaders:false,message:{success:false,message:"Too many requests. Please wait before trying again."}});
module.exports={requestContext,requestLogger,validatePayload,rejectUnsafeKeys,apiLimiter:limiter(300,60000),authLimiter:limiter(20,15*60000),formLimiter:limiter(15,15*60000)};
