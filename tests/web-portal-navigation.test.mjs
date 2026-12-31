import {test} from 'node:test';
import assert from 'node:assert/strict';
import {portalLink,readPortalLink} from '../src/utils/squadLinks.ts';
import {requestSignal} from '../src/utils/requestTimeout.ts';

test('employee route links preserve destination and reject unknown tabs and injected targets',()=>{
 const target='9ae8e064-1ad8-47bc-8d8a-55c0ef1d479b';
 const link=portalLink('feed',target);
 assert.deepEqual(readPortalLink(link.split('?')[1]),{tab:'feed',target});
 assert.deepEqual(readPortalLink('?tab=admin&target=%3Cscript%3E'),{tab:'home',target:''});
 assert.deepEqual(readPortalLink('?tab=connect&target=employee-1'),{tab:'directory',target:'employee-1'});
 assert.deepEqual(readPortalLink('?tab=life&target=old-req'),{tab:'home',target:''});
});
test('requests preserve outer cancellation and have a bounded timeout',async()=>{
 const controller=new AbortController(),signal=requestSignal(controller.signal,1000);
 controller.abort();
 assert.equal(signal.aborted,true);
 const timed=requestSignal(undefined,5);
 await new Promise(resolve=>setTimeout(resolve,20));
 assert.equal(timed.aborted,true);
});
