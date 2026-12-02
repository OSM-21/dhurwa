// مخطط قاعدة بيانات منصة ذروة (Drizzle ORM + PostgreSQL)
// المبالغ numeric(12,2)، وكل جدول حالة له جدول سجل حركات مرافق.
import {
  pgTable, pgEnum, serial, integer, text, varchar, boolean, timestamp,
  numeric, jsonb, uniqueIndex, index, primaryKey,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

const money = (name: string) => numeric(name, { precision: 12, scale: 2, mode: "number" });
const createdAt = () => timestamp("created_at", { withTimezone: true }).defaultNow().notNull();

// ============ الأساسيات ============

export const roleEnum = pgEnum("role", [
  "ADMIN", // مدير النظام (يمثل «الإدارة» و«مدير التقنية»)
  "DEPT_MANAGER", // مدير قسم
  "HR", // الموارد البشرية
  "FINANCE", // المالية
  "OPERATIONS", // العمليات
  "BRANCH_MANAGER", // مدير فرع
]);

export const departments = pgTable("departments", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull().unique(),
  createdAt: createdAt(),
});

export const branches = pgTable("branches", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 100 }).notNull().unique(),
  city: varchar("city", { length: 100 }).notNull(),
  createdAt: createdAt(),
});

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  email: varchar("email", { length: 160 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: roleEnum("role").notNull(),
  departmentId: integer("department_id").references(() => departments.id),
  branchId: integer("branch_id").references(() => branches.id),
  createdAt: createdAt(),
});

export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  link: text("link"),
  read: boolean("read").default(false).notNull(),
  createdAt: createdAt(),
}, (t) => [index("notifications_user_read_idx").on(t.userId, t.read)]);

// ============ 1) العهد ============

export const employees = pgTable("employees", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  jobTitle: varchar("job_title", { length: 120 }).notNull(),
  departmentId: integer("department_id").notNull().references(() => departments.id),
});

export const custodyStatusEnum = pgEnum("custody_status", [
  "NEW", // جديد
  "HR_APPROVED", // معتمد من HR
  "DELIVERED", // مُسلّم (مُفعّل)
  "RETURNED", // مُرجَع
  "CLOSED", // مغلق
  "REJECTED", // مرفوض
]);

export const custodies = pgTable("custodies", {
  id: serial("id").primaryKey(),
  employeeId: integer("employee_id").notNull().references(() => employees.id),
  departmentId: integer("department_id").notNull().references(() => departments.id),
  type: varchar("type", { length: 80 }).notNull(),
  description: text("description").notNull(),
  value: money("value").notNull(),
  status: custodyStatusEnum("status").default("NEW").notNull(),
  rejectReason: text("reject_reason"),
  attachmentPath: text("attachment_path"), // صورة الاستلام
  requestedById: integer("requested_by_id").notNull().references(() => users.id),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("custodies_status_idx").on(t.status), index("custodies_dept_idx").on(t.departmentId)]);

// سجل الحركات: من غيّر الحالة ومتى
export const custodyEvents = pgTable("custody_events", {
  id: serial("id").primaryKey(),
  custodyId: integer("custody_id").notNull().references(() => custodies.id, { onDelete: "cascade" }),
  fromStatus: custodyStatusEnum("from_status"),
  toStatus: custodyStatusEnum("to_status").notNull(),
  note: text("note"),
  actorId: integer("actor_id").notNull().references(() => users.id),
  createdAt: createdAt(),
}, (t) => [index("custody_events_custody_idx").on(t.custodyId)]);

// ============ 2) الميزانيات ============

export const budgetStatusEnum = pgEnum("budget_status", ["OPEN", "CLOSED"]);

export const budgets = pgTable("budgets", {
  id: serial("id").primaryKey(),
  departmentId: integer("department_id").notNull().references(() => departments.id),
  year: integer("year").notNull(),
  status: budgetStatusEnum("status").default("OPEN").notNull(),
  closedAt: timestamp("closed_at", { withTimezone: true }),
}, (t) => [uniqueIndex("budgets_dept_year_uq").on(t.departmentId, t.year)]);

export const budgetItems = pgTable("budget_items", {
  id: serial("id").primaryKey(),
  budgetId: integer("budget_id").notNull().references(() => budgets.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 120 }).notNull(),
  approvedAmount: money("approved_amount").notNull(),
}, (t) => [uniqueIndex("budget_items_budget_name_uq").on(t.budgetId, t.name)]);

export const exceptionStatusEnum = pgEnum("exception_status", [
  "PENDING_MANAGER", // بانتظار مدير القسم
  "PENDING_FINANCE", // بانتظار المالية
  "PENDING_ADMIN", // بانتظار الإدارة
  "APPROVED",
  "REJECTED",
]);

