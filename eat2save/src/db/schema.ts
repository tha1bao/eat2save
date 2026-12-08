import { sql } from "drizzle-orm";
import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

// Quy ước: thời gian của bảng nghiệp vụ = epoch ms (UTC) dạng integer; tiền = integer VND.

// ───────────── Better Auth ─────────────
export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull().default(false),
  image: text("image"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  role: text("role", { enum: ["customer", "merchant", "admin"] }).notNull().default("customer"),
  phone: text("phone"),
  referralCode: text("referral_code").unique(),
  referredBy: text("referred_by"),
});

export const session = sqliteTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = sqliteTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: integer("access_token_expires_at", { mode: "timestamp_ms" }),
    refreshTokenExpiresAt: integer("refresh_token_expires_at", { mode: "timestamp_ms" }),
    scope: text("scope"),
    password: text("password"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = sqliteTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

// ───────────── Cửa hàng & deal ─────────────
export const stores = sqliteTable(
  "stores",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id),
    name: text("name").notNull(),
    type: text("type", { enum: ["bakery", "cafe", "rice"] }).notNull(),
    address: text("address").notNull(),
    lat: real("lat").notNull(),
    lng: real("lng").notNull(),
    phone: text("phone").notNull(),
    imageKey: text("image_key"),
    description: text("description").notNull().default(""),
    bankName: text("bank_name").notNull(),
    bankAccount: text("bank_account").notNull(),
    bankHolder: text("bank_holder").notNull(),
    taxType: text("tax_type", { enum: ["household", "company"] }).notNull(),
    status: text("status", { enum: ["pending", "active", "suspended"] }).notNull().default("pending"),
    cancelCount: integer("cancel_count").notNull().default(0),
    createdAt: integer("created_at").notNull(),
    approvedAt: integer("approved_at"),
  },
  (t) => [index("stores_owner_idx").on(t.ownerId), index("stores_status_idx").on(t.status)],
);

export const deals = sqliteTable(
  "deals",
  {
    id: text("id").primaryKey(),
    storeId: text("store_id")
      .notNull()
      .references(() => stores.id),
    kind: text("kind", { enum: ["combo", "item"] }).notNull(),
    size: text("size", { enum: ["S", "M", "L"] }),
    title: text("title").notNull(),
    price: integer("price").notNull(),
    originalPrice: integer("original_price").notNull(),
    qtyTotal: integer("qty_total").notNull(),
    qtyRemaining: integer("qty_remaining").notNull(),
    pickupStart: integer("pickup_start").notNull(),
    pickupEnd: integer("pickup_end").notNull(),
    imageKey: text("image_key"),
    allergyNote: text("allergy_note").notNull().default(""),
    status: text("status", { enum: ["open", "closed"] }).notNull().default("open"),
    createdAt: integer("created_at").notNull(),
    closedAt: integer("closed_at"),
  },
  (t) => [index("deals_store_idx").on(t.storeId), index("deals_open_idx").on(t.status, t.pickupEnd)],
);

