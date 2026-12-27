// Tabs on the overview page: first the year, then the chapter.
// The last choice is remembered, so "Terug naar overzicht" opens the same chapter again.

const STORAGE_KEY = 'fysicaSimulatiesTabs';
let chosen = {};
try { chosen = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch (e) { /* storage not available: start with the first tabs */ }

// open one tab of a group and hide the panels of the others
function openTab(group, tab){
  for (const other of group.querySelectorAll('.tab')){
    const on = other === tab;
    other.setAttribute('aria-selected', on);
    document.getElementById(other.getAttribute('aria-controls')).hidden = !on;
  }
}

document.querySelectorAll('.tabs').forEach((group, i) => {
  const tabs = [...group.querySelectorAll('.tab')];
  openTab(group, tabs.find(tab => tab.id === chosen[i]) || tabs[0]);
  for (const tab of tabs) tab.addEventListener('click', () => {
    openTab(group, tab);
    chosen[i] = tab.id;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(chosen)); } catch (e) { /* not remembered, the tabs still work */ }
  });
});
