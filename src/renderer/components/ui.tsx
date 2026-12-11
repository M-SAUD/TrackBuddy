import { useLedgerStore } from '../store';
import * as Dialog from '@radix-ui/react-dialog';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react';
import { FileText, MoreHorizontal, X } from 'lucide-react';

export function Button({ className = '', variant = 'primary', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' }) { return <button className={`button ${variant} ${className}`} {...props} />; }
export function Input(props: InputHTMLAttributes<HTMLInputElement>) { return <input className="input" {...props} />; }
export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) { return <select className="input" {...props} />; }
export function Field({ label, children }: { label: string; children: ReactNode }) { return <label className="field"><span>{label}</span>{children}</label>; }
export function Card({ children, className = '' }: { children: ReactNode; className?: string }) { return <section className={`card ${className}`}>{children}</section>; }
export function Modal({ open, onOpenChange, title, description, children }: { open: boolean; onOpenChange(value: boolean): void; title: string; description?: string; children: ReactNode }) { return <Dialog.Root open={open} onOpenChange={onOpenChange}><Dialog.Portal><Dialog.Overlay className="modal-overlay"/><Dialog.Content className="modal"><div className="modal-header"><div><Dialog.Title>{title}</Dialog.Title>{description && <Dialog.Description>{description}</Dialog.Description>}</div><Dialog.Close asChild><Button variant="ghost" aria-label="Close"><X size={18}/></Button></Dialog.Close></div>{children}</Dialog.Content></Dialog.Portal></Dialog.Root>; }
export function Empty({ title, text }: { title: string; text: string }) { return <div className="empty"><FileText className="empty-icon" aria-hidden="true" /><strong>{title}</strong><p>{text}</p></div>; }
export function formatMoney(value: string | number, currency: string, locale?: string) {
  try { return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 8 }).format(Number(value)); }
  catch { return new Intl.NumberFormat('en-LK', { style: 'currency', currency, maximumFractionDigits: 8 }).format(Number(value)); }
}
export function useWorkspaceLocale() {
  return useLedgerStore((state) => (state.workspaces.find((workspace) => workspace.id === state.workspaceId) ?? state.workspaces[0])?.locale);
}
export function Money({ value, currency, tone }: { value: string; currency: string; tone?: 'income' | 'expense' | 'transfer' | 'net' }) { const locale = useWorkspaceLocale(); const number = Number(value); return <span className={`${number < 0 ? 'negative ' : ''}money ${tone ?? ''}`}>{formatMoney(number, currency, locale)}</span>; }
export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'green' | 'amber' | 'red' | 'blue' }) { return <span className={`badge ${tone}`}>{children}</span>; }
export function ActionMenu({ label = 'Actions', children }: { label?: string; children: ReactNode }) { return <DropdownMenu.Root><DropdownMenu.Trigger asChild><Button variant="ghost" aria-label={label} className="icon-button"><MoreHorizontal size={18}/></Button></DropdownMenu.Trigger><DropdownMenu.Portal><DropdownMenu.Content className="action-menu" align="end" sideOffset={5}>{children}</DropdownMenu.Content></DropdownMenu.Portal></DropdownMenu.Root>; }
export function ActionItem({ children, onSelect, danger = false }: { children: ReactNode; onSelect(): void; danger?: boolean }) { return <DropdownMenu.Item className={`action-item ${danger ? 'danger' : ''}`} onSelect={onSelect}>{children}</DropdownMenu.Item>; }