export const budgetExceptions = pgTable("budget_exceptions", {
  id: serial("id").primaryKey(),
  itemId: integer("item_id").notNull().references(() => budgetItems.id),
  amount: money("amount").notNull(),
  description: text("description").notNull(),
  reason: text("reason").notNull(),
  status: exceptionStatusEnum("status").default("PENDING_MANAGER").notNull(),
  requestedById: integer("requested_by_id").notNull().references(() => users.id),
  createdAt: createdAt(),
});

export const expenses = pgTable("expenses", {
  id: serial("id").primaryKey(),
  itemId: integer("item_id").notNull().references(() => budgetItems.id),
  amount: money("amount").notNull(),
  description: text("description").notNull(),
  spentAt: timestamp("spent_at", { withTimezone: true }).defaultNow().notNull(),
  createdById: integer("created_by_id").notNull().references(() => users.id),
  // إن كان المصروف ناتجاً عن استثناء معتمد
  exceptionId: integer("exception_id").unique().references(() => budgetExceptions.id),
}, (t) => [index("expenses_item_idx").on(t.itemId)]);

export const exceptionEvents = pgTable("exception_events", {
  id: serial("id").primaryKey(),
  exceptionId: integer("exception_id").notNull().references(() => budgetExceptions.id, { onDelete: "cascade" }),
  fromStatus: exceptionStatusEnum("from_status").notNull(),
  toStatus: exceptionStatusEnum("to_status").notNull(),
  note: text("note"),
  actorId: integer("actor_id").notNull().references(() => users.id),
  createdAt: createdAt(),
});

// إضافي: طلب ميزانية السنة القادمة
export const budgetPlanStatusEnum = pgEnum("budget_plan_status", ["SUBMITTED", "APPROVED", "REJECTED"]);

export const budgetPlans = pgTable("budget_plans", {
  id: serial("id").primaryKey(),
  departmentId: integer("department_id").notNull().references(() => departments.id),
  year: integer("year").notNull(),
  items: jsonb("items").$type<{ name: string; amount: number; justification: string }[]>().notNull(),
  status: budgetPlanStatusEnum("status").default("SUBMITTED").notNull(),
  submittedById: integer("submitted_by_id").notNull().references(() => users.id),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("budget_plans_dept_year_uq").on(t.departmentId, t.year)]);

// ============ 3) خدمة العملاء CRM ============

export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  phone: varchar("phone", { length: 20 }).notNull().unique(),
});

export const ticketTypeEnum = pgEnum("ticket_type", ["QUALITY", "DELAY", "MISSING_ITEM", "STAFF", "OTHER"]);
export const ticketStatusEnum = pgEnum("ticket_status", ["OPEN", "IN_PROGRESS", "CLOSED"]);

export const tickets = pgTable("tickets", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").notNull().references(() => customers.id),
  branchId: integer("branch_id").notNull().references(() => branches.id),
  orderNumber: varchar("order_number", { length: 40 }).notNull(),
  type: ticketTypeEnum("type").notNull(),
  status: ticketStatusEnum("status").default("OPEN").notNull(),
  description: text("description").notNull(),
  createdById: integer("created_by_id").notNull().references(() => users.id),
  createdAt: createdAt(),
  closedAt: timestamp("closed_at", { withTimezone: true }),
}, (t) => [index("tickets_order_idx").on(t.orderNumber), index("tickets_branch_status_idx").on(t.branchId, t.status)]);

export const compensationTypeEnum = pgEnum("compensation_type", ["REFUND", "COUPON", "FREE_ITEM"]);

export const compensations = pgTable("compensations", {
  id: serial("id").primaryKey(),
  ticketId: integer("ticket_id").notNull().references(() => tickets.id, { onDelete: "cascade" }),
  type: compensationTypeEnum("type").notNull(),
  value: money("value").notNull(),
  createdAt: createdAt(),
});

// تقييم العميل: يُربط بالتذكرة عن طريق رقم الطلب
export const ratings = pgTable("ratings", {
  id: serial("id").primaryKey(),
  orderNumber: varchar("order_number", { length: 40 }),
  branchId: integer("branch_id").notNull().references(() => branches.id),
  score: integer("score").notNull(), // 1..5
  comment: text("comment"),
  source: varchar("source", { length: 20 }).default("APP").notNull(), // APP | GOOGLE_MAPS
  reviewer: varchar("reviewer", { length: 120 }),
  ticketId: integer("ticket_id").references(() => tickets.id, { onDelete: "set null" }),
  createdAt: createdAt(),
}, (t) => [index("ratings_order_idx").on(t.orderNumber)]);

