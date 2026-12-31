export const PORTAL_TABS=['home','directory','connect','feed','life','notifications','profile','documents','payslips','insurance','bank','reimbursements','leave','requests'] as const;
export type LinkedTab=typeof PORTAL_TABS[number];
export function portalLink(tab:LinkedTab,target=''){
 const params=new URLSearchParams({tab});if(target)params.set('target',target);
 return '/employee?'+params.toString();
}
export function readPortalLink(search:string){
 const params=new URLSearchParams(search),tab=params.get('tab'),target=params.get('target')||'';
 return {tab:PORTAL_TABS.includes(tab as LinkedTab)?tab as LinkedTab:'home' as const,target:/^[\w:-]{1,150}$/.test(target)?target:''};
}
export function sharedPostLink(text:string){
 // Only link an exact, app-generated internal route, never arbitrary URLs.
 const match=text.match(/(?:^|\n)(\/employee\?tab=feed&target=[\w%-]{1,150})$/);
 if(!match)return null;
 const parsed=readPortalLink(match[1].slice(match[1].indexOf('?')));
 return parsed.tab==='feed'&&parsed.target?portalLink('feed',parsed.target):null;
}