export const dealItems = sqliteTable(
  "deal_items",
  {
    id: text("id").primaryKey(),
    dealId: text("deal_id")
      .notNull()
      .references(() => deals.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    quantity: integer("quantity").notNull().default(1),
    position: integer("position").notNull().default(0),
  },
  (t) => [index("deal_items_deal_idx").on(t.dealId)],
);

// ───────────── Đơn hàng & thanh toán ─────────────
export const orders = sqliteTable(
  "orders",
  {
    id: text("id").primaryKey(),
    paymentCode: text("payment_code").notNull().unique(),
    pickupCode: text("pickup_code"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    storeId: text("store_id")
      .notNull()
      .references(() => stores.id),
    dealId: text("deal_id")
      .notNull()
      .references(() => deals.id),
    qty: integer("qty").notNull(),
    unitPrice: integer("unit_price").notNull(),
    subtotal: integer("subtotal").notNull(),
    voucherAmount: integer("voucher_amount").notNull().default(0),
    pointsUsed: integer("points_used").notNull().default(0),
    pointsDiscount: integer("points_discount").notNull().default(0),
    amountDue: integer("amount_due").notNull(),
    amountReceived: integer("amount_received"),
    commissionBps: integer("commission_bps").notNull(),
    feeBps: integer("fee_bps").notNull(),
    taxBps: integer("tax_bps").notNull(),
    status: text("status", {
      enum: ["pending_payment", "paid", "completed", "no_show", "expired", "refund_pending", "refunded"],
    }).notNull(),
    createdAt: integer("created_at").notNull(),
    expiresAt: integer("expires_at").notNull(),
    paidAt: integer("paid_at"),
    completedAt: integer("completed_at"),
    noShowAt: integer("no_show_at"),
    cancelledAt: integer("cancelled_at"),
    cancelledBy: text("cancelled_by", { enum: ["customer", "merchant", "admin"] }),
    reminderSentAt: integer("reminder_sent_at"),
    pointsEarned: integer("points_earned").notNull().default(0),
    payoutPeriodId: text("payout_period_id"),
  },
  (t) => [
    uniqueIndex("orders_pickup_code_store_uq").on(t.storeId, t.pickupCode),
    index("orders_user_idx").on(t.userId, t.createdAt),
    index("orders_store_idx").on(t.storeId, t.status),
    index("orders_status_idx").on(t.status, t.expiresAt),
    // BR-26: mỗi tài khoản chỉ một đơn "giữ" voucher đơn đầu tại một thời điểm.
    uniqueIndex("orders_voucher_once_uq")
      .on(t.userId)
      .where(sql`voucher_amount > 0 AND status IN ('pending_payment','paid','completed','no_show')`),
  ],
);

/** BR-15: chống trùng giao dịch SePay. */
export const sepayTransactions = sqliteTable("sepay_transactions", {
  sepayId: integer("sepay_id").primaryKey(),
  paymentCode: text("payment_code"),
  orderId: text("order_id"),
  amount: integer("amount").notNull(),
  transferType: text("transfer_type").notNull(),
  outcome: text("outcome").notNull(),
  receivedAt: integer("received_at").notNull(),
});

/** BR-15 / BR-34: giao dịch cần admin xử lý tay. */
export const manualTransactions = sqliteTable(
  "manual_transactions",
  {
    id: text("id").primaryKey(),
    sepayId: integer("sepay_id").notNull(),
    orderId: text("order_id"),
    paymentCode: text("payment_code"),
    amount: integer("amount").notNull(),
    reason: text("reason", { enum: ["no_match", "not_pending", "underpaid", "expired", "overpaid"] }).notNull(),
    status: text("status", { enum: ["open", "resolved"] }).notNull().default("open"),
    note: text("note").notNull().default(""),
    createdAt: integer("created_at").notNull(),
    resolvedAt: integer("resolved_at"),
  },
  (t) => [index("manual_status_idx").on(t.status)],
);

/** BR-20/21/22/23: yêu cầu hoàn tiền. */
export const refunds = sqliteTable(
  "refunds",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id),
    userId: text("user_id").notNull(),
    amount: integer("amount").notNull(),
    reason: text("reason", { enum: ["customer_cancel", "merchant_cancel", "complaint", "admin"] }).notNull(),
    bankName: text("bank_name"),
    bankAccount: text("bank_account"),
    bankHolder: text("bank_holder"),
    status: text("status", { enum: ["pending", "refunded"] }).notNull().default("pending"),
    txRef: text("tx_ref"),
    createdAt: integer("created_at").notNull(),
    refundedAt: integer("refunded_at"),
  },
  (t) => [index("refunds_status_idx").on(t.status), uniqueIndex("refunds_order_uq").on(t.orderId)],
);

export const complaints = sqliteTable(
  "complaints",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id")
      .notNull()
      .unique()
      .references(() => orders.id),
    userId: text("user_id").notNull(),
    storeId: text("store_id").notNull(),
    reason: text("reason").notNull(),
    photoKeys: text("photo_keys").notNull().default("[]"),
    status: text("status", { enum: ["open", "accepted", "rejected"] }).notNull().default("open"),
    refundAmount: integer("refund_amount"),
    fault: text("fault", { enum: ["merchant", "other"] }),
    adminNote: text("admin_note").notNull().default(""),
    createdAt: integer("created_at").notNull(),
    resolvedAt: integer("resolved_at"),
  },
  (t) => [index("complaints_status_idx").on(t.status, t.createdAt)],
);

// ───────────── Điểm, giới thiệu, đánh giá ─────────────
export const pointsLedger = sqliteTable(
  "points_ledger",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    delta: integer("delta").notNull(),
    kind: text("kind", { enum: ["earn", "referral", "redeem", "return", "clawback", "expire"] }).notNull(),
    orderId: text("order_id"),
    note: text("note").notNull().default(""),
    createdAt: integer("created_at").notNull(),
  },
  // points_order_idx: tích điểm / trả điểm / trừ lại điểm theo đơn (tránh quét cả bảng khi sổ điểm lớn dần).
  (t) => [index("points_user_idx").on(t.userId, t.createdAt), index("points_order_idx").on(t.orderId, t.kind)],
);

