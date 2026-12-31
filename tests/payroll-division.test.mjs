import {test} from 'node:test';
import assert from 'node:assert/strict';
import {divideGross,withGross,choosePf,editPf,editEarnings,isPfEnabled,isManualPf,importedPf,grossOf} from '../src/utils/payrollDivision.ts';
import {parseCsvToStagedRows,buildActiveEmployeeFromImport} from '../src/utils/bulkImportUtils.ts';
import {buildInitialPayrollRow,computePayrollRowTotals,parseSalaryFileCsv,buildSalarySheetTemplateCsv} from '../src/utils/salarySheetUtils.ts';
import {calculateSalaryBreakdown} from '../src/utils/hrms.ts';
import {blankEmployee} from '../src/utils/roleScope.ts';

const policy={salaryBasicPercent:50,salaryHraPercent:40,pfCalculation:'basic-capped',pfRatePercent:12,pfWageCeiling:15000,defaultEmployeePf:1800,defaultEmployerPf:1800,defaultPt:200};
const cfg={...blankEmployee().salaryConfig,...divideGross(30000),workingDays:31,lopDays:0};
const pick=v=>[v.basicSalary,v.hra,v.otherAllowances];
const employee=(salaryConfig=cfg)=>({...blankEmployee(),id:'example',squadId:'TEST-1',firstName:'Sample',lastName:'Employee',status:'Active',joiningDate:'2025-01-01',salaryConfig});

test('gross uses the same configurable split with exact integer totals',()=>{
 assert.deepEqual(pick(divideGross(30000)),[15000,12000,3000]);
 for(const n of [0,1,3,17,10001,33001,99999])assert.equal(grossOf(divideGross(n)),n);
 assert.deepEqual(pick(divideGross(10000,{salaryBasicPercent:45,salaryHraPercent:25})),[4500,2500,3000]);
 assert.deepEqual(pick(withGross(cfg,33000,policy)),[16500,13200,3300]);
 assert.equal(editEarnings(cfg,'hra',10000,policy).grossSalary,28000);
});

test('PF applicability and manual or policy contributions are independent of gross split',()=>{
 const on=choosePf(cfg,true,policy);
 assert.equal(on.employeePf,1800);assert.equal(on.employerPf,1800);
 const lower=withGross(on,20000,policy);
 assert.equal(lower.employeePf,1200);assert.equal(lower.employerPf,1200);
 const no=choosePf(lower,false,policy);
 assert.deepEqual([no.pfEnabled,no.employeePf,no.employerPf],[false,0,0]);
 assert.equal(withGross(no,80000,policy).employeePf,0);
 assert.equal(choosePf(cfg,true,{...policy,pfCalculation:'basic-uncapped'}).employeePf,1800);
 assert.equal(choosePf(withGross(cfg,40000),true,{...policy,pfCalculation:'basic-uncapped'}).employeePf,2400);
 assert.equal(choosePf(cfg,true,{...policy,pfCalculation:'fixed',defaultEmployeePf:900}).employeePf,900);
 assert.equal(choosePf(cfg,true,{...policy,pfCalculation:'manual'}).employeePf,0);
 assert.equal(withGross(editPf(on,'employeePf',2160),40000,policy).employeePf,2160);
});

test('legacy contributions and custom salary splits remain untouched until explicitly edited',()=>{
 const old={...cfg,basicSalary:13500,hra:7500,otherAllowances:9000,employeePf:2160,employerPf:1000};
 const saved=structuredClone(old);
 assert.equal(isPfEnabled(old),true);assert.equal(isManualPf(old),true);
 assert.deepEqual(pick(buildInitialPayrollRow(employee(old),'2026-12',31)),[13500,7500,9000]);
 assert.equal(withGross(old,40000,policy).employeePf,2160);
 assert.equal(importedPf(old,undefined,0,undefined,policy).employerPf,1000);
 assert.deepEqual(old,saved);
 assert.equal(calculateSalaryBreakdown({...old,pfEnabled:false},0).totalDeductions,0);
 assert.equal(calculateSalaryBreakdown({...old,pfEnabled:false},0).ctcMonthly,30000);
});

test('bulk imports calculate gross-only and support PF choices without invented salaries',()=>{
 const data=parseCsvToStagedRows('First Name,Gross Salary,Basic Salary,HRA,DA,PF Applicable (Yes/No),Employee PF,Employer PF\nA,30000,,,,Yes,,\nB,30000,,,,No,1000,1000\nC,30000,15000,9000,6000,,2160,2160\nD,,,,,,,',31,[],[],policy).rows.map(r=>r.data);
 assert.deepEqual(pick(data[0]),[15000,12000,3000]);
 assert.equal(data[0].employeePf,1800);
 assert.deepEqual([data[1].pfEnabled,data[1].employeePf,data[1].employerPf],[false,0,0]);
 assert.deepEqual(pick(data[2]),[15000,9000,6000]);
 assert.equal(data[2].employeePf,2160);
 assert.deepEqual([data[3].grossSalary,data[3].employeePf,data[3].pt],[0,0,0]);
 const published=buildActiveEmployeeFromImport(data[1],'TEST-2',[],'Test Admin');
 assert.equal(published.salaryConfig.pfEnabled,false);
 assert.equal(published.salaryConfig.grossSalary,30000);
});

