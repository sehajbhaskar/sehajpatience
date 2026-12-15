<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Pharmacy architecture
- Keep pharmacy domain rules and validation in `src/lib/pharmacy.ts`; deterministic helpers are tested independently of views.
- Read-only synthetic demo data loads via a public server function and Query; private inventory uses the generated browser client and owner-scoped RLS.
- Keep the single staff session subscription in the workspace shell; clear private Query data before sign-out to prevent disclosure.
- Dispensing must call the atomic, idempotent `dispense_stock` SQL function so stock and receipts stay consistent under concurrency.
- Pharmacy navigation uses individual TanStack file routes and shared layout in the root; filters and table search live in URL search state.
- Invoice scanning runs in `src/lib/invoice.server.ts` behind the auth-protected `scanInvoice` server function; scanned values only prefill the form and still pass `stockSchema` on save, so AI output is never written to stock unreviewed.
