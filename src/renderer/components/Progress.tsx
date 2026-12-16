import { useEffect, useState } from 'react';
import { Buddy } from './Buddy';
import { Button, Card } from './ui';

const items = { setup: 'Visor', backup: 'Glasses', report: 'Bow tie' } as const;
type Achievement = keyof typeof items;
export type Accessory = typeof items[Achievement] | 'None';
const key = (id: string) => 'tillgrove:pip:' + id;
function progress(id: string) {
  let data: Record<string,unknown> | undefined;
  try { data = JSON.parse(localStorage.getItem(key(id)) || '{}'); } catch { /* Local preferences are optional. */ }
  const unlocked: Accessory[] = ['None'];
  // A saved onboarding selection confirms setup on older installs.
  let setup = false;
  try { setup = !!localStorage.getItem('trackbuddy:setup:' + id); } catch { /* optional */ }
  if (data?.setup === true || setup) unlocked.push(items.setup);
  if (data?.backup === true) unlocked.push(items.backup);
  if (data?.report === true) unlocked.push(items.report);
  const equipped: Accessory = unlocked.find(item => item === data?.equipped) ?? 'None';
  return { unlocked, equipped, hidden: data?.hidden === true };
}
function update(id: string, change: Partial<Record<Achievement,boolean>> & {equipped?: Accessory; hidden?:boolean}) {
  const {unlocked, equipped, hidden} = progress(id);
  try {
    localStorage.setItem(key(id), JSON.stringify({ setup: unlocked.includes('Visor'), backup: unlocked.includes('Glasses'),
      report: unlocked.includes('Bow tie'), equipped, hidden, ...change }));
    window.dispatchEvent(new Event('pip-change'));
    return true;
  } catch { return false; }
}
export function award(id: string, achievement: Achievement) {
  const item = items[achievement], state = progress(id);
  if (state.unlocked.includes(item)) return;
  if (update(id, { [achievement]: true }) && !state.hidden) {
    window.dispatchEvent(new CustomEvent('trackbuddy-celebration', { detail: 'Pip unlocked a new accessory! ' + item + ' is available in Settings.' }));
  }
}
export function usePip(id: string) {
  const [,refresh] = useState(0);
  useEffect(() => {
    const handle = () => refresh(n => n+1);
    window.addEventListener('pip-change',handle);
    return () => window.removeEventListener('pip-change',handle);
  }, []);
  return progress(id);
}
export function PipPanel({id, settings=false}: {id:string; settings?:boolean}) {
  const {unlocked, equipped, hidden} = usePip(id);
  const [failed,setFailed] = useState(false);
  if (hidden && !settings) return null;
  return <Card className="pip-panel">
    <div className="pip-heading"><Buddy expression="cheerful" accessory={equipped} />
      <div><h2>Pip · Level {unlocked.length}</h2>
      <progress aria-label="Pip level" value={unlocked.length} max={4}/>
      <p>{!unlocked.includes('Visor') ? 'Finish setup to unlock a visor.' : !unlocked.includes('Glasses') ? 'Create a local backup to unlock glasses.' : !unlocked.includes('Bow tie') ? 'Export a report to unlock a bow tie.' : 'You’ve unlocked all three accessories.'}</p></div>
    </div>
    {settings && <>
      <div className="pip-options">{unlocked.map(item => <Button key={item} variant={equipped===item?'primary':'secondary'} aria-pressed={equipped===item} onClick={()=>setFailed(!update(id,{equipped:item}))}>{item}</Button>)}</div>
      <label><input type="checkbox" checked={!hidden} onChange={e=>setFailed(!update(id,{hidden:!e.target.checked}))}/> Show progress, streaks and celebrations</label>
      {failed && <p role="alert">Could not save this preference on this device.</p>}
    </>}
  </Card>;
}
