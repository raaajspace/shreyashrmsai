import {test} from 'node:test';
import assert from 'node:assert/strict';
import {portalLink,readPortalLink,sharedPostLink} from '../src/utils/squadLinks.ts';
import {requestSignal} from '../src/utils/requestTimeout.ts';

test('employee route links preserve destination and reject unknown tabs and injected targets',()=>{
 const target='9ae8e064-1ad8-47bc-8d8a-55c0ef1d479b';
 const link=portalLink('feed',target);
 assert.deepEqual(readPortalLink(link.split('?')[1]),{tab:'feed',target});
 assert.deepEqual(readPortalLink('?tab=admin&target=%3Cscript%3E'),{tab:'home',target:''});
 assert.equal(sharedPostLink('Shared a Feed post\n'+link),link);
 assert.equal(sharedPostLink('https://evil.example'+link),null);
 assert.equal(sharedPostLink('Shared a Feed post\n/employee?tab=feed&target=%3Ciframe%3E'),null);
});
test('requests preserve outer cancellation and have a bounded timeout',async()=>{
 const controller=new AbortController(),signal=requestSignal(controller.signal,1000);
 controller.abort();
 assert.equal(signal.aborted,true);
 const timed=requestSignal(undefined,5);
 await new Promise(resolve=>setTimeout(resolve,20));
 assert.equal(timed.aborted,true);
});
