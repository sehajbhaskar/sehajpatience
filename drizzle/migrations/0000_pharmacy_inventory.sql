CREATE TABLE public.demo_batches (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, generic_name text NOT NULL, category text NOT NULL, batch_number text NOT NULL, supplier text NOT NULL, quantity integer NOT NULL CHECK(quantity>=0), purchase_price numeric(10,2) NOT NULL CHECK(purchase_price>=0), mrp numeric(10,2) NOT NULL CHECK(mrp>=0), expiry_date date NOT NULL, rack text NOT NULL, low_threshold integer NOT NULL DEFAULT 30);
GRANT SELECT ON public.demo_batches TO anon, authenticated; GRANT ALL ON public.demo_batches TO service_role;
ALTER TABLE public.demo_batches ENABLE ROW LEVEL SECURITY;
CREATE POLICY demo_read ON public.demo_batches FOR SELECT TO anon, authenticated USING(true);
INSERT INTO public.demo_batches(name,generic_name,category,batch_number,supplier,quantity,purchase_price,mrp,expiry_date,rack) VALUES
('Augmentin 625 mg','Amoxicillin + Clavulanic Acid','Antibiotics','AUG-2401','Medline Healthcare',18,14.5,22,current_date+18,'A-01'),
('Dolo 650 mg','Paracetamol','Analgesics','DOL-2408','Micro Labs',420,1.4,2.5,current_date+420,'B-02'),
('Ceftriaxone 1 g','Ceftriaxone','Antibiotics','CEF-2403','Cipla Distributors',24,38,65,current_date+42,'A-03'),
('Normal Saline 500 ml','Sodium Chloride 0.9%','IV Fluids','NS-2412','Baxter Healthcare',160,22,35,current_date+240,'C-01'),
('Adrenaline 1 mg/ml','Epinephrine','Emergency','ADR-2402','Neon Laboratories',8,9,18,current_date+12,'E-01'),
('Pantop 40 mg','Pantoprazole','Gastrointestinal','PAN-2406','Aristo Pharma',280,3,7,current_date+360,'B-04'),
('Ringer Lactate 500 ml','Ringer Lactate','IV Fluids','RL-2409','Baxter Healthcare',96,26,42,current_date+180,'C-02'),
('Azithral 500 mg','Azithromycin','Antibiotics','AZI-2404','Alembic Pharma',60,12,24,current_date+65,'A-02'),
('Lasix 20 mg/2 ml','Furosemide','Cardiovascular','LAS-2405','Sanofi Healthcare',12,7,15,current_date+25,'D-02'),
('Atropine 0.6 mg/ml','Atropine Sulphate','Emergency','ATR-2401','Neon Laboratories',16,5,12,current_date-8,'E-02'),
('Brufen 400 mg','Ibuprofen','Analgesics','BRU-2410','Abbott India',200,1.8,4,current_date+310,'B-01'),
('Ondem 4 mg','Ondansetron','Gastrointestinal','OND-2407','Alkem Laboratories',88,4,9,current_date+88,'B-05'),
('Dextrose 5% 500 ml','Dextrose','IV Fluids','DEX-2411','Baxter Healthcare',120,24,38,current_date+210,'C-03'),
('Hydrocortisone 100 mg','Hydrocortisone','Emergency','HYC-2403','Neon Laboratories',45,25,48,current_date+150,'E-03'),
('Metformin 500 mg','Metformin','Antidiabetics','MET-2409','USV Healthcare',320,1,3,current_date+500,'D-03'),
('Amikacin 500 mg','Amikacin','Antibiotics','AMI-2402','Cipla Distributors',0,42,75,current_date+55,'A-04'),
('Tramadol 50 mg','Tramadol','Analgesics','TRA-2404','Sun Pharma',28,5,12,current_date+120,'B-03'),
('Heparin 5000 IU/ml','Heparin Sodium','Cardiovascular','HEP-2405','Gland Pharma',52,85,140,current_date+275,'D-01');
CREATE TABLE public.inventory_batches (LIKE public.demo_batches INCLUDING DEFAULTS INCLUDING CONSTRAINTS INCLUDING INDEXES, owner_id uuid NOT NULL DEFAULT auth.uid(), created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(owner_id,batch_number));
CREATE INDEX inventory_owner_expiry ON public.inventory_batches(owner_id,expiry_date);
GRANT SELECT,INSERT,UPDATE ON public.inventory_batches TO authenticated; GRANT ALL ON public.inventory_batches TO service_role;
ALTER TABLE public.inventory_batches ENABLE ROW LEVEL SECURITY;
CREATE POLICY stock_read ON public.inventory_batches FOR SELECT TO authenticated USING(owner_id=(select auth.uid()));
CREATE POLICY stock_add ON public.inventory_batches FOR INSERT TO authenticated WITH CHECK(owner_id=(select auth.uid()));
CREATE POLICY stock_update ON public.inventory_batches FOR UPDATE TO authenticated USING(owner_id=(select auth.uid())) WITH CHECK(owner_id=(select auth.uid()));
CREATE TABLE public.dispenses (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_id uuid NOT NULL DEFAULT auth.uid(), batch_id uuid NOT NULL REFERENCES public.inventory_batches(id), medicine_name text NOT NULL, batch_number text NOT NULL, quantity integer NOT NULL CHECK(quantity>0), unit_price numeric(10,2) NOT NULL, total numeric(10,2) NOT NULL, reference text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), request_id uuid NOT NULL UNIQUE);
CREATE INDEX dispenses_owner_date ON public.dispenses(owner_id,created_at DESC); CREATE INDEX dispenses_batch ON public.dispenses(batch_id);
GRANT SELECT,INSERT ON public.dispenses TO authenticated; GRANT ALL ON public.dispenses TO service_role;
ALTER TABLE public.dispenses ENABLE ROW LEVEL SECURITY;
CREATE POLICY dispense_read ON public.dispenses FOR SELECT TO authenticated USING(owner_id=(select auth.uid()));
CREATE POLICY dispense_insert ON public.dispenses FOR INSERT TO authenticated WITH CHECK(owner_id=(select auth.uid()));
CREATE FUNCTION public.dispense_stock(p_batch_id uuid,p_quantity integer,p_reference text,p_request_id uuid) RETURNS public.dispenses LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ DECLARE b public.inventory_batches; r public.dispenses; BEGIN
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in to dispense stock'; END IF;
IF p_quantity IS NULL OR p_quantity<=0 THEN RAISE EXCEPTION 'Quantity must be a positive whole number'; END IF;
PERFORM pg_advisory_xact_lock(hashtext(p_request_id::text));
SELECT * INTO r FROM public.dispenses WHERE request_id=p_request_id AND owner_id=auth.uid(); IF FOUND THEN RETURN r; END IF;
SELECT * INTO b FROM public.inventory_batches WHERE id=p_batch_id AND owner_id=auth.uid() FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Batch not found'; END IF;
IF b.expiry_date<current_date THEN RAISE EXCEPTION 'Expired batches cannot be dispensed'; END IF;
IF b.quantity<p_quantity THEN RAISE EXCEPTION 'Not enough stock available. Refresh and try again.'; END IF;
UPDATE public.inventory_batches SET quantity=quantity-p_quantity WHERE id=b.id;
INSERT INTO public.dispenses(owner_id,batch_id,medicine_name,batch_number,quantity,unit_price,total,reference,request_id) VALUES(auth.uid(),b.id,b.name,b.batch_number,p_quantity,b.mrp,round(b.mrp*p_quantity,2),left(coalesce(p_reference,''),120),p_request_id) RETURNING * INTO r;
RETURN r; END $$;
REVOKE EXECUTE ON FUNCTION public.dispense_stock(uuid,integer,text,uuid) FROM public,anon; GRANT EXECUTE ON FUNCTION public.dispense_stock(uuid,integer,text,uuid) TO authenticated;
CREATE FUNCTION public.load_sample_stock() RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path=public AS $$ INSERT INTO public.inventory_batches(name,generic_name,category,batch_number,supplier,quantity,purchase_price,mrp,expiry_date,rack,low_threshold,owner_id) SELECT name,generic_name,category,batch_number,supplier,quantity,purchase_price,mrp,expiry_date,rack,low_threshold,auth.uid() FROM public.demo_batches ON CONFLICT(owner_id,batch_number) DO NOTHING; $$;
REVOKE EXECUTE ON FUNCTION public.load_sample_stock() FROM public,anon; GRANT EXECUTE ON FUNCTION public.load_sample_stock() TO authenticated;