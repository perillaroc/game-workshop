// Run against the production dist. Keep the interruption scenario in its
// separate entry point so a child can exit mid-write in a scratch checkout.
for(const task of ['catalog','import','publication','reader','search','party','atlas',
  'budgets','bill-browser','journal-model','journal','layout']) {
  console.log('\n龙之天地 · '+task);
  await import('./azuma-'+task+'.mjs');
}
console.log('\n龙之天地 · 导入、出版核对、检索、互动、手账和布局均通过。');
