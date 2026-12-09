// What the API accepts. Each schema checks incoming JSON before it reaches a service.
// Messages are written for a person, because they're shown on screen as-is.
import { z } from "zod";
import { ACTIVITY_TYPES, CONTACT_KINDS, PROPERTY_TYPES, SOURCES, TASK_STATUSES } from "@/drizzle/schema";

// Optional text: trims spaces, and turns "" into null so blank fields are stored as empty.
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be ${max} characters or fewer.`)
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .optional();

const dateTime = z.iso.datetime({ offset: true, message: "Must be a date and time." });
const uuid = z.uuid({ message: "Must be a valid id." });

// ---- Contacts ----
export const contactCreateSchema = z.object({
  kind: z.enum(CONTACT_KINDS, { message: "Kind must be person or company." }).optional(),
  name: z.string({ message: "Name is required." }).trim().min(1, "Name is required.").max(200),
  companyName: optionalText(200),
  phone: optionalText(50),
  email: optionalText(200).refine((v) => !v || v.includes("@"), "Email doesn't look right."),
  addressLine: optionalText(300),
  city: optionalText(100),
  state: optionalText(50),
  zip: optionalText(20),
  notes: optionalText(20000),
  custom: z.record(z.string(), z.unknown()).optional(),
});
export const contactUpdateSchema = contactCreateSchema.partial();
export type ContactInput = z.infer<typeof contactCreateSchema>;
export type ContactUpdate = z.infer<typeof contactUpdateSchema>;

// ---- Activities ----
export const activityCreateSchema = z.object({
  type: z.enum(ACTIVITY_TYPES, { message: "Pick a valid activity type." }).optional(),
  body: z.string().trim().max(20000).optional(),
  occurredAt: dateTime.optional(),
  source: z.enum(SOURCES).optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
});
export const activityUpdateSchema = activityCreateSchema.partial();
export type ActivityInput = z.infer<typeof activityCreateSchema>;

// ---- Tasks ----
export const taskCreateSchema = z.object({
  title: z.string({ message: "Title is required." }).trim().min(1, "Title is required.").max(300),
  dueAt: dateTime.nullable().optional(),
  status: z.enum(TASK_STATUSES).optional(),
  contactId: uuid.nullable().optional(),
  source: z.enum(SOURCES).optional(),
});
export const taskUpdateSchema = taskCreateSchema.partial();
export type TaskInput = z.infer<typeof taskCreateSchema>;
export type TaskUpdate = z.infer<typeof taskUpdateSchema>;

// ---- Research reports ----
// Vercel refuses request bodies over ~4.5 MB, so cap the HTML a little under that.
export const MAX_REPORT_BYTES = 4_000_000;
export const reportCreateSchema = z.object({
  title: z.string({ message: "Title is required." }).trim().min(1, "Title is required.").max(200),
  runDate: z.iso.date({ message: "Run date must be a date (YYYY-MM-DD)." }),
  html: z
    .string({ message: "Pick a research.html file." })
    .min(1, "The file is empty.")
    .max(MAX_REPORT_BYTES, "That file is too big (limit is about 4 MB)."),
});
export type ReportInput = z.infer<typeof reportCreateSchema>;

// ---- Workflow rules ----
// trigger/action are checked loosely here (they need a "type"); each trigger or
// action handler checks its own settings when the rule runs.
export const workflowRuleCreateSchema = z.object({
  name: z.string({ message: "Name is required." }).trim().min(1, "Name is required.").max(200),
  enabled: z.boolean().optional(),
  trigger: z.looseObject({ type: z.string().min(1, "Trigger needs a type.") }),
  action: z.looseObject({ type: z.string().min(1, "Action needs a type.") }),
  filter: z.object({ kind: z.enum(CONTACT_KINDS).optional() }).optional(),
});
export const workflowRuleUpdateSchema = workflowRuleCreateSchema.partial();
export type WorkflowRuleInput = z.infer<typeof workflowRuleCreateSchema>;
export type WorkflowRuleUpdate = z.infer<typeof workflowRuleUpdateSchema>;

// ---- Properties (addresses on a contact) + public parcel lookup ----
// Parcel ids (PINs) are letters and digits, e.g. M004020100635.
const parcelPin = z.string().trim().regex(/^[A-Za-z0-9-]{1,40}$/, "That parcel id doesn't look right.");
const parcelLink = z.object({ source: z.string().min(1).max(50), pin: parcelPin });
const propertyType = z.enum(PROPERTY_TYPES, { message: "Type must be current home, interested, listing or sold." });

export const propertyLookupSchema = z.object({
  address: z.string({ message: "Type an address." }).trim().min(3, "Type an address.").max(200, "That address is too long."),
  provider: z.string().max(50).optional(),
});
export const propertyCreateSchema = z.object({
  address: z.string({ message: "Address is required." }).trim().min(3, "Address is required.").max(300),
  label: optionalText(100),
  type: propertyType.optional(),
  parcel: parcelLink.nullable().optional(), // the confirmed match, or null = "Save anyway"
});
export const propertyUpdateSchema = z.object({
  address: z.string().trim().min(3, "Address is required.").max(300).optional(),
  label: optionalText(100),
  type: propertyType.optional(),
  parcel: parcelLink.nullable().optional(), // link a parcel, or null to unlink
});
export type PropertyCreate = z.infer<typeof propertyCreateSchema>;
export type PropertyUpdate = z.infer<typeof propertyUpdateSchema>;

export const propertyNoteSchema = z.object({
  body: z.string({ message: "Write something first." }).trim().min(1, "Write something first.").max(20000),
});
