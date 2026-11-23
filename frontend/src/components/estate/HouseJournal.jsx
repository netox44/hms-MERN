import {useCallback,useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {ArrowUpRight,ChevronLeft,ChevronRight} from "lucide-react";
import {useSiteContent} from "../../context/SiteContentContext";
export default function HouseJournal(){
 const {gallery,text}=useSiteContent();
 const rail=useRef(null);const [position,setPosition]=useState({start:true,end:false});
 const entries=gallery.slice(0,6);
 const update=useCallback(()=>{const el=rail.current;if(el)setPosition({start:el.scrollLeft<8,end:el.scrollLeft+el.clientWidth>=el.scrollWidth-8});},[]);
 useEffect(()=>{const el=rail.current;if(!el)return;const resize=new ResizeObserver(update);resize.observe(el);update();el.addEventListener("scroll",update,{passive:true});return()=>{resize.disconnect();el.removeEventListener("scroll",update);};},[update,entries.length]);
 const move=direction=>{const el=rail.current;if(!el)return;const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;el.scrollBy({left:direction*(el.querySelector('article')?.getBoundingClientRect().width+24||el.clientWidth*.8),behavior:reduced?"instant":"smooth"});};
 if(!entries.length)return null;
 return <section className="house-journal" aria-label="Discover the spaces">
  <div className="estate-container journal-heading"><div><span className="eyebrow">{text("journal.eyebrow","The house, in moments")}</span><h2>{text("journal.title","Spaces with a soul.")}</h2></div><div className="journal-controls"><button type="button" aria-label="Previous space" disabled={position.start} onClick={()=>move(-1)}><ChevronLeft size={19}/></button><button type="button" aria-label="Next space" disabled={position.end} onClick={()=>move(1)}><ChevronRight size={19}/></button></div></div>
  <div className="journal-rail" ref={rail} tabIndex={0} aria-label="Spaces gallery; use left and right arrow keys to explore" onKeyDown={e=>{if(e.target!==e.currentTarget)return;if(e.key==="ArrowRight"){e.preventDefault();move(1);}if(e.key==="ArrowLeft"){e.preventDefault();move(-1);}}}>
   {entries.map((item,i)=><article className="journal-card" key={item.src+String(i)}><Link to="/gallery" aria-label={`View ${item.title} in the gallery`}><div className="journal-image"><img src={item.src} alt={item.title} loading="lazy" decoding="async"/></div><div className="journal-caption"><small>{String(i+1).padStart(2,"0")} — {item.category}</small><h3>{item.title}</h3><ArrowUpRight size={21}/></div></Link></article>)}
  </div>
  <div className="estate-container journal-footnote"><span>{text("journal.note","An editorial collection. Explore the gallery for image details.")}</span><Link className="text-link" to="/gallery">{text("journal.action","Explore the gallery")}<ArrowUpRight size={16}/></Link></div>
 </section>;
}
