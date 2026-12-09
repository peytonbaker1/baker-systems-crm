// All database tables (Drizzle ORM). This file is the source of truth.
// Apply changes to Neon with:   npx drizzle-kit push
//
// Two groups:
//  1. Better Auth's tables (user, session, account, verification). Better Auth
//     reads and writes these itself; we only reference user.id.
//  2. Our tables. Every one has user_id, and every query filters on it,
//     so a user only ever sees their own records.
import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// 1. Better Auth tables (field names must match what Better Auth expects)
// ---------------------------------------------------------------------------

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").$onUpdate(() => new Date()).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"), // a hash made by Better Auth, never plain text
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").$onUpdate(() => new Date()).notNull(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().$onUpdate(() => new Date()).notNull(),
});

// ---------------------------------------------------------------------------
// 2. Our tables
// ---------------------------------------------------------------------------

// Shared column helpers so every table writes them the same way.
const ownerColumn = () =>
  text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });
const createdAtColumn = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();
const updatedAtColumn = () =>
  timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull();

export const CONTACT_KINDS = ["person", "company"] as const;
export type ContactKind = (typeof CONTACT_KINDS)[number];

export const contacts = pgTable(
  "contacts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerColumn(),
    kind: text("kind", { enum: CONTACT_KINDS }).notNull().default("person"),
    name: text("name").notNull(), // a couple is one contact, e.g. "John & Jill Doe"
    companyName: text("company_name"),
    phone: text("phone"),
    email: text("email"),
    addressLine: text("address_line"),
    city: text("city"),
    state: text("state"),
    zip: text("zip"),
    notes: text("notes"),
    custom: jsonb("custom").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
  },
  (t) => [index("contacts_user_id_idx").on(t.userId)],
);

export const ACTIVITY_TYPES = ["note", "call", "voicemail", "email", "meeting", "text", "other"] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

// How a record got here: typed by Peyton, proposed by AI (and confirmed), or made by a workflow.
export const SOURCES = ["manual", "ai", "workflow"] as const;
export type Source = (typeof SOURCES)[number];

export const activities = pgTable(
  "activities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerColumn(),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    occurredAt: timestamp("occurred_at", { withTimezone: true }).defaultNow().notNull(),
    type: text("type", { enum: ACTIVITY_TYPES }).notNull().default("note"),
    body: text("body").notNull().default(""),
    source: text("source", { enum: SOURCES }).notNull().default("manual"),
    meta: jsonb("meta").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
  },
  (t) => [index("activities_contact_id_idx").on(t.contactId)],
);

export const TASK_STATUSES = ["open", "done"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const tasks = pgTable(
  "tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerColumn(),
    contactId: uuid("contact_id").references(() => contacts.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }),
    status: text("status", { enum: TASK_STATUSES }).notNull().default("open"),
    source: text("source", { enum: SOURCES }).notNull().default("manual"),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
  },
  (t) => [index("tasks_user_id_idx").on(t.userId)],
);

export const researchReports = pgTable(
  "research_reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerColumn(),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    runDate: date("run_date").notNull(), // "YYYY-MM-DD", the day the research ran
    html: text("html").notNull(), // the whole research.html file
    createdAt: createdAtColumn(),
  },
  (t) => [index("research_reports_contact_id_idx").on(t.contactId)],
);

// Workflow rules: "when <trigger>, do <action>, for contacts matching <filter>".
// trigger/action/filter are JSON so new kinds don't need schema changes.
export type WorkflowTrigger = { type: string; [key: string]: unknown };
export type WorkflowAction = { type: string; [key: string]: unknown };
export type WorkflowFilter = { kind?: ContactKind };

export const workflowRules = pgTable("workflow_rules", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: ownerColumn(),
  name: text("name").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  trigger: jsonb("trigger").$type<WorkflowTrigger>().notNull(),
  action: jsonb("action").$type<WorkflowAction>().notNull(),
  filter: jsonb("filter").$type<WorkflowFilter>().notNull().default({}),
  createdAt: createdAtColumn(),
  updatedAt: updatedAtColumn(),
});

export const RUN_STATUSES = ["ok", "error"] as const;
export type RunStatus = (typeof RUN_STATUSES)[number];

