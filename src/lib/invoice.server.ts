import { GatewayError, streamResponse } from '@lovable.dev/ai-gateway';
import { CATEGORIES, normalizeScannedItem, type ScannedItem } from './pharmacy';

export type ScanResult = { ok: true; items: ScannedItem[] } | { ok: false; error: string };

const nullable = (type: string) => ({ type: [type, 'null'] });
const schema = {
  type: 'object',
  additionalProperties: false,
  required: ['supplier', 'items'],
  properties: {
    supplier: nullable('string'),
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'generic_name', 'category', 'batch_number', 'quantity', 'purchase_price', 'mrp', 'expiry_date'],
        properties: {
          name: { type: 'string' },
          generic_name: nullable('string'),
          category: { type: 'string', enum: [...CATEGORIES] },
          batch_number: nullable('string'),
          quantity: nullable('integer'),
          purchase_price: nullable('number'),
          mrp: nullable('number'),
          expiry_date: nullable('string'),
        },
      },
    },
  },
};

const instructions = `You read photos of pharmacy purchase invoices, delivery challans and medicine packaging for a hospital pharmacy in India.
Return every medicine line you can read (at most 25). Copy values exactly as printed; never guess a value that is not visible — use null instead.
- supplier: the seller / distributor named on the document.
- name: brand name with strength, e.g. "Dolo 650 mg". generic_name: the salt / generic name if printed or unmistakable from the brand, else null.
- category: the best fit from the allowed list; use "Other" when unsure.
- quantity: units billed as a whole number (ignore free-quantity columns).
- purchase_price: rate per unit paid to the supplier, in INR. mrp: MRP per unit, in INR.
- expiry_date: as YYYY-MM-DD. When only month and year are printed (e.g. 08/27), use the last day of that month.
If the image is not an invoice or medicine label, return an empty items list.`;

/** Reads one invoice image (data URL) and returns cleaned line items. */
export async function readInvoice(image: string): Promise<ScanResult> {
  try {
    const stream = await streamResponse({
      model: 'openai/gpt-6-astra',
      instructions,
      input: [
        {
          role: 'user',
          content: [
            { type: 'input_text', text: 'Extract the medicine lines from this document.' },
            { type: 'input_image', image_url: image, detail: 'high' },
          ],
        },
      ],
      text: { format: { type: 'json_schema', name: 'invoice_scan', schema, strict: true } },
    });
    let text = '';
    for await (const event of stream) {
      if (event.type === 'response.output_text.delta') text += event.delta;
    }
    const parsed = JSON.parse(text) as { supplier?: unknown; items?: unknown };
    const items = (Array.isArray(parsed.items) ? parsed.items : [])
      .map((item) => normalizeScannedItem(item, parsed.supplier))
      .filter((item): item is ScannedItem => item !== null)
      .slice(0, 25);
    if (items.length === 0) return { ok: false, error: 'No medicine details could be read from this image. Try a sharper, well-lit photo of the invoice.' };
    return { ok: true, items };
  } catch (error) {
    if (error instanceof GatewayError) {
      console.error('[invoice-scan]', JSON.stringify(error.toJSON()));
      if (error.code === 'payment_required') return { ok: false, error: 'Scanning is paused because the workspace has run out of AI credits. Enter the details manually for now.' };
      if (error.code === 'rate_limited') return { ok: false, error: 'The scanner is busy right now. Wait a moment, then scan again.' };
    } else console.error('[invoice-scan]', error);
    return { ok: false, error: 'The invoice could not be read. Check the image and try again, or enter the details manually.' };
  }
}
