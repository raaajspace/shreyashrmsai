import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applyAdvanceRecovery,rollbackAdvanceRecovery,recoverySummary,recordManualRecovery,validateRecoveryChanges} from '../src/utils/advanceRecovery.ts';
const advance=(id,recoveredAmount=0)=>({id,amount:10000,monthlyDeduction:1000,recoveredAmount,dateTime:'2026-11-30T12:00:00Z',active:true});
const slip=(id,advanceDeduction=1000)=>({id,month:'December 2026',generatedAt:'2026-12-30T12:00:00Z',status:'Paid',advanceDeduction});
test('existing ₹1000 recovery remains untouched; historically matched or unallocated, never fabricated',()=>{
 const a=advance('a',1000),p=slip('p');
 const employee={salaryAdvances:[a],payslips:[p]};
 const before=structuredClone(employee);
 assert.equal(recoverySummary(employee,a).inferred[0].payslipId,'p');
 assert.equal(recoverySummary(employee,a).unallocated,0);
 assert.deepEqual(employee,before);
 assert.equal(recoverySummary({...employee,salaryAdvances:[a,advance('b')]},a).unallocated,1000);
 assert.deepEqual(applyAdvanceRecovery(employee,p),employee.salaryAdvances);
});
test('new recoveries allocate precisely, preserve historical balances, are idempotent, and reverse exactly',()=>{
 const a={...advance('a',9500),active:true},b=advance('b',1000),p=slip('new',1500);
 const before={salaryAdvances:[a,b],payslips:[]};
 const updated=applyAdvanceRecovery(before,p);
 assert.equal(updated[0].recoveredAmount,10000);assert.equal(updated[0].active,false);
 assert.equal(updated[1].recoveredAmount,2000);
 assert.equal(updated[0].recoveryHistory[0].amount,500);
 assert.equal(updated[1].recoveryHistory[0].amount,1000);
 const next={salaryAdvances:updated,payslips:[p]};
 assert.deepEqual(applyAdvanceRecovery(next,p),updated);
 const reversed=rollbackAdvanceRecovery(next,p,'2026-12-31T00:00:00Z');
 assert.equal(reversed[0].recoveredAmount,9500);assert.equal(reversed[1].recoveredAmount,1000);
 assert.ok(reversed[0].recoveryHistory[0].reversedAt);
 assert.deepEqual(rollbackAdvanceRecovery({...next,salaryAdvances:reversed},p,'2026-12-31T01:00:00Z'),reversed);
 assert.throws(()=>applyAdvanceRecovery(before,slip('too-much',999999)),/available balance/);
});
test('reversal of ambiguous legacy recovery is blocked, and manual repayments do not rewrite prior payroll',()=>{
 const a=advance('a',1000),b=advance('b',1000),p=slip('legacy');
 assert.throws(()=>rollbackAdvanceRecovery({salaryAdvances:[a,b],payslips:[p]},p,'2026-12-31'),/safely attributed/);
 const entry={id:'manual1',kind:'manual',amount:500,date:'2026-12-31T00:00:00Z',reference:'Test receipt'};
 const updated=recordManualRecovery(a,entry);
 assert.equal(updated.recoveredAmount,1500);assert.equal(updated.recoveryHistory[0].reference,'Test receipt');
 assert.equal(recordManualRecovery(updated,entry),updated);assert.equal(a.recoveredAmount,1000);
 assert.throws(()=>recordManualRecovery(updated,{...entry,id:'manual2',amount:99999}),/valid repayment/);
});

test('server rejects merged duplicate monthly payslips and inconsistent balance without modifying existing history',()=>{
 const a=advance('a',1000),p=slip('p'),q={...slip('q'),month:'January 2027'};
 const original={salaryAdvances:[a],payslips:[p]};
 const next={salaryAdvances:applyAdvanceRecovery(original,q),payslips:[q,p]};
 assert.doesNotThrow(()=>validateRecoveryChanges(original,next));
 assert.throws(()=>validateRecoveryChanges(next,{...next,payslips:[{...q,id:'q2'},...next.payslips]}),/already exists/);
 const additional={...slip('r'),month:'February 2027'};
 const merged={salaryAdvances:[{...next.salaryAdvances[0],recoveryHistory:[...next.salaryAdvances[0].recoveryHistory,{id:'payroll:r',kind:'payroll',payslipId:'r',amount:1000,date:additional.generatedAt,month:additional.month}]}],payslips:[additional,...next.payslips]};
 assert.throws(()=>validateRecoveryChanges(next,merged),/balance do not agree/);
 assert.equal(a.recoveredAmount,1000);
});
