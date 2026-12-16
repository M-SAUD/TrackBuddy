import { useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, SlidersHorizontal } from 'lucide-react';
import { Button, Modal } from './ui';

const labels = {
  flow:'Cash flow', invoices:'Overdue invoices', bills:'Upcoming bills', balance:'Included balance',
  trend:'Income and spending', expensesPie:'Spending by category', recent:'Recent entries', due:'Outstanding documents',
  income:'Income', expenses:'Expenses', recurring:'Recurring', budgets:'Budget alerts',
  incomePie:'Income by category', progress:'Pip and streaks'
};
type Widget = keyof typeof labels;
const all = Object.keys(labels) as Widget[];
type Layout = {order:Widget[]; hidden:Widget[]};
const compact = new Set<Widget>(['flow','invoices','bills','balance','income','expenses','recurring','budgets']);
export function defaultLayout(business:boolean): Layout {
  const first: Widget[] = business ? [] : ['balance','income','expenses','budgets'];
  return {order:[...first,...all.filter(id=>!first.includes(id))],hidden:business?[]:['flow','invoices','bills','due']};
}
export function loadLayout(key:string,business:boolean):Layout {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || 'null');
    if (Array.isArray(stored?.order) && Array.isArray(stored.hidden)) {
      const order = new Set<Widget>(stored.order.filter((x:Widget)=>all.includes(x)));
      return {order:[...new Set([...order,...all])], hidden:all.filter(id=>stored.hidden.includes(id))};
    }
  } catch { /* Fall back to a usable dashboard. */ }
  return defaultLayout(business);
}
export function DashboardLayout({id,business,toolbar,widgets}:{
  id:string;business:boolean;toolbar:ReactNode;widgets:Record<Widget,ReactNode>;
}) {
  const key = 'tillgrove:layout:' + id;
  const [layout,setLayout] = useState(()=>loadLayout(key,business));
  const [draft,setDraft] = useState(layout);
  const [open,setOpen] = useState(false);
  const [error,setError] = useState('');
  function move(index:number,delta:number){
    const order = [...draft.order];
    order.splice(index+delta,0,...order.splice(index,1));
    setDraft({...draft,order});
  }
  function save(){
    try { localStorage.setItem(key,JSON.stringify(draft)); }
    catch { setError('Could not save this layout on this device.'); return; }
    setLayout(draft); setOpen(false);
  }
  return <>
    <div className="overview-title"><h1>Overview</h1>
      <Button variant="secondary" onClick={()=>{setDraft(layout);setError('');setOpen(true)}}><SlidersHorizontal/> Customize dashboard</Button>
    </div>
    {toolbar}
    <Modal title="Customize dashboard" description="Choose what appears in this workspace. Move cards up or down to change their order." open={open} onOpenChange={setOpen}>
      <div className="widget-list">{draft.order.map((widget,i)=><div key={widget}>
        <label><input type="checkbox" checked={!draft.hidden.includes(widget)} onChange={e=>setDraft({...draft,hidden:e.target.checked?draft.hidden.filter(x=>x!==widget):[...draft.hidden,widget]})}/>{labels[widget]}</label>
        {([-1,1] as const).map(delta=><Button key={delta} variant="ghost" disabled={!draft.order[i+delta]} aria-label={'Move '+labels[widget]+(delta<0?' up':' down')} onClick={()=>move(i,delta)}>{delta<0?<ArrowUp/>:<ArrowDown/>}</Button>)}
      </div>)}</div>
      {error && <p role="alert">{error}</p>}
      <div className="modal-actions"><Button variant="secondary" onClick={()=>setDraft(defaultLayout(business))}>Reset to defaults</Button><Button onClick={save}>Save layout</Button></div>
    </Modal>
    <div className="widget-grid">{layout.order.map(widget=>!layout.hidden.includes(widget) && widgets[widget] &&
      <div key={widget} data-widget={widget} className={compact.has(widget)?'compact-widget':'wide-widget'}>{widgets[widget]}</div>)}</div>
  </>;
}
