import {useEffect,useRef,useState} from 'react';
import {Bell,Menu,X,LogOut,Compass,type LucideIcon} from 'lucide-react';
import {BrandMark} from './BrandMark';

type Link = {id:string;label:string;icon:LucideIcon};
type Props = {tab:string;select:(id:any)=>void;links:Link[];onSignOut:()=>void;unread:number};
export function SquadHeader({tab,select,links,onSignOut,unread}:Props){
 const dialog=useRef<HTMLDialogElement>(null);
 const trigger=useRef<HTMLButtonElement>(null);
 const [open,setOpen]=useState(false);
 const close=()=>dialog.current?.close();
 const choose=(id:string)=>{close();select(id);navigator.vibrate?.(8);};
 useEffect(()=>{close()},[tab]);
 return <header className="squad-header sticky top-0 z-30 print:hidden">
  <div className="squad-header-inner mx-auto max-w-6xl">
   <button className="squad-brand-button" onClick={()=>select('home')} aria-label="Home"><BrandMark variant="squad" size={40}/></button>
   <div className="squad-header-actions">
    <button className="squad-icon-button" onClick={()=>{select('notifications');navigator.vibrate?.(8)}} aria-label={unread?('Notifications, '+unread+' unread'):'Notifications'} aria-current={tab==='notifications'?'page':undefined}><Bell size={23}/>{unread>0&&<span className="squad-unread-badge">{unread>99?'99+':unread}</span>}</button>
    <button ref={trigger} className="squad-icon-button" aria-label="Open menu" aria-expanded={open} aria-haspopup="dialog" onClick={()=>{dialog.current?.showModal();setOpen(true);navigator.vibrate?.(8)}}><Menu size={24}/></button>
   </div>
  </div>
  <dialog ref={dialog} className="squad-header-menu" aria-labelledby="squad-menu-title" onClose={()=>{setOpen(false);trigger.current?.focus()}} onClick={e=>{if(e.target===e.currentTarget)close()}}>
   <div className="squad-header-menu-content"><div className="squad-header-menu-top"><h2 id="squad-menu-title">Menu</h2><button autoFocus className="squad-icon-button" aria-label="Close menu" onClick={close}><X size={22}/></button></div>
    <nav aria-label="Employee modules">{[{id:'life',label:'Squad Life',icon:Compass},...links].map(({id,label,icon:Icon})=><button key={id} aria-current={tab===id?'page':undefined} onClick={()=>choose(id)}><Icon size={21}/><span>{label}</span></button>)}</nav>
    <button className="squad-signout" onClick={()=>{close();onSignOut()}}><LogOut size={21}/> Sign out</button>
   </div>
  </dialog>
 </header>;
}

export function readSeenAnnouncements(employeeId:string):string[]{
 try{const value=JSON.parse(localStorage.getItem('squad:announcements:seen:'+employeeId)||'[]');return Array.isArray(value)?value.filter(x=>typeof x==='string').slice(-1000):[]}catch{return []}
}
export function useAnnouncementBadge(employeeId:string,announcements:{id:string}[]|undefined,active:boolean){
 const [seen,setSeen]=useState(()=>readSeenAnnouncements(employeeId));
 useEffect(()=>{setSeen(readSeenAnnouncements(employeeId))},[employeeId]);
 useEffect(()=>{if(!active||!announcements?.length)return;setSeen(old=>{
  const next=[...new Set([...old,...announcements.map(a=>a.id)])].slice(-1000);
  if(next.length===old.length&&next.every((x,i)=>x===old[i]))return old;
  try{localStorage.setItem('squad:announcements:seen:'+employeeId,JSON.stringify(next))}catch{}
  return next;
 })},[active,announcements,employeeId]);
 return announcements?.filter(a=>!seen.includes(a.id)).length||0;
}