// One row per (rule, contact) firing. The unique constraint is what stops a
// rule firing twice for the same contact. contact_id is empty only for a
// rule-level error (e.g. an unknown trigger type) that isn't about one contact.
export const workflowRuns = pgTable(
  "workflow_runs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerColumn(),
    ruleId: uuid("rule_id")
      .notNull()
      .references(() => workflowRules.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id").references(() => contacts.id, { onDelete: "cascade" }),
    firedAt: timestamp("fired_at", { withTimezone: true }).defaultNow().notNull(),
    status: text("status", { enum: RUN_STATUSES }).notNull(),
    result: jsonb("result").$type<Record<string, unknown>>().notNull().default({}),
  },
  (t) => [unique("workflow_runs_rule_contact_unique").on(t.ruleId, t.contactId)],
);

// ---- Properties: addresses that matter for a contact, plus public parcel data ----
//
// Three tables, kept apart on purpose:
//  - properties:      YOUR list for a contact (their home, places they're interested
//                     in, listings, sold). Many per contact. Owned by a user.
//  - parcel_records:  PUBLIC records from a GIS source, cached by (source, pin) and
//                     shared by every property that points at that parcel. Refresh
//                     updates the cache. No user_id: it's public data, and you only
//                     ever reach it through one of your own properties.
//  - property_notes:  YOUR notes on a property. Never mixed with public records.
export const PROPERTY_TYPES = ["current_home", "interested", "listing", "sold"] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];

export type ParcelGeometry = { type: string; coordinates: unknown };

export const parcelRecords = pgTable(
  "parcel_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    source: text("source").notNull(), // provider id, e.g. "greenville_city"
    pin: text("pin").notNull(), // the source's parcel id
    // Standard fields; null = the source doesn't have it.
    situsAddress: text("situs_address"), // where the property physically is
    subdivision: text("subdivision"),
    landUse: text("land_use"),
    acres: doublePrecision("acres"),
    sqft: integer("sqft"),
    beds: integer("beds"),
    baths: integer("baths"),
    halfBaths: integer("half_baths"),
    yearBuilt: integer("year_built"),
    ownerName: text("owner_name"),
    ownerMailing: text("owner_mailing"), // where the tax bill goes; NOT the property
    lastSalePrice: integer("last_sale_price"),
    lastSaleDate: date("last_sale_date"), // "YYYY-MM-DD"
    taxableMarketValue: integer("taxable_market_value"),
    fairMarketValue: integer("fair_market_value"),
    totalTax: doublePrecision("total_tax"),
    geometry: jsonb("geometry").$type<ParcelGeometry>(), // GeoJSON, longitude/latitude
    raw: jsonb("raw").$type<Record<string, unknown>>().notNull().default({}), // source's whole record
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull(),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
  },
  (t) => [unique("parcel_records_source_pin_unique").on(t.source, t.pin)],
);

export const properties = pgTable(
  "properties",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerColumn(),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    address: text("address").notNull(), // as typed
    label: text("label"), // optional name for the tab, e.g. "Lake house"
    type: text("type", { enum: PROPERTY_TYPES }).notNull().default("interested"),
    // The matched public parcel, if any. Both empty = saved without a parcel.
    parcelSource: text("parcel_source"),
    parcelPin: text("parcel_pin"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
  },
  (t) => [index("properties_contact_id_idx").on(t.contactId)],
);

export const propertyNotes = pgTable(
  "property_notes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: ownerColumn(),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: createdAtColumn(),
    updatedAt: updatedAtColumn(),
  },
  (t) => [index("property_notes_property_id_idx").on(t.propertyId)],
);

// Handy row types for services and pages.
export type Contact = typeof contacts.$inferSelect;
export type Activity = typeof activities.$inferSelect;
export type Task = typeof tasks.$inferSelect;
export type ResearchReport = typeof researchReports.$inferSelect;
export type WorkflowRule = typeof workflowRules.$inferSelect;
export type WorkflowRun = typeof workflowRuns.$inferSelect;
export type Property = typeof properties.$inferSelect;
export type ParcelRow = typeof parcelRecords.$inferSelect;
export type PropertyNote = typeof propertyNotes.$inferSelect;