export const referrals = sqliteTable(
  "referrals",
  {
    id: text("id").primaryKey(),
    referrerId: text("referrer_id").notNull(),
    refereeId: text("referee_id").notNull().unique(),
    rewardedAt: integer("rewarded_at"),
    rewardPoints: integer("reward_points").notNull().default(0),
    orderId: text("order_id"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [index("referrals_referrer_idx").on(t.referrerId, t.rewardedAt)],
);

export const reviews = sqliteTable(
  "reviews",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id").notNull().unique(),
    userId: text("user_id").notNull(),
    storeId: text("store_id").notNull(),
    rating: integer("rating").notNull(),
    comment: text("comment").notNull().default(""),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [index("reviews_store_idx").on(t.storeId)],
);

// ───────────── Gợi ý theo hành vi (BR-38) ─────────────
/** BR-38: lượt xem deal/quán của khách (giữ 90 ngày). Cùng deal/quán trong một khung 30 phút chỉ 1 dòng. */
export const userViews = sqliteTable(
  "user_views",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind", { enum: ["deal", "store"] }).notNull(),
    /** Mã deal (kind = deal) hoặc mã quán (kind = store). */
    targetId: text("target_id").notNull(),
    storeId: text("store_id").notNull(),
    /** Khung 30 phút (rules/recommend.ts → viewBucket). */
    bucket: integer("bucket").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [
    uniqueIndex("user_views_once_uq").on(t.userId, t.kind, t.targetId, t.bucket),
    index("user_views_user_idx").on(t.userId, t.createdAt),
    index("user_views_created_idx").on(t.createdAt),
  ],
);

/** BR-38: khách bật/tắt "Gợi ý theo sở thích". Không có dòng ⇒ đang bật (mặc định). */
export const userPrefs = sqliteTable("user_prefs", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  personalize: integer("personalize", { mode: "boolean" }).notNull().default(true),
  updatedAt: integer("updated_at").notNull(),
});

// ───────────── Đối soát ─────────────
export const payoutPeriods = sqliteTable(
  "payout_periods",
  {
    id: text("id").primaryKey(),
    storeId: text("store_id")
      .notNull()
      .references(() => stores.id),
    periodStart: integer("period_start").notNull(),
    periodEnd: integer("period_end").notNull(),
    orderCount: integer("order_count").notNull(),
    gross: integer("gross").notNull(),
    commission: integer("commission").notNull(),
    paymentFee: integer("payment_fee").notNull(),
    tax: integer("tax").notNull(),
    deductions: integer("deductions").notNull(),
    payable: integer("payable").notNull(),
    carryOver: integer("carry_over").notNull(),
    status: text("status", { enum: ["draft", "paid"] }).notNull().default("draft"),
    txRef: text("tx_ref"),
    createdAt: integer("created_at").notNull(),
    paidAt: integer("paid_at"),
  },
  (t) => [uniqueIndex("payout_store_period_uq").on(t.storeId, t.periodStart)],
);

/** BR-35: khoản trừ vào tiền trả quán (khiếu nại lỗi quán, hoặc phần trừ chuyển kỳ). */
export const payoutAdjustments = sqliteTable(
  "payout_adjustments",
  {
    id: text("id").primaryKey(),
    storeId: text("store_id").notNull(),
    orderId: text("order_id"),
    amount: integer("amount").notNull(),
    reason: text("reason", { enum: ["complaint", "carry_over"] }).notNull(),
    periodId: text("period_id"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [index("adjustments_store_idx").on(t.storeId, t.periodId)],
);

// ───────────── Hệ thống ─────────────
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

/** BR-31: hàng đợi email để gửi lại khi lỗi. BR-42: thư quá hạn ⇒ `failed`, không gửi. */
export const emailOutbox = sqliteTable(
  "email_outbox",
  {
    id: text("id").primaryKey(),
    to: text("to_address").notNull(),
    subject: text("subject").notNull(),
    html: text("html").notNull(),
    text: text("text").notNull(),
    status: text("status", { enum: ["pending", "sent", "failed"] }).notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    lastError: text("last_error"),
    createdAt: integer("created_at").notNull(),
    sentAt: integer("sent_at"),
    /** BR-42: hạn riêng của thư (nhắc giờ lấy, đã thanh toán); NULL ⇒ chỉ áp ngưỡng 24 giờ. */
    expiresAt: integer("expires_at"),
  },
  (t) => [index("outbox_status_idx").on(t.status, t.createdAt)],
);

/** BR-04 / L-05: bộ đếm rate limit (cửa sổ cố định). */
export const rateLimits = sqliteTable("rate_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  expiresAt: integer("expires_at").notNull(),
});
