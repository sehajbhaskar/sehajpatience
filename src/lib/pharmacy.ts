import { z } from 'zod';
import type { Database } from '@/integrations/supabase/types';
export type Batch = Database['public']['Tables']['demo_batches']['Row'];
export type Receipt = Database['public']['Tables']['dispenses']['Row'];
export function daysRemaining(date: string, today = new Date()) { return Math.round((Date.parse(date + 'T00:00:00Z') - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / 86400000); }
export function expiryStatus(date: string, today = new Date()) { const days = daysRemaining(date, today); return days < 0 ? 'Expired' : days <= 30 ? 'Critical' : days <= 90 ? 'Near expiry' : 'Safe'; }
export function fefo(batches: Batch[]) { return [...batches].sort((a,b) => a.expiry_date.localeCompare(b.expiry_date) || a.name.localeCompare(b.name)); }
export function availableBatches(batches: Batch[], today = new Date()) { return fefo(batches.filter(b => b.quantity > 0 && daysRemaining(b.expiry_date,today) >= 0)); }
export function matchesBatch(b: Batch, q: string) { return [b.name,b.generic_name,b.batch_number,b.rack].some(v => v.toLowerCase().includes(q.trim().toLowerCase())); }
export function filterBatches(batches: Batch[], q: string, filter: string, today = new Date()) { return fefo(batches.filter(b => matchesBatch(b,q) && (filter === 'in-stock' ? b.quantity > 0 && daysRemaining(b.expiry_date,today)>=0 : filter === 'low-stock' ? b.quantity <= b.low_threshold : filter === 'near-expiry' ? daysRemaining(b.expiry_date,today)<=90 : true))); }
export const stockSchema = z.object({ name:z.string().trim().min(1).max(120), generic_name:z.string().trim().min(1).max(160), category:z.string().trim().min(1).max(60), batch_number:z.string().trim().min(1).max(60), supplier:z.string().trim().min(1).max(120), quantity:z.coerce.number().int().positive().max(1000000), purchase_price:z.coerce.number().nonnegative().max(1000000), mrp:z.coerce.number().nonnegative().max(1000000), expiry_date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(d=>!Number.isNaN(Date.parse(d)), 'Enter a valid expiry date').refine(d=>daysRemaining(d)>=0,'Cannot receive an expired batch'), rack:z.string().trim().min(1).max(60), low_threshold:z.coerce.number().int().nonnegative().max(1000000) });
export function validateDispense(batch: Batch | undefined, quantity: number, today=new Date()) { if(!batch) return 'Select an available batch.'; if(daysRemaining(batch.expiry_date,today)<0) return 'Expired batches cannot be dispensed.'; if(!Number.isInteger(quantity)||quantity<=0) return 'Enter a positive whole-number quantity.'; if(quantity>batch.quantity) return 'Quantity exceeds available stock.'; return null; }
export const money = (v:number) => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(v);
export const shortDate = (s:string) => new Date(s+'T00:00:00').toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'});
export function csvText(headers: string[], rows: unknown[][]) { const escape=(v:unknown) => { let s=String(v??''); if(/^[=+@\-\t\r]/.test(s)) s="'"+s; return '"'+s.replaceAll('"','""')+'"'; }; return '\ufeff'+[headers,...rows].map(r=>r.map(escape).join(',')).join('\r\n'); }
export function exportCsv(name:string, headers:string[], rows:unknown[][]) { const url=URL.createObjectURL(new Blob([csvText(headers,rows)],{type:'text/csv;charset=utf-8'})); const a=document.createElement('a'); a.href=url;a.download=name+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000); }
export function exportBatches(batches:Batch[]) { exportCsv('mediflow-inventory',['Medicine','Generic / Salt','Category','Batch','Supplier','Quantity','Purchase price (INR)','MRP (INR)','Expiry','Days remaining','Rack','Status'],batches.map(b=>[b.name,b.generic_name,b.category,b.batch_number,b.supplier,b.quantity,b.purchase_price,b.mrp,b.expiry_date,daysRemaining(b.expiry_date),b.rack,expiryStatus(b.expiry_date)])); }

export const CATEGORIES = ['Antibiotics','Analgesics','IV Fluids','Emergency','Gastrointestinal','Cardiovascular','Antidiabetics','Other'] as const;
export type ScannedItem = { name:string; generic_name:string; category:string; batch_number:string; supplier:string; quantity:number|null; purchase_price:number|null; mrp:number|null; expiry_date:string|null };
/** Cleans one invoice line read by the scanner so only values the stock form can accept are prefilled. */
export function normalizeScannedItem(raw: unknown, supplier: unknown = ''): ScannedItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');
  const amount = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1000000 ? Math.round(v * 100) / 100 : null);
  const name = text(r['name'], 120);
  if (!name) return null;
  const qty = r['quantity'];
  const date = text(r['expiry_date'], 10);
  const category = text(r['category'], 60);
  return {
    name,
    generic_name: text(r['generic_name'], 160),
    category: (CATEGORIES as readonly string[]).includes(category) ? category : 'Other',
    batch_number: text(r['batch_number'], 60),
    supplier: text(r['supplier'], 120) || text(supplier, 120),
    quantity: typeof qty === 'number' && Number.isInteger(qty) && qty > 0 && qty <= 1000000 ? qty : null,
    purchase_price: amount(r['purchase_price']),
    mrp: amount(r['mrp']),
    expiry_date: /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) ? date : null,
  };
}
