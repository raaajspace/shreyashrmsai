export const PORTAL_TABS=['home','directory','feed','notifications','profile','documents','payslips','insurance','bank','reimbursements','leave','requests','rewards','speak-up','dna','careers'] as const;
export type LinkedTab=typeof PORTAL_TABS[number];
export function portalLink(tab:LinkedTab,target=''){
 const params=new URLSearchParams({tab});if(target)params.set('target',target);
 return '/employee?'+params.toString();
}
export function readPortalLink(search:string){
 const params=new URLSearchParams(search),tab=params.get('tab'),target=params.get('target')||'';
 if(tab==='life')return {tab:'home' as const,target:''};
 if(tab==='connect')return {tab:'directory' as const,target:/^[\w:-]{1,150}$/.test(target)?target:''};
 return {tab:PORTAL_TABS.includes(tab as LinkedTab)?tab as LinkedTab:'home' as const,target:/^[\w:-]{1,150}$/.test(target)?target:''};
}
