export const BEIJING_TZ = "Asia/Shanghai";

export const SCHEDULE_START_HOUR = 8;
export const SCHEDULE_END_HOUR = 24;
export const SLOT_INTERVAL_MINUTES = 30;
export const CLASS_DURATION_MINUTES = 25;
export const BREAK_DURATION_MINUTES = 5;

export const MIN_ADVANCE_BOOKING_HOURS = 3;
export const FREE_CANCEL_HOURS = 3;
export const LATE_CANCEL_HOURS = 2;

export const RATE_SINGLE = 170;
export const RATE_DOUBLE = 165;
export const RATE_BULK = 150;
export const BULK_PACKAGE_SIZE = 15;

export const PAYMENT_METHODS = [
  "bank_transfer",
  "wechat",
  "alipay",
  "gcash",
  "gotyme",
  "maribank",
] as const;

export const PAYMENT_METHOD_LABELS: Record<(typeof PAYMENT_METHODS)[number], string> = {
  bank_transfer: "Bank Transfer (Preferred)",
  wechat: "WeChat Pay",
  alipay: "Alipay",
  gcash: "GCash",
  gotyme: "GoTyme",
  maribank: "MariBank",
};

export const APP_NAME = "Fluentia";
