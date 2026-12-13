// The map and the manuscript share stable check IDs. The journal can load or
// replace the active slot without dispatching a change for each box.
let bound=false;
const marked=new Set<string>();
export const isMarked=(tag:string)=>marked.has(tag);
export const allMarked=()=>[...marked];

export function refreshChecks() {
  for(const el of document.querySelectorAll<HTMLInputElement>('input[data-check]')) {
    el.checked=isMarked(el.dataset.check!);
  }
  dispatchEvent(new Event('az:checks'));
}
export function loadChecks(tags:string[]) {
  marked.clear();
  for (const tag of tags) marked.add(tag);
  refreshChecks();
}
export function bindChecks() {
  if(bound)return;
  bound=true;
  document.addEventListener('change',event=>{
    const el=event.target;
    if(!(el instanceof HTMLInputElement) || !el.dataset.check)return;
    if(el.checked)marked.add(el.dataset.check);
    else marked.delete(el.dataset.check);
    dispatchEvent(new Event('az:changed'));
    refreshChecks();
  });
}
