import { Schema, type Types } from 'mongoose';
import { defineModel } from './define';

/**
 * One fixed-window rate-limit counter, shared by every server process through MongoDB.
 * `key` already includes the window number, so each window is its own document and the
 * TTL index removes it once the window is over.
 */
export interface IRateLimitBucket {
  _id: Types.ObjectId;
  key: string;
  count: number;
  expiresAt: Date;
}

/**
 * A sign-up that hasn't confirmed its email yet. No User (and no public profile) exists
 * until the emailed code is entered; MongoDB drops the record on its own when it expires.
 */
export interface IPendingRegistration {
  _id: Types.ObjectId;
  /** As typed (normalised): where the code is sent. */
  email: string;
  /** Lowercased, dots and +tags removed for providers that ignore them: one pending sign-up per mailbox. */
  emailCanonical: string;
  name: string;
  passwordHash: string;
  /** HMAC of the current code; older codes stop working when a new one is issued. */
  otpHash: string;
  otpExpiresAt: Date;
  otpUsedAt?: Date | null;
  /** Wrong (or concurrent) attempts against the current code. */
  attempts: number;
  /** Codes sent for this sign-up, and when the last one went out (for the resend cooldown). */
  sends: number;
  lastSentAt: Date;
  /** HMAC of the requesting IP and its /24 (IPv4) or /48 (IPv6) prefix, for investigation. */
  ipHash?: string;
  ipPrefix?: string;
  /** HMAC of the browser's FingerprintJS visitor id (a risk signal; a determined bot can change it). */
  deviceHash?: string;
  userAgent?: string;
  /** 0–100 from the sign-up risk checks; reasons explain it. */
  riskScore: number;
  riskReasons: string[];
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export type SecuritySeverity = 'info' | 'low' | 'medium' | 'high';

/** Something security-relevant: a blocked sign-up, a wrong code, a rate limit, rejected input. */
export interface ISecurityEvent {
  _id: Types.ObjectId;
  /** e.g. registration.blocked, otp.failed, rate_limited, input.malicious, login.failed. */
  type: string;
  /** Machine-readable reason code, e.g. disposable_email, captcha_failed, template_syntax. */
  reason: string;
  severity: SecuritySeverity;
  userId?: Types.ObjectId;
  /** r***@gmail.com: enough to recognise, not the full address. */
  emailMasked?: string;
  /** HMAC of the canonical email, so admins can search by an exact address. */
  emailHash?: string;
  emailDomain?: string;
  ipHash?: string;
  ipPrefix?: string;
  /** HMAC of the FingerprintJS visitor id, when the browser sent one. */
  deviceHash?: string;
  path?: string;
  /** Small, non-secret details: the field, a sanitised excerpt, the limit hit. Never passwords, codes or tokens. */
  meta: Record<string, unknown>;
  createdAt: Date;
}

export type SecurityBlockKind = 'ip' | 'email' | 'domain' | 'user' | 'device';

/** A temporary block an admin (or an automatic rule) placed on an IP, email, domain or account. */
export interface ISecurityBlock {
  _id: Types.ObjectId;
  kind: SecurityBlockKind;
  /** HMAC for ip, email and device, the lowercased domain, or the user id. */
  value: string;
  /** What admins see: a masked email, an IP prefix, the domain or the handle. */
  label: string;
  reason: string;
  createdBy?: Types.ObjectId;
  createdByHandle?: string;
  expiresAt: Date;
  createdAt: Date;
}

const rateLimitSchema = new Schema<IRateLimitBucket>({
  key: { type: String, required: true },
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
});
rateLimitSchema.index({ key: 1 }, { unique: true });
rateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const pendingSchema = new Schema<IPendingRegistration>(
  {
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
    emailCanonical: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    passwordHash: { type: String, required: true, select: false },
    otpHash: { type: String, required: true, select: false },
    otpExpiresAt: { type: Date, required: true },
    otpUsedAt: { type: Date, default: null },
    attempts: { type: Number, default: 0 },
    sends: { type: Number, default: 0 },
    lastSentAt: { type: Date, required: true },
    ipHash: String,
    ipPrefix: String,
    deviceHash: String,
    userAgent: { type: String, maxlength: 300 },
    riskScore: { type: Number, default: 0 },
    riskReasons: { type: [String], default: [] },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);
pendingSchema.index({ emailCanonical: 1 }, { unique: true });
pendingSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
pendingSchema.index({ ipHash: 1, createdAt: -1 });
pendingSchema.index({ deviceHash: 1, createdAt: -1 }, { sparse: true });

const eventSchema = new Schema<ISecurityEvent>(
  {
    type: { type: String, required: true, maxlength: 60 },
    reason: { type: String, required: true, maxlength: 60 },
    severity: { type: String, enum: ['info', 'low', 'medium', 'high'], default: 'low' },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    emailMasked: { type: String, maxlength: 120 },
    emailHash: String,
    emailDomain: { type: String, maxlength: 120 },
    ipHash: String,
    ipPrefix: { type: String, maxlength: 60 },
    deviceHash: String,
    path: { type: String, maxlength: 200 },
    meta: { type: Schema.Types.Mixed, default: {} },
  },
  { timestamps: { createdAt: true, updatedAt: false }, minimize: false }
);
eventSchema.index({ createdAt: -1 });
eventSchema.index({ type: 1, createdAt: -1 });
eventSchema.index({ reason: 1, createdAt: -1 });
eventSchema.index({ ipHash: 1, createdAt: -1 });
eventSchema.index({ emailHash: 1, createdAt: -1 });
eventSchema.index({ userId: 1, createdAt: -1 });
eventSchema.index({ deviceHash: 1, createdAt: -1 }, { sparse: true });
// Evidence is kept for 180 days, then MongoDB removes it.
eventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 24 * 60 * 60, name: 'security_event_ttl' });

const blockSchema = new Schema<ISecurityBlock>(
  {
    kind: { type: String, enum: ['ip', 'email', 'domain', 'user', 'device'], required: true },
    value: { type: String, required: true, maxlength: 200 },
    label: { type: String, default: '', maxlength: 200 },
    reason: { type: String, default: '', maxlength: 300 },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    createdByHandle: { type: String, maxlength: 40 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
blockSchema.index({ kind: 1, value: 1 }, { unique: true });
blockSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RateLimitBucket = defineModel<IRateLimitBucket>('RateLimitBucket', rateLimitSchema);
export const PendingRegistration = defineModel<IPendingRegistration>('PendingRegistration', pendingSchema);
export const SecurityEvent = defineModel<ISecurityEvent>('SecurityEvent', eventSchema);
export const SecurityBlock = defineModel<ISecurityBlock>('SecurityBlock', blockSchema);
