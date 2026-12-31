import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {commitHostedWorkspace,fetchHostedWorkspace,VersionChanged,type HostedWorkspace} from '../utils/hostedWorkspace';
import {equalJson,mergeWorkspace,WorkspaceConflict,type WorkspaceData} from '../utils/workspaceMerge';
import type {PermissionKey} from '../types/employee';

export function useHostedSync(initial:HostedWorkspace,local:WorkspaceData,apply:(value:WorkspaceData)=>void,permissions:PermissionKey[]|null){
 const baseline=useRef(initial),latest=useRef(local),applyRef=useRef(apply),running=useRef(false),alive=useRef(true),blocked=useRef(false);
 const [status,setStatus]=useState<'synced'|'pending'|'saving'|'offline'|'conflict'>('synced');
 const [message,setMessage]=useState(''),[lastSaved,setLastSaved]=useState(initial.updatedAt);
 const timer=useRef<number|undefined>(undefined);
 const runRef=useRef<()=>Promise<boolean>>(async()=>true);
 const schedule=(delay=300)=>{window.clearTimeout(timer.current);timer.current=window.setTimeout(()=>void runRef.current(),delay);};
 function showConflict(error:WorkspaceConflict){blocked.current=true;setStatus('conflict');setMessage(error.message+' Pending changes have been retained in this tab.');}
 async function sync():Promise<boolean>{
  if(!alive.current||running.current||blocked.current)return false;
  running.current=true;
  try{
   for(let attempt=0;attempt<4;attempt++){
    const previous=baseline.current;
    const remote=await fetchHostedWorkspace(previous);
    if(!alive.current)return false;
    // Include changes made during the fetch, not only those at request start.
    const submitted=latest.current;
    if(remote===previous&&equalJson(previous.data,submitted)){setStatus('synced');setMessage('');return true;}
    const desired=mergeWorkspace(previous.data,submitted,remote.data);
    let committed=remote;
    if(!equalJson(remote.data,desired)){
     setStatus('saving');
     try{committed=await commitHostedWorkspace(remote,desired,permissions);}
     catch(error){if(error instanceof VersionChanged)continue;throw error;}
    }
    if(!alive.current)return false;
    const next=mergeWorkspace(submitted,latest.current,committed.data);
    baseline.current=committed;
    const changed=!equalJson(next,latest.current);
    latest.current=next;
    if(changed)applyRef.current(next);
    setLastSaved(committed.updatedAt);
    setMessage('');
    const pending=!equalJson(next,committed.data);
    setStatus(pending?'pending':'synced');
    if(pending)schedule(0);
    return !pending;
   }
   throw Error('Workspace is busy; retrying automatically.');
  }catch(error){
   if(!alive.current)return false;
   if(error instanceof WorkspaceConflict)showConflict(error);
   else {setStatus('offline');setMessage(error instanceof Error?error.message:'Database unavailable. Changes are pending.');}
   return false;
  }finally{running.current=false;}
 }
 useLayoutEffect(()=>{
  applyRef.current=apply;runRef.current=sync;
  if(latest.current!==local&&!equalJson(latest.current,local)){
   latest.current=local;
   if(!blocked.current&&!equalJson(baseline.current.data,local)){setStatus(s=>s==='saving'?s:'pending');schedule();}
  }else latest.current=local;
 });
 useEffect(()=>{
  alive.current=true;
  const poll=()=>{if(!blocked.current&&!document.hidden)void runRef.current();};
  const unload=(event:BeforeUnloadEvent)=>{if(!equalJson(baseline.current.data,latest.current)||running.current&&blocked.current){event.preventDefault();event.returnValue='';}};
  const interval=window.setInterval(poll,5000);
  document.addEventListener('visibilitychange',poll);window.addEventListener('focus',poll);window.addEventListener('online',poll);window.addEventListener('beforeunload',unload);
  return()=>{alive.current=false;clearInterval(interval);clearTimeout(timer.current);document.removeEventListener('visibilitychange',poll);window.removeEventListener('focus',poll);window.removeEventListener('online',poll);window.removeEventListener('beforeunload',unload);};
 },[]);
 const discardPending=async()=>{
  if(running.current)return;
  running.current=true;
  try{const w=await fetchHostedWorkspace();if(!alive.current)return;baseline.current=w;latest.current=w.data;blocked.current=false;applyRef.current(w.data);setLastSaved(w.updatedAt);setStatus('synced');setMessage('');}
  catch(e){setMessage((e as Error).message);}
  finally{running.current=false;}
 };
 const flush=async()=>{
  for(let i=0;i<40;i++){if(blocked.current)return false;if(!running.current){if(equalJson(baseline.current.data,latest.current))return true;return runRef.current();}await new Promise(r=>setTimeout(r,125));}
  return false;
 };
 const hasPending=useMemo(()=>!equalJson(baseline.current.data,local),[local,status,lastSaved]);
 return {status,message,lastSaved,retry:()=>void runRef.current(),discardPending,flush,hasPending};
}
