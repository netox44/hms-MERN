import {useEffect,useMemo,useRef,useState} from "react";
import {toast} from "react-toastify";
import {ArrowUpRight,Plus,Save,Trash2} from "lucide-react";
import api from "../../services/api";
import {getMedia} from "../../services/mediaService";
import {useSiteContent} from "../../context/SiteContentContext";
import * as defaults from "../../data/site";
import fields from "../../data/contentFields.json";
import PageHeader from "../../components/common/PageHeader";
import Loader from "../../components/common/Loader";
import MediaImageField from "../../components/admin/MediaImageField";

const HOTEL_FIELDS={tagline:"Tagline",descriptor:"Descriptor",established:"Established (optional)",story:"Our story",address:"Full address",locality:"City / locality",phone:"Display phone",phoneHref:"Telephone number for links",email:"Reservations email",pressEmail:"Press email",checkIn:"Check-in information",checkOut:"Check-out information"};
const title=key=>key.replace(/([A-Z])/g," $1").replace(/^./,s=>s.toUpperCase());
const clone=value=>JSON.parse(JSON.stringify(value));
export default function WebsiteContent(){
 const {setContent}=useSiteContent();
 const [draft,setDraft]=useState(null),[revision,setRevision]=useState(0),[tab,setTab]=useState("Hotel details"),[media,setMedia]=useState([]),[saving,setSaving]=useState(false),[loading,setLoading]=useState(true),[loadError,setLoadError]=useState(""),[dirty,setDirty]=useState(false),[search,setSearch]=useState(""),[group,setGroup]=useState("All pages");
 const pristine=useRef(null);
 const load=async()=>{
  setLoading(true);setLoadError("");
  try{
   const [{data},library]=await Promise.all([api.get("/site-content"),getMedia().catch(()=>({media:[]}))]);
   const sourceMethods=Array.isArray(data.content?.paymentMethods)?data.content.paymentMethods:defaults.paymentMethods;
   const sourcePlans=Array.isArray(data.content?.paymentPlans)&&data.content.paymentPlans.length?data.content.paymentPlans:defaults.paymentPlans;
   const copy={...data.content?.copy};
   const paymentCopyReplacements={"Legal.f5f5b64993":"Online card checkout, Easypaisa and JazzCash are available during booking. Every reservation is confirmed with an advance payment. Payments are processed securely — never share full card numbers or security codes through website messages.","RoomDetails.e24c79cffd":"Payment options are shown during booking. Choose how much you would like to pay in advance with Easypaisa, JazzCash or card checkout — the remaining balance is settled at the hotel."};
   for(const [key,replacement] of Object.entries(paymentCopyReplacements)){if(typeof copy[key]==="string" && /online card (checkout|payments).*?(not currently|not enabled|not processed)|demo payment|test card/i.test(copy[key]))copy[key]=replacement;}
   const legalPaymentKey="Legal.98bd7026b4";
   if(typeof copy[legalPaymentKey]==="string" && /online card (checkout|payments).*?(not currently|not enabled|not processed)/i.test(copy[legalPaymentKey]))copy[legalPaymentKey]=paymentCopyReplacements["Legal.f5f5b64993"];
   const paymentDetails={...defaults.paymentDetails};
   for(const key of Object.keys(defaults.paymentDetails)){if(typeof data.content?.paymentDetails?.[key]==="string")paymentDetails[key]=data.content.paymentDetails[key];}
   const merged={hotel:{...defaults.hotel,...data.content?.hotel},images:{...defaults.images,...data.content?.images},copy,gallery:data.content?.gallery??defaults.gallery,houseRules:data.content?.houseRules??defaults.houseRules,taxSettings:{enabled:data.content?.taxSettings?.enabled===true,ratePercent:Number.isFinite(Number(data.content?.taxSettings?.ratePercent))?Number(data.content.taxSettings.ratePercent):0},paymentMethods:(()=>{const canonical=new Set(["easypaisa","jazzcash","card"]);const byCode=new Map();for(const m of defaults.paymentMethods){if(m&&m.code)byCode.set(m.code,m);}for(const m of sourceMethods){if(m&&m.code&&!canonical.has(m.code))byCode.set(m.code,{...byCode.get(m.code),...m});}return Array.from(byCode.values());})(),paymentPlans:(()=>{const shareOf=p=>{const v=Math.round(Number(p&&p.depositPercentage));return Number.isFinite(v)?v:null;};const byShare=new Map();for(const p of defaults.paymentPlans){const s=shareOf(p);if(s!==null&&!byShare.has(s))byShare.set(s,p);}for(const p of sourcePlans){if(p&&typeof p.code==="string"){const s=shareOf(p);if(s!==null&&!byShare.has(s))byShare.set(s,p);}}return Array.from(byShare.values());})(),paymentDetails};
   const bankReady=Boolean(merged.paymentDetails.bankName?.trim() && merged.paymentDetails.accountTitle?.trim() && (merged.paymentDetails.accountNumber?.trim() || merged.paymentDetails.iban?.trim()));
   if (!bankReady) merged.paymentMethods=merged.paymentMethods.map(method=>method.code==="bank_transfer"?{...method,enabled:false}:method);
   pristine.current=clone(merged);setDraft(merged);setRevision(data.revision);setMedia(library.media||[]);setDirty(false);
  }catch(e){setLoadError(e?.response?.data?.message||"Website content is unavailable. Publishing is disabled until the saved version can be loaded.");}
  finally{setLoading(false);}
 };
 useEffect(()=>{load();},[]);
 useEffect(()=>{const leave=e=>{if(dirty){e.preventDefault();e.returnValue="";}};window.addEventListener("beforeunload",leave);return()=>window.removeEventListener("beforeunload",leave);},[dirty]);
 const change=(section,key,value)=>{setDraft(old=>{const next={...old,[section]:{...old[section],[key]:value}};if(section==="paymentDetails"){const bank=next.paymentDetails;const ready=Boolean(bank.bankName?.trim()&&bank.accountTitle?.trim()&&(bank.accountNumber?.trim()||bank.iban?.trim()));if(!ready)next.paymentMethods=next.paymentMethods.map(method=>method.code==="bank_transfer"?{...method,enabled:false}:method);}return next;});setDirty(true);};
 const replace=(section,value)=>{setDraft(old=>({...old,[section]:value}));setDirty(true);};
 const rememberUploadedMedia=(item)=>{if(!item?._id)return;setMedia(old=>[item,...old.filter(existing=>existing._id!==item._id)]);};
 const imageCategory=(key)=>{const name=String(key).toLowerCase();if(name.includes("room"))return "rooms";if(name.includes("dining")||name.includes("restaurant"))return "dining";if(name.includes("garden")||name.includes("pool"))return "gardens";if(name.includes("spa")||name.includes("wellness"))return "wellness";if(name.includes("experience"))return "experiences";return "hotel";};
 const publish=async event=>{
  event.preventDefault();if(saving||!dirty)return;
  if(!window.confirm("Publish these changes to the public website?"))return;
  setSaving(true);
  try{const {data}=await api.put("/site-content",{content:draft,revision});setRevision(data.revision);setContent(data.content);pristine.current=clone(data.content);setDirty(false);toast.success("Your website changes are now published.");}
  catch(e){toast.error(e?.response?.data?.message||"Publishing failed. Your edits are still here; please try again.");}
  finally{setSaving(false);}
 };
 const discard=()=>{if(window.confirm("Discard all unpublished changes?")){setDraft(clone(pristine.current));setDirty(false);}};
 const groups=useMemo(()=>[...new Set(Object.values(fields).map(f=>f.group))].sort(),[]);
 const visibleFields=useMemo(()=>Object.entries(fields).filter(([key,f])=>(group==="All pages"||f.group===group)&&(!search||`${f.label} ${draft?.copy?.[key]||""}`.toLowerCase().includes(search.toLowerCase()))),[group,search,draft]);
 if(loading)return <div className="page-container" role="status"><PageHeader eyebrow="Admin" title="Website content" /><Loader /></div>;
 if(loadError)return <div className="page-container"><p role="alert">{loadError}</p><button className="btn btn-primary" type="button" onClick={load}>Try again</button></div>;
 return <div className="page-container">
  <PageHeader eyebrow="Your digital house" title="Website content" text="Manage your hotel story, every editorial page, photography and guest information in one place."/>
  <div className="cms-tabs" role="tablist" aria-label="Content sections">{["Hotel details","Page copy","Photography","Gallery","House rules","Payments","Tax settings"].map(name=><button key={name} type="button" role="tab" aria-selected={tab===name} onClick={()=>setTab(name)}>{name}</button>)}</div>
  <form className="cms-form" onSubmit={publish}>
   {tab==="Payments" && <>
    <fieldset className="cms-fieldset"><legend>Available payment methods</legend>
     {draft.paymentMethods.map((item,index)=><div className="cms-fields" key={item.code}>
      <label className="cms-field">Display name<input value={item.label} maxLength={80} required onChange={e=>replace("paymentMethods",draft.paymentMethods.map((x,n)=>n===index?{...x,label:e.target.value}:x))}/></label>
      <label className="cms-field">Guest-facing explanation<input value={item.description} maxLength={240} onChange={e=>replace("paymentMethods",draft.paymentMethods.map((x,n)=>n===index?{...x,description:e.target.value}:x))}/></label>
      <label className="cms-field"><span>Method status</span><span><input type="checkbox" checked={item.enabled} disabled={item.code==="bank_transfer" && !item.enabled && !(draft.paymentDetails.bankName?.trim() && draft.paymentDetails.accountTitle?.trim() && (draft.paymentDetails.accountNumber?.trim() || draft.paymentDetails.iban?.trim()))} onChange={e=>replace("paymentMethods",draft.paymentMethods.map((x,n)=>n===index?{...x,enabled:e.target.checked}:x))}/> Available to guests and staff</span></label>
     </div>)}
    </fieldset>
    <fieldset className="cms-fieldset">
     <legend>Bank transfer account</legend>
     <div className="cms-fields">
      <label className="cms-field">Bank name<input value={draft.paymentDetails.bankName} maxLength={100} onChange={e=>change("paymentDetails","bankName",e.target.value)}/></label>
      <label className="cms-field">Account holder<input value={draft.paymentDetails.accountTitle} maxLength={120} onChange={e=>change("paymentDetails","accountTitle",e.target.value)}/></label>
      <label className="cms-field">Account number<input value={draft.paymentDetails.accountNumber} maxLength={60} onChange={e=>change("paymentDetails","accountNumber",e.target.value)}/></label>
      <label className="cms-field">IBAN<input value={draft.paymentDetails.iban} maxLength={40} onChange={e=>change("paymentDetails","iban",e.target.value.toUpperCase())}/></label>
      <label className="cms-field">Branch / location<input value={draft.paymentDetails.branch} maxLength={100} onChange={e=>change("paymentDetails","branch",e.target.value)}/></label>
      <label className="cms-field">SWIFT / BIC<input value={draft.paymentDetails.swiftCode} maxLength={20} onChange={e=>change("paymentDetails","swiftCode",e.target.value.toUpperCase())}/></label>
      <label className="cms-field">Currency<input value={draft.paymentDetails.currency} maxLength={3} minLength={3} onChange={e=>change("paymentDetails","currency",e.target.value.toUpperCase())}/></label>
      <label className="cms-field">Payment instructions<textarea rows={3} maxLength={1000} value={draft.paymentDetails.instructions} onChange={e=>change("paymentDetails","instructions",e.target.value)} placeholder="Add the reference guests should include and where they should send the transfer receipt."/></label>
      <div className="cms-field"><label>Transfer QR image<select value={draft.paymentDetails.qrImage} onChange={e=>change("paymentDetails","qrImage",e.target.value)}><option value="">No QR image</option>{media.map(item=><option key={item._id} value={item.imageUrl}>{item.title}</option>)}</select></label><MediaImageField label="Bank transfer QR image" title="Bank transfer QR" category="hotel" value={draft.paymentDetails.qrImage} onChange={value=>change("paymentDetails","qrImage",value)} onUploaded={rememberUploadedMedia}/></div>
      {draft.paymentDetails.qrImage && <div className="cms-field cms-payment-qr-preview"><strong>QR preview</strong><img src={draft.paymentDetails.qrImage} alt="Bank transfer QR preview" loading="lazy"/></div>}
     </div>
    </fieldset>
    <fieldset className="cms-fieldset"><legend>Payment plans</legend>
     {draft.paymentPlans.map((item,index)=><div className="cms-fields" key={item.code}>
      <label className="cms-field">Plan name<input value={item.label} maxLength={80} required onChange={e=>replace("paymentPlans",draft.paymentPlans.map((x,n)=>n===index?{...x,label:e.target.value}:x))}/></label>
      <label className="cms-field">Guest-facing explanation<input value={item.description} maxLength={240} onChange={e=>replace("paymentPlans",draft.paymentPlans.map((x,n)=>n===index?{...x,description:e.target.value}:x))}/></label>
      <label className="cms-field">Requested deposit (%)<input type="number" min="0" max="100" step="1" value={item.depositPercentage} onChange={e=>replace("paymentPlans",draft.paymentPlans.map((x,n)=>n===index?{...x,depositPercentage:Number(e.target.value)}:x))}/></label>
      <label className="cms-field"><span>Plan status</span><span><input type="checkbox" checked={item.enabled} onChange={e=>replace("paymentPlans",draft.paymentPlans.map((x,n)=>n===index?{...x,enabled:e.target.checked}:x))}/> Available to guests</span></label>
      <div className="cms-field"><button type="button" className="btn btn-outline" disabled={draft.paymentPlans.length<=1} onClick={()=>replace("paymentPlans",draft.paymentPlans.filter((_,n)=>n!==index))}><Trash2 size={14}/>Remove plan</button></div>
     </div>)}
     <button type="button" className="btn btn-outline" disabled={draft.paymentPlans.length>=12} onClick={()=>replace("paymentPlans",[...draft.paymentPlans,{code:`custom_${Date.now().toString(36)}`,label:"New payment plan",description:"Describe the arrangement and when payment is due.",depositPercentage:0,enabled:true}])}><Plus size={15}/>Add payment plan</button>
    </fieldset>
   </>}
   {tab==="Tax settings" && <>
    <fieldset className="cms-fieldset"><legend>Invoice tax</legend>
     <div className="cms-fields">
      <label className="cms-field"><span>Tax status</span><span><input type="checkbox" checked={draft.taxSettings.enabled} onChange={e=>change("taxSettings","enabled",e.target.checked)}/> Apply tax automatically to new bills</span></label>
      <label className="cms-field">Tax rate (%)<input type="number" min="0" max="30" step="0.01" value={draft.taxSettings.ratePercent} onChange={e=>change("taxSettings","ratePercent",e.target.value===""?0:Number(e.target.value))}/></label>
     </div>
    </fieldset>
   </>}
   {tab==="Hotel details" && <fieldset className="cms-fieldset"><legend>Hotel information</legend><div className="cms-fields">{Object.entries(HOTEL_FIELDS).map(([key,label])=><label className="cms-field" key={key}>{label}{key==="story"?<textarea maxLength={6000} value={draft.hotel[key]||""} onChange={e=>change("hotel",key,e.target.value)}/>:<input type={key.toLowerCase().includes("email")?"email":"text"} maxLength={300} value={draft.hotel[key]||""} onChange={e=>change("hotel",key,e.target.value)}/>}</label>)}</div><h3>Social links</h3>{(draft.hotel.social||[]).map((social,i)=><div className="cms-fields" key={i}><label className="cms-field">Label<input value={social.label} maxLength={60} onChange={e=>change("hotel","social",draft.hotel.social.map((s,n)=>n===i?{...s,label:e.target.value}:s))}/></label><label className="cms-field">HTTPS address<input type="url" value={social.href} onChange={e=>change("hotel","social",draft.hotel.social.map((s,n)=>n===i?{...s,href:e.target.value}:s))}/><button type="button" className="btn btn-outline" onClick={()=>change("hotel","social",draft.hotel.social.filter((_,n)=>n!==i))}>Remove link</button></label></div>)}<button type="button" className="btn btn-outline" disabled={(draft.hotel.social||[]).length>=8} onClick={()=>change("hotel","social",[...(draft.hotel.social||[]),{label:"",href:""}])}><Plus size={15}/> Add social link</button></fieldset>}
   {tab==="Page copy" && <><div className="cms-fields"><label className="cms-field">Find text<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search headings, descriptions, labels…"/></label><label className="cms-field">Page<select value={group} onChange={e=>setGroup(e.target.value)}><option>All pages</option>{groups.map(g=><option key={g}>{g}</option>)}</select></label></div><p className="cms-count">{visibleFields.length} editable fields</p>{visibleFields.slice(0,search||group!=="All pages"?1000:50).map(([key,f])=><label className="cms-field" key={key}><strong>{f.group} · {f.label.slice(0,95)}</strong>{f.default.length>100?<textarea value={draft.copy[key]??f.default} maxLength={10000} onChange={e=>change("copy",key,e.target.value)}/>:<input value={draft.copy[key]??f.default} maxLength={10000} onChange={e=>change("copy",key,e.target.value)}/>}</label>)}</>}
   {tab==="Photography" && <><div className="cms-fields">{Object.entries(draft.images).map(([key,value])=><div className="cms-field" key={key}><strong>{title(key)}</strong><label>Select from Media Library<select aria-label={`Select uploaded image for ${key}`} value={media.some(m=>m.imageUrl===value)?value:""} onChange={e=>e.target.value&&change("images",key,e.target.value)}><option value="">Choose an uploaded image</option>{media.map(m=><option key={m._id} value={m.imageUrl}>{m.title}</option>)}</select></label><MediaImageField label={`${title(key)} image`} title={`${title(key)} website photograph`} category={imageCategory(key)} value={value} onChange={url=>change("images",key,url)} onUploaded={rememberUploadedMedia} required /></div>)}</div></>}
   {tab==="Gallery" && <>{draft.gallery.map((item,i)=><fieldset key={i} className="cms-fieldset"><legend>Image {i+1}</legend><div className="cms-fields"><label className="cms-field">Title<input value={item.title} required maxLength={180} onChange={e=>replace("gallery",draft.gallery.map((x,n)=>n===i?{...x,title:e.target.value}:x))}/></label><label className="cms-field">Category<select value={item.category} onChange={e=>replace("gallery",draft.gallery.map((x,n)=>n===i?{...x,category:e.target.value}:x))}>{["The House","Rooms","Dining","Gardens & Pool","Wellness","Experiences"].map(c=><option key={c}>{c}</option>)}</select></label><div className="cms-field"><label>Choose from Media Library<select aria-label={`Gallery image ${i+1} from library`} value={media.some(m=>m.imageUrl===item.src)?item.src:""} onChange={e=>e.target.value&&replace("gallery",draft.gallery.map((x,n)=>n===i?{...x,src:e.target.value}:x))}><option value="">Choose an uploaded image</option>{media.map(m=><option key={m._id} value={m.imageUrl}>{m.title}</option>)}</select></label><MediaImageField label={`Gallery image ${i+1}`} title={item.title||`Gallery image ${i+1}`} category="gallery" value={item.src} onChange={url=>replace("gallery",draft.gallery.map((x,n)=>n===i?{...x,src:url}:x))} onUploaded={rememberUploadedMedia} required /><button className="btn btn-outline" type="button" onClick={()=>replace("gallery",draft.gallery.filter((_,n)=>n!==i))}><Trash2 size={14}/>Remove image</button></div></div></fieldset>)}<button className="btn btn-outline" type="button" onClick={()=>replace("gallery",[...draft.gallery,{title:"",category:"The House",src:media[0]?.imageUrl||draft.images.lobby}])}><Plus size={15}/>Add gallery image</button></>}
   {tab==="House rules" && <>{draft.houseRules.map(([label,body],i)=><div className="cms-fields" key={i}><label className="cms-field">Heading<input value={label} maxLength={120} onChange={e=>replace("houseRules",draft.houseRules.map((x,n)=>n===i?[e.target.value,x[1]]:x))}/></label><label className="cms-field">Details<textarea value={body} maxLength={1500} onChange={e=>replace("houseRules",draft.houseRules.map((x,n)=>n===i?[x[0],e.target.value]:x))}/><button type="button" className="btn btn-outline" onClick={()=>replace("houseRules",draft.houseRules.filter((_,n)=>n!==i))}>Remove rule</button></label></div>)}<button type="button" className="btn btn-outline" onClick={()=>replace("houseRules",[...draft.houseRules,["",""]])}><Plus size={15}/>Add house rule</button></>}
   <div className="cms-savebar"><span role="status">{saving?"Publishing…":dirty?"You have unpublished changes":"All changes published"} · Version {revision}</span><div style={{display:"flex",gap:12,flexWrap:"wrap"}}><a href="/" target="_blank" rel="noopener noreferrer" className="btn btn-outline">View website <ArrowUpRight size={15}/></a><button className="btn btn-outline" type="button" disabled={!dirty||saving} onClick={discard}>Discard edits</button><button className="btn btn-gold" type="submit" disabled={!dirty||saving}><Save size={15}/>{saving?"Publishing…":"Publish changes"}</button></div></div>
  </form>
 </div>;
}
