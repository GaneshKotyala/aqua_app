import { z } from "zod";

const optStr = z.string().trim().max(500).optional();
const reqStr = (label: string, max = 200) => z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max);
const num = (label: string) => z.coerce.number({ error: `${label} must be a number` });
const optNum = z.preprocess((v) => (v === undefined || v === "" ? undefined : v), z.coerce.number().optional());
const date = (label: string) => z.string({ error: `${label} is required` }).regex(/^\d{4}-\d{2}-\d{2}$/, `${label} must be a date`);
const optDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional();

export const mobileSchema = z.string().trim().regex(/^(\+91[ -]?)?[6-9]\d{4}[ -]?\d{5}$/, "Enter a valid Indian mobile number");

export const farmerSchema = z.object({
  full_name: reqStr("Full name", 120),
  mobile: mobileSchema,
  email: z.email("Invalid email").optional(),
  address: optStr,
  village: optStr,
  mandal: optStr,
  district: reqStr("District", 80),
  state: z.string().trim().default("Andhra Pradesh"),
  pincode: z.string().regex(/^[1-9]\d{5}$/, "PIN code must be 6 digits").optional(),
  assigned_field_officer_id: z.uuid().optional(),
  mpeda_enrolment_no: z.string().trim().max(60).optional(),
  id_document_type: z.string().trim().max(40).optional(),
});

export const farmSchema = z.object({
  farmer_id: z.uuid(),
  name: reqStr("Farm name", 120),
  location_text: optStr,
  village: optStr,
  mandal: optStr,
  district: reqStr("District", 80),
  latitude: z.preprocess((v) => (v === undefined ? undefined : v), z.coerce.number().min(-90).max(90).optional()),
  longitude: z.preprocess((v) => (v === undefined ? undefined : v), z.coerce.number().min(-180).max(180).optional()),
  total_area_acres: optNum.pipe(z.number().positive("Area must be positive").optional()),
  ownership_info: optStr,
});

export const pondSchema = z.object({
  farm_id: z.uuid(),
  name: reqStr("Pond name / number", 60),
  latitude: num("Latitude").min(-90).max(90),
  longitude: num("Longitude").min(-180).max(180),
  area_acres: num("Pond area").positive("Pond area must be positive"),
  depth_m: optNum.pipe(z.number().positive().max(20).optional()),
  pond_type: z.string().default("earthen"),
  water_source: optStr,
  water_type: optStr,
  ownership_type: z.enum(["owned", "leased"]),
  lessor_name: optStr,
  lease_start: optDate,
  lease_end: optDate,
}).refine((v) => v.ownership_type === "owned" || !!v.lessor_name, { message: "Lessor name is required for a leased pond", path: ["lessor_name"] });

export const cultureSchema = z.object({
  pond_id: z.uuid(),
  species: reqStr("Species", 60),
  culture_type: z.string().default("semi_intensive"),
  seed_supplier: optStr,
  seed_hatchery_code: optStr,
  seed_quantity: optNum.pipe(z.number().int().positive().optional()),
  stocking_date: date("Stocking date"),
  stocking_density_per_m2: optNum.pipe(z.number().positive().optional()),
  expected_harvest_date: optDate,
  overlap_exception_reason: optStr,
});

export const cultureEventSchema = z.object({
  culture_id: z.uuid(),
  event_type: reqStr("Event type", 40),
  event_date: date("Event date"),
  remarks: optStr,
  // free-form measurements, collected as data.<key>
});

export const harvestSchema = z.object({
  culture_id: z.uuid(),
  harvest_date: date("Harvest date"),
  quantity_kg: num("Quantity").positive("Quantity must be greater than 0"),
  rejected_kg: optNum.pipe(z.number().min(0).optional()),
  count_per_kg: optNum.pipe(z.number().int().positive().optional()),
  size_grade: optStr,
  quality_grade: optStr,
  harvest_method: optStr,
  is_partial: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
});

export const procurementSchema = z.object({
  harvest_id: z.uuid("Select a verified harvest"),
  buyer_org_id: z.uuid().optional(),
  destination_plant_org_id: z.uuid().optional(),
  product_grade: optStr,
  count_per_kg: optNum.pipe(z.number().int().positive().optional()),
  quantity_kg: num("Quantity").positive("Quantity must be greater than 0"),
  price_per_kg: num("Price per kg").min(0),
  amount_paid: optNum.pipe(z.number().min(0).optional()),
  payment_reference: optStr,
  vehicle_number: z.string().trim().toUpperCase()
    .regex(/^[A-Z]{2}[ -]?[0-9]{1,2}[ -]?[A-Z]{0,3}[ -]?[0-9]{1,4}$/, "Vehicle number looks invalid (e.g. AP 37 TB 4521)").optional(),
  driver_name: optStr,
  driver_phone: optStr,
  pickup_location: optStr,
  procurement_date: date("Procurement date"),
  lot_reference: optStr,
});
