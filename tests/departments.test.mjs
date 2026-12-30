import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolveDepartments,departmentOptions,departmentFilterNames,isAssignableDepartment,validateDepartmentUpdate,renameAssignedDepartments,renameStagedDepartments} from '../src/utils/departments.ts';
import {applyScopedPatch,projectWorkspace,createScopedPatch,ScopeViolation,blankEmployee} from '../src/utils/roleScope.ts';
import {parsePermissions,ROLE_PERMISSION_GROUPS} from '../src/utils/rolePermissions.ts';
import {parseCsvToStagedRows,buildSampleTemplateCsv} from '../src/utils/bulkImportUtils.ts';

const entities=[{id:'one',name:'Example One'},{id:'two',name:'Example Two'}];
const sales={id:'sales',name:'Sales',entityId:null,headEmployeeId:null,active:true};
const design={id:'design',name:'Design',entityId:'one',headEmployeeId:null,active:true};
const retired={id:'retired',name:'Archived Team',entityId:null,headEmployeeId:null,active:false};
const current=[sales,design,retired];
const employee={...blankEmployee(),id:'worker',firstName:'Example',department:'Sales',entity:'Example One',status:'Active',salaryConfig:{baseSalary:10},aadharNumber:'private-test-value'};
const staged=[{id:'staged',status:'pending',data:{department:'Sales'}}];

test('migration retains existing teams and an intentionally empty configuration',()=>{
 const migrated=resolveDepartments(undefined,[employee,{id:'old',department:'Custom Team'}]);
 assert.equal(migrated.length,2);
 assert.ok(migrated.some(d=>d.name==='Custom Team'));
 assert.deepEqual(resolveDepartments([], [employee]),[]);
});
test('entity-scoped and inactive teams affect new assignments and not historical visibility',()=>{
 assert.deepEqual(departmentOptions(current,entities,'Example Two'),['Sales']);
 assert.equal(isAssignableDepartment(current,entities,'Example One','Design'),true);
 assert.equal(isAssignableDepartment(current,entities,'Example Two','Design'),false);
 assert.equal(isAssignableDepartment(current,entities,'Example One','Archived Team'),false);
 assert.deepEqual(departmentFilterNames(current,entities,[{id:'past',entity:'Example One',department:'Archived Team'}],'Example One'),['Sales','Design','Archived Team']);
});
test('department validation protects assigned and pending records, names, entity scope and heads',()=>{
 assert.throws(()=>validateDepartmentUpdate(current,[design,retired],[employee],entities),/in use/);
 assert.throws(()=>validateDepartmentUpdate(current,[design,retired],[],entities,staged),/in use/);
 assert.throws(()=>validateDepartmentUpdate(current,[sales,{...design,name:'SALES'}],[],entities),/unique/);
 assert.throws(()=>validateDepartmentUpdate(current,[{...sales,entityId:'two'},design,retired],[employee],entities),/Reassign/);
 assert.throws(()=>validateDepartmentUpdate(current,[{...sales,headEmployeeId:'other'},design,retired],[employee],entities),/active member/);
 assert.equal(validateDepartmentUpdate(current,[{...sales,headEmployeeId:'worker'},design,retired],[employee],entities)[0].headEmployeeId,'worker');
});
test('renaming updates current assignments and unsent import entries but not historical records',()=>{
 const next=[{...sales,name:'Business Development'},design,retired];
 const historical={...employee,designationRevisions:[{newDepartment:'Sales'}]};
 assert.equal(renameAssignedDepartments([historical],current,next)[0].department,'Business Development');
 assert.equal(renameAssignedDepartments([historical],current,next)[0].designationRevisions[0].newDepartment,'Sales');
 assert.equal(renameStagedDepartments(staged,current,next)[0].data.department,'Business Development');
 assert.equal(renameStagedDepartments([{...staged[0],status:'sent'}],current,next)[0].data.department,'Sales');
});
test('scoped department management preserves confidential fields and rejects unauthorized settings edits',()=>{
 const data={entities,departments:current,employees:[employee],stagedImports:staged};
 const p=['settings.departments'];
 assert.deepEqual(parsePermissions(p),p);
 assert.ok(ROLE_PERMISSION_GROUPS.some(g=>g.items.some(i=>i.key==='settings.departments')));
 const before=projectWorkspace(data,p);
 assert.equal(before.employees[0].salaryConfig,undefined);
 assert.equal(before.employees[0].aadharNumber,undefined);
 const next=[{...sales,name:'Business Development'},design,retired];
 const after={...before,departments:next,employees:renameAssignedDepartments(before.employees,current,next)};
 const patch=createScopedPatch(before,after,p);
 assert.deepEqual(patch.employees,[]);
 assert.throws(()=>applyScopedPatch(data,patch,['squad.view']),ScopeViolation);
 const saved=applyScopedPatch(data,patch,p);
 assert.equal(saved.employees[0].department,'Business Development');
 assert.equal(saved.employees[0].aadharNumber,'private-test-value');
 assert.deepEqual(saved.employees[0].salaryConfig,{baseSalary:10});
 assert.equal(saved.stagedImports[0].data.department,'Business Development');
 assert.throws(()=>applyScopedPatch(data,{modules:{},employees:[{id:'worker',fields:{department:'Archived Team'}}],deletedDraftIds:[]},['squad.edit']),ScopeViolation);
 assert.equal(applyScopedPatch(data,{modules:{},employees:[{id:'worker',fields:{department:'Design'}}],deletedDraftIds:[]},['squad.edit']).employees[0].department,'Design');
});
test('CSV import recognizes configured teams and does not silently assign unknown or inactive names',()=>{
 const csv='First Name,Last Name,Entity,Department\nSample,One,Example One,design\nSample,Two,Example Two,Design\nSample,Three,Example One,Archived Team\nSample,Four,Example One,Unknown';
 const {rows,error}=parseCsvToStagedRows(csv,30,current,entities);
 assert.equal(error,undefined);
 assert.deepEqual(rows.map(r=>r.data.department),['Design','','','']);
 assert.ok(buildSampleTemplateCsv(true,current,entities).includes('example.test'));
});
