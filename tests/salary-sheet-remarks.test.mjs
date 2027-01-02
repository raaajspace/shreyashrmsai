import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatSalarySheetRemarks, getEmployeeSheetRemark, restoreSalarySheetRemarks,
  salarySheetRemarksScope, snapshotSalarySheetRemarks,
} from '../src/utils/salarySheetRemarks.ts';

test('draft remarks are month-specific and finalized runs have independent scopes', () => {
  assert.equal(salarySheetRemarksScope(undefined, '2027-01'), 'draft:2027-01');
  assert.notEqual(salarySheetRemarksScope(undefined, '2027-01'), salarySheetRemarksScope(undefined, '2027-02'));
  assert.equal(salarySheetRemarksScope('run-1', '2027-01'), salarySheetRemarksScope('run-1', '2027-02'));
  assert.notEqual(salarySheetRemarksScope('run-1', '2027-01'), salarySheetRemarksScope('run-2', '2027-01'));
  assert.notEqual(salarySheetRemarksScope('run-1', '2027-01'), salarySheetRemarksScope(undefined, '2027-01'));
});

test('saved sheets preserve remarks only for selected employees', () => {
  const notes = { a: 'Check increment\nManagement review', b: 'Other employee', c: '  ' };
  assert.deepEqual(snapshotSalarySheetRemarks(notes, ['a', 'c', 'missing']), { a: notes.a });
  assert.deepEqual(snapshotSalarySheetRemarks(undefined, ['a']), {});
});

test('reloading a saved sheet restores its notes and clears missing notes only for selected employees', () => {
  const previous = { a: 'Old', b: 'Keep me', c: 'Clear me' };
  assert.deepEqual(restoreSalarySheetRemarks(previous, { a: 'New' }, ['a', 'c']), { a: 'New', b: 'Keep me' });
  assert.deepEqual(restoreSalarySheetRemarks(previous, undefined, ['a']), { b: 'Keep me', c: 'Clear me' });
  assert.equal(getEmployeeSheetRemark(undefined, 'missing'), '');
  assert.equal(getEmployeeSheetRemark({}, 'constructor'), '');
});

test('print and CSV retain both automatic and multiline manual remarks', () => {
  assert.equal(formatSalarySheetRemarks('UTR123', 'Approved\nReview next month'), 'UTR123\nApproved\nReview next month');
  assert.equal(formatSalarySheetRemarks('Adv. Held', '  '), 'Adv. Held');
  assert.equal(formatSalarySheetRemarks('', 'Manual note'), 'Manual note');
  assert.equal(formatSalarySheetRemarks('', ''), '');
});
