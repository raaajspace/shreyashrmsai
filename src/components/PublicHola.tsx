import {useEffect,useState} from 'react';
import type {InviteRecord} from '../types/employee';
import {HolaOnboarding} from './HolaOnboarding';
import {holaRequest} from '../utils/holaApi';

export function PublicHola(){
 const preview=window.location.pathname==='/hola/preview';
 const token=window.location.hash.slice(1)||new URLSearchParams(window.location.search).get('hola')||'';
 const [invite,setInvite]=useState<InviteRecord|null>(null),[error,setError]=useState('');
 useEffect(()=>{let live=true;holaRequest<{invite:InviteRecord}>('lookup',{token}).then(r=>{if(live)setInvite(r.invite)}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[token]);
 if(!invite)return <main className="flex min-h-screen items-center justify-center bg-[#f4f4f4] p-6"><div className="max-w-md rounded-3xl bg-white p-8 text-center"><h1 className="text-2xl font-medium">{error?'Invitation unavailable':'Loading your invitation…'}</h1>{error&&<p className="mt-3 text-sm">{error}</p>}</div></main>;
 return <HolaOnboarding invite={invite} onSubmit={async payload=>{if(!preview)await holaRequest('submit',{...payload,inviteToken:token,acknowledged:true});}}/>;
}