export const opsActionStatusEnum = pgEnum("ops_action_status", [
  "SENT_TO_BRANCH", // أرسلتها العمليات للفرع
  "BRANCH_RESPONDED", // الفرع كتب السبب والإجراء
  "CLOSED", // أغلقتها العمليات
]);

export const operationalActions = pgTable("operational_actions", {
  id: serial("id").primaryKey(),
  ticketId: integer("ticket_id").notNull().unique().references(() => tickets.id, { onDelete: "cascade" }),
  branchId: integer("branch_id").notNull().references(() => branches.id),
  status: opsActionStatusEnum("status").default("SENT_TO_BRANCH").notNull(),
  request: text("request").notNull(),
  rootCause: text("root_cause"),
  actionTaken: text("action_taken"),
  raisedById: integer("raised_by_id").notNull().references(() => users.id),
  respondedById: integer("responded_by_id").references(() => users.id),
  createdAt: createdAt(),
  respondedAt: timestamp("responded_at", { withTimezone: true }),
  closedAt: timestamp("closed_at", { withTimezone: true }),
});

// ============ 4) الأصناف الموحدة ومستندات «أوراق» ============

export const items = pgTable("items", {
  id: serial("id").primaryKey(),
  sku: varchar("sku", { length: 40 }).notNull().unique(),
  name: varchar("name", { length: 160 }).notNull(),
  category: varchar("category", { length: 80 }).notNull(),
  unit: varchar("unit", { length: 30 }).notNull(),
  price: money("price").notNull(),
});

// جدول ربط many-to-many: أي قسم يرى أي صنف
export const itemDepartments = pgTable("item_departments", {
  itemId: integer("item_id").notNull().references(() => items.id, { onDelete: "cascade" }),
  departmentId: integer("department_id").notNull().references(() => departments.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.itemId, t.departmentId] })]);

export const documentTemplates = pgTable("document_templates", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 160 }).notNull(),
  slug: varchar("slug", { length: 80 }).notNull().unique(), // مثل custody-receipt
  body: text("body").notNull(), // نص بمتغيرات {{اسم_المتغير}}
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============ 5) طلبات التطوير بالذكاء الاصطناعي ============

export const devStatusEnum = pgEnum("dev_request_status", [
  "DRAFT", // مسودة: تعديل الخطة بالمحادثة
  "PENDING_MANAGER", // بانتظار مدير القسم
  "PENDING_TECH", // بانتظار مدير التقنية
  "READY", // جاهز للتطوير
  "REJECTED",
]);

export type DevPlan = { goal: string; steps: string[]; screens: string[] };

