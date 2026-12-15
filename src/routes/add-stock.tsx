import { createFileRoute } from '@tanstack/react-router';
import { useRef, useState, type DragEvent, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { Plus, ShieldCheck, Check, Pill, ArrowRight, Sparkles, ScanLine, Camera, Upload, RotateCcw, CircleAlert } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { demoOptions, pageHead } from '@/lib/pharmacy-query';
import { CATEGORIES, stockSchema, shortDate, money, type ScannedItem } from '@/lib/pharmacy';
import { scanInvoice } from '@/lib/invoice.functions';
import { useInventory, useStaff, DemoNotice, InventoryState } from '@/components/pharmacy/workspace';
import { PageTitle, RouteError, RouteMissing } from '@/components/pharmacy/common';

export const Route = createFileRoute('/add-stock')({
  validateSearch: z.object({ medicine: z.string().optional() }),
  loader: ({ context }) => context.queryClient.ensureQueryData(demoOptions),
  head: () => pageHead('Add Stock'),
  component: AddStock,
  errorComponent: RouteError,
  notFoundComponent: RouteMissing,
});

/** Shrinks a photo in the browser so uploads stay small while text stays readable. */
async function toScanImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no canvas');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.85);
}

function AddStock() {
  const inv = useInventory();
  const staff = useStaff();
  const qc = useQueryClient();
  const { medicine = '' } = Route.useSearch();
  const [selected, setSelected] = useState(medicine);
  const [mode, setMode] = useState(medicine ? 'existing' : 'new');
  const [error, setError] = useState('');
  const [formKey, setFormKey] = useState(0);
  const [preview, setPreview] = useState('');
  const [items, setItems] = useState<ScannedItem[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [added, setAdded] = useState<number[]>([]);
  const [scanError, setScanError] = useState('');
  const [dragging, setDragging] = useState(false);
  const uploadRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const fill = picked === null ? undefined : items[picked];
  const base = inv.batches.find((b) => b.name === selected);
  const known = fill ? inv.batches.find((b) => b.name.toLowerCase() === fill.name.toLowerCase()) : undefined;
  const unique = [...new Map(inv.batches.map((b) => [b.name, b])).values()];
  const existing = mode === 'existing';
  const auto = (v: unknown) => (fill && v !== null && v !== '' ? 'autofilled' : undefined);

  const scanFn = useServerFn(scanInvoice);
  const scan = useMutation({
    mutationFn: async (file: File) => {
      if (!file.type.startsWith('image/')) throw new Error('Choose a photo or image of the invoice (JPG, PNG or WebP).');
      let image: string;
      try { image = await toScanImage(file); } catch { throw new Error('This image could not be opened. Try a JPG or PNG photo.'); }
      setPreview(image);
      const result = await scanFn({ data: { image } });
      if (!result.ok) throw new Error(result.error);
      return result.items;
    },
    onMutate: () => { setScanError(''); setItems([]); setPicked(null); setAdded([]); },
    onSuccess: (found) => {
      setItems(found);
      apply(0);
      toast.success(found.length === 1 ? 'Invoice read. Review the details below.' : `${found.length} medicines found. Pick one to fill the form.`);
    },
    onError: (e) => setScanError(e.message),
  });

  function apply(index: number) { setPicked(index); setMode('new'); setSelected(''); setError(''); setFormKey((k) => k + 1); }
  function startScan(file: File | undefined) { if (!file) return; if (!staff.user) { staff.signIn(); return; } scan.mutate(file); }
  function open(ref: typeof uploadRef) { if (!staff.user) { staff.signIn(); return; } ref.current?.click(); }
  function drop(e: DragEvent) { e.preventDefault(); setDragging(false); startScan(e.dataTransfer.files[0]); }
  function resetScan() { setPreview(''); setItems([]); setPicked(null); setAdded([]); setScanError(''); setFormKey((k) => k + 1); }

  const save = useMutation({
    mutationFn: async (data: z.infer<typeof stockSchema>) => {
      const { error } = await supabase.from('inventory_batches').insert(data);
      if (error) {
        if (error.code === '23505') throw new Error('This batch number already exists. Use a new batch number.');
        throw new Error('Stock could not be saved. Please check your connection and try again.');
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['private-inventory'] });
      toast.success('Stock received and added to your inventory.');
      setError('');
      if (picked !== null) {
        const done = [...added, picked];
        setAdded(done);
        const next = items.findIndex((_, i) => !done.includes(i));
        setPicked(next === -1 ? null : next);
      }
      setFormKey((k) => k + 1);
    },
    onError: (e) => setError(e.message),
  });
  const samples = useMutation({
    mutationFn: async () => { const { error } = await supabase.rpc('load_sample_stock'); if (error) throw new Error('Sample stock could not be added. Try again.'); },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['private-inventory'] }); toast.success('18 sample batches added to your private workspace.'); },
    onError: (e) => toast.error(e.message),
  });

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    if (!staff.user) { staff.signIn(); return; }
    const result = stockSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!result.success) { setError(result.error.issues[0]?.message ?? 'Please check the stock details.'); return; }
    save.mutate(result.data);
  }

  const missing = fill ? [!fill.batch_number && 'batch number', fill.quantity === null && 'quantity', !fill.expiry_date && 'expiry date', fill.purchase_price === null && 'purchase price', fill.mrp === null && 'MRP'].filter(Boolean) : [];

  return <>
    <PageTitle title="Add Stock" description="Scan a supplier invoice to fill in the batch details, then review and save." actions={false} />
    <DemoNotice />
    {inv.loading || inv.error ? <InventoryState /> : <div className="form-layout">
      <section className="panel stock-form-panel">
        <div className="panel-heading">
          <div className="panel-title"><span className="heading-icon blue"><ScanLine size={19} /></span><div><h2>Scan Invoice</h2><p>Upload or photograph an invoice — details are filled in for you to check.</p></div></div>
          <span className="required-note">* Required fields</span>
        </div>

        <div className="scanner">
          <input ref={uploadRef} type="file" accept="image/*" hidden aria-label="Upload invoice image" onChange={(e) => { startScan(e.target.files?.[0]); e.target.value = ''; }} />
          <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden aria-label="Take invoice photo" onChange={(e) => { startScan(e.target.files?.[0]); e.target.value = ''; }} />
          {!preview ? <div className={`scan-drop ${dragging ? 'dragging' : ''}`} onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={drop}>
            <span className="scan-drop-icon"><ScanLine size={26} /></span>
            <h3>Drop an invoice image here</h3>
            <p>Supplier invoice, delivery challan or a clear photo of the medicine label. JPG, PNG or WebP.</p>
            <div className="scan-actions">
              <button type="button" className="btn primary" onClick={() => open(uploadRef)}><Upload size={15} /> Upload Invoice</button>
              <button type="button" className="btn secondary" onClick={() => open(cameraRef)}><Camera size={15} /> Take Photo</button>
            </div>
            {scanError && <p className="form-error" role="alert">{scanError}</p>}
          </div> : <div className="scan-result">
            <div className={`scan-preview ${scan.isPending ? 'scanning' : ''}`}><img src={preview} alt="Scanned invoice" /><i /></div>
            <div className="scan-body" aria-live="polite">
              {scan.isPending && <><h3>Reading invoice…</h3><p>Finding medicine names, batch numbers, quantities, prices and expiry dates. This usually takes a few seconds.</p></>}
              {scanError && <><h3 className="scan-failed"><CircleAlert size={15} /> Scan unsuccessful</h3><p role="alert">{scanError}</p></>}
              {items.length > 0 && <>
                <h3>{items.length === 1 ? '1 medicine found' : `${items.length} medicines found`}</h3>
                <p>{items.length > 1 ? 'Select a line to fill the form. Save each one as its own batch.' : 'The form below has been filled in. Check it against the packaging.'}</p>
                <ul className="scan-items">{items.map((item, i) => <li key={i}><button type="button" className={picked === i ? 'selected' : ''} disabled={added.includes(i)} onClick={() => apply(i)}>
                  <span><strong>{item.name}</strong><small>{[item.batch_number && `Batch ${item.batch_number}`, item.quantity !== null && `${item.quantity} units`, item.mrp !== null && `MRP ${money(item.mrp)}`].filter(Boolean).join(' · ') || 'Details need review'}</small></span>
                  {added.includes(i) ? <em><Check size={12} /> Saved</em> : picked === i ? <em>In form</em> : <ArrowRight size={14} />}
                </button></li>)}</ul>
              </>}
              {!scan.isPending && <button type="button" className="scan-again" onClick={resetScan}><RotateCcw size={13} /> Scan another invoice</button>}
            </div>
          </div>}
        </div>

        <div className="form-tabs">
          <button type="button" className={!existing ? 'selected' : ''} onClick={() => { setMode('new'); setSelected(''); }}><Plus size={15} /> New Medicine</button>
          <button type="button" className={existing ? 'selected' : ''} onClick={() => { setMode('existing'); setPicked(null); }}><Pill size={15} /> Add Batch to Existing Medicine</button>
        </div>
        {existing && <div className="existing-selector"><label htmlFor="existing-medicine">Select existing medicine</label><select id="existing-medicine" value={selected} onChange={(e) => setSelected(e.target.value)}><option value="">Choose a medicine…</option>{unique.map((b) => <option key={b.id} value={b.name}>{b.name} — {b.generic_name}</option>)}</select><small>Medicine name, generic name, and category will be filled automatically.</small></div>}
        {fill && <div className="autofill-note"><Sparkles size={14} /><span><b>Filled from your invoice.</b> Highlighted fields were read from the image{missing.length > 0 ? `; ${missing.join(', ')} could not be read and ${missing.length > 1 ? 'need' : 'needs'} entering` : ''}. Rack location is always yours to set.</span></div>}

        <form ref={formRef} key={`${mode}-${selected}-${formKey}`} onSubmit={submit} className="stock-form">
          <h3><span>01</span> Medicine Details</h3>
          <div className="form-grid">
            <label>Medicine Name *<input name="name" required maxLength={120} placeholder="e.g. Dolo 650 mg" className={auto(fill?.name)} defaultValue={fill?.name ?? (existing ? base?.name ?? '' : '')} readOnly={existing && !!base} /></label>
            <label>Generic / Salt Name *<input name="generic_name" required maxLength={160} placeholder="e.g. Paracetamol" className={auto(fill?.generic_name)} defaultValue={fill?.generic_name ?? (existing ? base?.generic_name ?? '' : '')} readOnly={existing && !!base} /></label>
            <label>Category *<select name="category" required className={auto(fill?.category)} defaultValue={fill?.category ?? base?.category ?? 'Antibiotics'}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label>Supplier Name *<input name="supplier" required maxLength={120} placeholder="e.g. Medline Healthcare" className={auto(fill?.supplier)} defaultValue={fill?.supplier ?? base?.supplier ?? ''} /></label>
          </div>
          <h3><span>02</span> Batch & Stock Details</h3>
          <div className="form-grid">
            <label>Batch Number *<input name="batch_number" required maxLength={60} placeholder="e.g. DOL-2510" className={auto(fill?.batch_number)} defaultValue={fill?.batch_number ?? ''} /></label>
            <label>Shelf / Rack Location *<input name="rack" required maxLength={60} placeholder="e.g. B-02" defaultValue={known?.rack ?? base?.rack ?? ''} /></label>
            <label>Quantity Added *<div className="input-suffix"><input name="quantity" type="number" required min={1} max={1000000} step={1} placeholder="0" className={auto(fill?.quantity)} defaultValue={fill?.quantity ?? undefined} /><span>units</span></div></label>
            <label>Expiry Date *<input name="expiry_date" type="date" required min={new Date().toLocaleDateString('en-CA')} className={auto(fill?.expiry_date)} defaultValue={fill?.expiry_date ?? undefined} /></label>
            <label>Purchase Price *<div className="input-prefix"><span>₹</span><input name="purchase_price" type="number" required min={0} max={1000000} step="0.01" placeholder="0.00" className={auto(fill?.purchase_price)} defaultValue={fill?.purchase_price ?? base?.purchase_price} /></div><small>Per unit</small></label>
            <label>MRP *<div className="input-prefix"><span>₹</span><input name="mrp" type="number" required min={0} max={1000000} step="0.01" placeholder="0.00" className={auto(fill?.mrp)} defaultValue={fill?.mrp ?? base?.mrp} /></div><small>Per unit · used for dispensing value</small></label>
            <label>Low Stock Reorder Level<div className="input-suffix"><input name="low_threshold" type="number" required min={0} max={1000000} step={1} defaultValue={known?.low_threshold ?? base?.low_threshold ?? 30} /><span>units</span></div><small>Alert when stock is at or below this level</small></label>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="form-footer"><span><ShieldCheck size={15} /> Stored securely in your workspace</span><button className="btn primary" disabled={save.isPending || (existing && !base)} type="submit"><Plus size={16} />{save.isPending ? 'Saving stock…' : 'Save Stock'}</button></div>
        </form>
      </section>

      <aside className="form-aside">
        <section className="panel"><span className="aside-icon"><ScanLine size={25} /></span><h2>Scan, check, save.</h2><p>The scanner reads the invoice for you. A quick check keeps stock accurate.</p><ul className="checklist"><li><Check /> Lay the invoice flat in good light.</li><li><Check /> Match the batch number to the packaging.</li><li><Check /> Confirm the expiry date before accepting.</li><li><Check /> Assign a rack for quick retrieval.</li></ul></section>
        {staff.user && inv.batches.length === 0 && <section className="panel sample-import"><Sparkles size={23} /><h3>Try a complete workflow</h3><p>Add the 18 sample medicine batches to your private inventory to test receiving and dispensing. You can also start with your real stock instead.</p><button className="btn secondary" disabled={samples.isPending} onClick={() => samples.mutate()}>{samples.isPending ? 'Adding samples…' : 'Load Sample Inventory'}<ArrowRight size={14} /></button></section>}
        {base && <section className="panel"><h3>Current medicine</h3><p>{base.name}</p><dl><div><dt>Total stock</dt><dd>{inv.batches.filter((b) => b.name === base.name).reduce((s, b) => s + b.quantity, 0)} units</dd></div><div><dt>Existing batches</dt><dd>{inv.batches.filter((b) => b.name === base.name).length}</dd></div><div><dt>Earliest expiry</dt><dd>{shortDate(base.expiry_date)}</dd></div></dl></section>}
      </aside>
    </div>}
  </>;
}
