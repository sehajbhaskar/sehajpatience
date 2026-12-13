import { queryOptions } from '@tanstack/react-query';
import { getDemoBatches } from './pharmacy.functions';
export const demoOptions=queryOptions({queryKey:['demo-batches'],queryFn:()=>getDemoBatches(),staleTime:60000});
export const pageHead=(title:string)=>({meta:[{title:`${title} · MediFlow`},{name:'description',content:'A clear, connected workspace for pharmacy stock, expiry tracking, and safe dispensing.'},{property:'og:title',content:`${title} · MediFlow`},{property:'og:description',content:'Clinical pharmacy inventory and batch-level dispensing.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]});