export const devRequests = pgTable("dev_requests", {
  id: serial("id").primaryKey(),
  title: varchar("title", { length: 200 }).notNull(),
  idea: text("idea").notNull(),
  plan: jsonb("plan").$type<DevPlan>(),
  aiSource: varchar("ai_source", { length: 20 }), // claude | mock
  status: devStatusEnum("status").default("DRAFT").notNull(),
  rejectReason: text("reject_reason"),
  departmentId: integer("department_id").notNull().references(() => departments.id),
  createdById: integer("created_by_id").notNull().references(() => users.id),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const devRequestMessages = pgTable("dev_request_messages", {
  id: serial("id").primaryKey(),
  requestId: integer("request_id").notNull().references(() => devRequests.id, { onDelete: "cascade" }),
  role: varchar("role", { length: 12 }).notNull(), // user | assistant
  content: text("content").notNull(),
  createdAt: createdAt(),
});

export const devRequestEvents = pgTable("dev_request_events", {
  id: serial("id").primaryKey(),
  requestId: integer("request_id").notNull().references(() => devRequests.id, { onDelete: "cascade" }),
  fromStatus: devStatusEnum("from_status").notNull(),
  toStatus: devStatusEnum("to_status").notNull(),
  note: text("note"),
  actorId: integer("actor_id").notNull().references(() => users.id),
  createdAt: createdAt(),
});

// ============ العلاقات (لاستعلامات db.query مع with) ============

export const usersRelations = relations(users, ({ one }) => ({
  department: one(departments, { fields: [users.departmentId], references: [departments.id] }),
  branch: one(branches, { fields: [users.branchId], references: [branches.id] }),
}));

export const employeesRelations = relations(employees, ({ one, many }) => ({
  department: one(departments, { fields: [employees.departmentId], references: [departments.id] }),
  custodies: many(custodies),
}));

export const custodiesRelations = relations(custodies, ({ one, many }) => ({
  employee: one(employees, { fields: [custodies.employeeId], references: [employees.id] }),
  department: one(departments, { fields: [custodies.departmentId], references: [departments.id] }),
  requestedBy: one(users, { fields: [custodies.requestedById], references: [users.id] }),
  events: many(custodyEvents),
}));

export const custodyEventsRelations = relations(custodyEvents, ({ one }) => ({
  custody: one(custodies, { fields: [custodyEvents.custodyId], references: [custodies.id] }),
  actor: one(users, { fields: [custodyEvents.actorId], references: [users.id] }),
}));

export const budgetsRelations = relations(budgets, ({ one, many }) => ({
  department: one(departments, { fields: [budgets.departmentId], references: [departments.id] }),
  items: many(budgetItems),
}));

export const budgetItemsRelations = relations(budgetItems, ({ one, many }) => ({
  budget: one(budgets, { fields: [budgetItems.budgetId], references: [budgets.id] }),
  expenses: many(expenses),
  exceptions: many(budgetExceptions),
}));

export const expensesRelations = relations(expenses, ({ one }) => ({
  item: one(budgetItems, { fields: [expenses.itemId], references: [budgetItems.id] }),
  createdBy: one(users, { fields: [expenses.createdById], references: [users.id] }),
}));

export const budgetExceptionsRelations = relations(budgetExceptions, ({ one, many }) => ({
  item: one(budgetItems, { fields: [budgetExceptions.itemId], references: [budgetItems.id] }),
  requestedBy: one(users, { fields: [budgetExceptions.requestedById], references: [users.id] }),
  events: many(exceptionEvents),
}));

export const exceptionEventsRelations = relations(exceptionEvents, ({ one }) => ({
  exception: one(budgetExceptions, { fields: [exceptionEvents.exceptionId], references: [budgetExceptions.id] }),
  actor: one(users, { fields: [exceptionEvents.actorId], references: [users.id] }),
}));

export const budgetPlansRelations = relations(budgetPlans, ({ one }) => ({
  department: one(departments, { fields: [budgetPlans.departmentId], references: [departments.id] }),
  submittedBy: one(users, { fields: [budgetPlans.submittedById], references: [users.id] }),
}));

export const ticketsRelations = relations(tickets, ({ one, many }) => ({
  customer: one(customers, { fields: [tickets.customerId], references: [customers.id] }),
  branch: one(branches, { fields: [tickets.branchId], references: [branches.id] }),
  createdBy: one(users, { fields: [tickets.createdById], references: [users.id] }),
  compensations: many(compensations),
  ratings: many(ratings),
  opsAction: one(operationalActions, { fields: [tickets.id], references: [operationalActions.ticketId] }),
}));

export const compensationsRelations = relations(compensations, ({ one }) => ({
  ticket: one(tickets, { fields: [compensations.ticketId], references: [tickets.id] }),
}));

export const ratingsRelations = relations(ratings, ({ one }) => ({
  branch: one(branches, { fields: [ratings.branchId], references: [branches.id] }),
  ticket: one(tickets, { fields: [ratings.ticketId], references: [tickets.id] }),
}));

export const operationalActionsRelations = relations(operationalActions, ({ one }) => ({
  ticket: one(tickets, { fields: [operationalActions.ticketId], references: [tickets.id] }),
  branch: one(branches, { fields: [operationalActions.branchId], references: [branches.id] }),
  raisedBy: one(users, { fields: [operationalActions.raisedById], references: [users.id] }),
  respondedBy: one(users, { fields: [operationalActions.respondedById], references: [users.id] }),
}));

export const itemsRelations = relations(items, ({ many }) => ({
  departments: many(itemDepartments),
}));

export const itemDepartmentsRelations = relations(itemDepartments, ({ one }) => ({
  item: one(items, { fields: [itemDepartments.itemId], references: [items.id] }),
  department: one(departments, { fields: [itemDepartments.departmentId], references: [departments.id] }),
}));

export const devRequestsRelations = relations(devRequests, ({ one, many }) => ({
  department: one(departments, { fields: [devRequests.departmentId], references: [departments.id] }),
  createdBy: one(users, { fields: [devRequests.createdById], references: [users.id] }),
  messages: many(devRequestMessages),
  events: many(devRequestEvents),
}));

export const devRequestMessagesRelations = relations(devRequestMessages, ({ one }) => ({
  request: one(devRequests, { fields: [devRequestMessages.requestId], references: [devRequests.id] }),
}));

export const devRequestEventsRelations = relations(devRequestEvents, ({ one }) => ({
  request: one(devRequests, { fields: [devRequestEvents.requestId], references: [devRequests.id] }),
  actor: one(users, { fields: [devRequestEvents.actorId], references: [users.id] }),
}));
