import { describe,expect,it } from 'vitest';
import { availableBatches,daysRemaining,expiryStatus,filterBatches,stockSchema,validateDispense,csvText,normalizeScannedItem,type Batch } from '@/lib/pharmacy';
const today=new Date('2026-12-13T12:00:00Z');
const batch:Batch={id:'1',name:'Dolo 650 mg',generic_name:'Paracetamol',category:'Analgesics',batch_number:'DOL-2408',supplier:'Micro Labs',quantity:20,purchase_price:2,mrp:3,expiry_date:'2027-01-12',rack:'B-02',low_threshold:30};
describe('Pharmacy inventory rules',()=>{
 it('marks expired batches red',()=>expect(expiryStatus('2026-12-12',today)).toBe('Expired'));
 it('marks 30 days critical and 31 days amber',()=>{expect(expiryStatus('2027-01-12',today)).toBe('Critical');expect(expiryStatus('2027-01-13',today)).toBe('Near expiry');});
 it('marks 90 days amber and 91 days safe',()=>{expect(expiryStatus('2027-03-13',today)).toBe('Near expiry');expect(expiryStatus('2027-03-14',today)).toBe('Safe');});
 it('defaults to FEFO and excludes expired or empty batches',()=>{expect(availableBatches([{...batch,id:'later',expiry_date:'2027-02-01'},batch,{...batch,id:'expired',expiry_date:'2026-12-12'},{...batch,id:'empty',quantity:0}],today).map(b=>b.id)).toEqual(['1','later']);});
 it('searches by brand generic batch and rack',()=>{for(const q of ['dolo','PARACETAMOL','DOL-2408','b-02'])expect(filterBatches([batch],q,'all',today)).toHaveLength(1);expect(filterBatches([batch],'cef','all',today)).toHaveLength(0);});
 it('flags stock at or below reorder level including zero',()=>{expect(filterBatches([batch,{...batch,id:'2',quantity:31},{...batch,id:'3',quantity:0}],'','low-stock',today).map(b=>b.id)).toEqual(['1','3']);});
 it('prevents dispensing expired stock',()=>expect(validateDispense({...batch,expiry_date:'2026-12-12'},1,today)).toBe('Expired batches cannot be dispensed.'));
 it('prevents negative fractional and excessive dispensing',()=>{for(const n of [0,-1,1.5,21])expect(validateDispense(batch,n,today)).not.toBeNull();expect(validateDispense(batch,20,today)).toBeNull();});
 it('validates quantity price and required stock fields',()=>{const input={...batch,expiry_date:'2099-01-01'};expect(stockSchema.safeParse(input).success).toBe(true);expect(stockSchema.safeParse({...input,quantity:0}).success).toBe(false);expect(stockSchema.safeParse({...input,mrp:-1}).success).toBe(false);expect(stockSchema.safeParse({...input,batch_number:''}).success).toBe(false);});
 it('escapes audit CSV values and spreadsheet formulas',()=>{expect(csvText(['Medicine'],[['=cmd'],['a,b"c']])).toBe('\ufeff"Medicine"\r\n"\'=cmd"\r\n"a,b""c"');});
 it('keeps only usable values from a scanned invoice line',()=>{expect(normalizeScannedItem({name:'  Dolo  650 mg ',generic_name:'Paracetamol',category:'Analgesics',batch_number:'DOL-2510',quantity:200,purchase_price:1.456,mrp:2.1,expiry_date:'2027-08-31'},'Micro Labs')).toEqual({name:'Dolo 650 mg',generic_name:'Paracetamol',category:'Analgesics',batch_number:'DOL-2510',supplier:'Micro Labs',quantity:200,purchase_price:1.46,mrp:2.1,expiry_date:'2027-08-31'});});
 it('blanks unreadable scanned values instead of guessing',()=>{expect(normalizeScannedItem({name:'Ceftriaxone 1 g',generic_name:null,category:'Vitamins',batch_number:null,quantity:-5,purchase_price:-1,mrp:null,expiry_date:'08/27'})).toEqual({name:'Ceftriaxone 1 g',generic_name:'',category:'Other',batch_number:'',supplier:'',quantity:null,purchase_price:null,mrp:null,expiry_date:null});expect(normalizeScannedItem({name:' '})).toBeNull();});
});
