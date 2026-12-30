/**
 * Prints a single rendered PayslipDocument cleanly onto a single A4 page
 * without printing the background dashboard, modals, or extra blank pages.
 */
export function printSinglePayslip(): void {
  const source = document.querySelector<HTMLElement>('.payslip-print-root');
  if (!source) {
    window.print();
    return;
  }

  const existing = document.getElementById('payslip-print-stage');
  if (existing) existing.remove();

  const stage = document.createElement('div');
  stage.id = 'payslip-print-stage';
  stage.appendChild(source.cloneNode(true));
  document.body.appendChild(stage);
  document.body.classList.add('printing-single-payslip');

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    document.body.classList.remove('printing-single-payslip');
    stage.remove();
    window.removeEventListener('afterprint', cleanup);
  };

  window.addEventListener('afterprint', cleanup);
  // Allow cloned images/styles to settle for one frame before print dialog
  requestAnimationFrame(() => {
    window.print();
    window.setTimeout(cleanup, 1200);
  });
}