test('monthly payroll import supports gross change, PF choice, and separate additions',()=>{
 const emp=employee(choosePf(cfg,true,policy));const saved=structuredClone(emp);
 const csv='Squad ID,Gross Salary,PF Applicable (Yes/No),Bonus / Additions\nTEST-1,20000,Yes,500';
 const row=parseSalaryFileCsv(csv,[emp],'2026-12',31,policy).updates.example;
 assert.deepEqual(pick(row),[10000,8000,2000]);assert.equal(row.employeePf,1200);
 assert.equal(computePayrollRowTotals(row).grossSalary,20500);
 const off=parseSalaryFileCsv('Squad ID,Gross Salary,PF Applicable\nTEST-1,20000,No',[emp],'2026-12',31,policy).updates.example;
 assert.equal(off.employeePf,0);assert.equal(off.employerPf,0);
 assert.equal(computePayrollRowTotals(off).netSalary,20000);
 const template=buildSalarySheetTemplateCsv([emp],'2026-12',31);
 const roundtrip=parseSalaryFileCsv(template,[emp],'2026-12',31,policy).updates.example;
 assert.deepEqual(pick(roundtrip),pick(emp.salaryConfig));
 assert.equal(roundtrip.employeePf,emp.salaryConfig.employeePf);
 assert.deepEqual(emp,saved);
});

test('current default uses Basic + Other (DA) wages and the configured cap, PT follows salary slabs',async()=>{
 const {defaultPt,applyPtPolicy,editPt}=await import('../src/utils/payrollDivision.ts');
 const blank=blankEmployee().salaryConfig;
 const fresh=withGross(blank,33000);
 assert.deepEqual(pick(fresh),[16500,13200,3300]);
 assert.equal(fresh.pt,200);
 const on=choosePf(fresh,true);
 assert.equal(on.employeePf,2376);assert.equal(on.employerPf,2376);
 assert.equal(calculateSalaryBreakdown(on,0).netSalary,30424);
 assert.equal(withGross(on,50000).employeePf,3000);
 assert.equal(withGross(on,50000,{pfCalculation:'basic-da-uncapped'}).employeePf,3600);
 assert.equal(choosePf(fresh,true,{pfCalculation:'fixed',defaultEmployeePf:2160,defaultEmployerPf:2160}).employeePf,2160);
 assert.deepEqual([0,15000,15001,20000,20001].map(n=>defaultPt(n)),[0,0,150,150,200]);
 assert.equal(withGross(editPt(fresh,0),50000).pt,0);
 assert.equal(applyPtPolicy(editPt(fresh,0)).pt,200);
 assert.equal(calculateSalaryBreakdown(choosePf(fresh,false),0).netSalary,32800);
});
test('optional TDS is present only for positive deductions and blank input is not a stored-data rewrite',async()=>{
 const {payslipDeductionLines}=await import('../src/utils/payslipUtils.ts');
 const {blankZero}=await import('../src/utils/numberInput.ts');
 const base={employeePf:2376,pt:200,tds:0,lopDeduction:0,advanceDeduction:0,customDeductions:[]};
 assert.deepEqual(payslipDeductionLines(base).map(r=>r.label),['Provident Fund','PT']);
 assert.deepEqual(payslipDeductionLines({...base,tds:1500}).map(r=>r.label),['Provident Fund','PT','TDS']);
 assert.equal(base.tds,0);
 for(const v of [0,'0','0.00',''])assert.equal(blankZero(v),'');
 for(const v of [150,'150',-5,'2.5'])assert.equal(blankZero(v),v);
});
test('CSV salary import auto-computes current deductions and a blank TDS column clears that month only',()=>{
 const fresh=choosePf(withGross(blankEmployee().salaryConfig,33000),true);
 const emp=employee({...fresh,tds:1000});
 const saved=structuredClone(emp);
 const result=parseSalaryFileCsv('Squad ID,Gross Salary,PF Applicable,TDS\nTEST-1,35000,Yes,',[emp],'2026-12',31).updates.example;
 assert.equal(result.employeePf,2520);
 assert.equal(result.pt,200);
 assert.equal(result.tds,0);
 assert.equal(computePayrollRowTotals(result).netSalary,32280);
 assert.deepEqual(emp,saved);
 const template=buildSalarySheetTemplateCsv([emp],'2026-12',31);
 assert.match(template,/1000/);
 const roundtrip=parseSalaryFileCsv(template,[emp],'2026-12',31).updates.example;
 assert.equal(roundtrip.tds,1000);
});
