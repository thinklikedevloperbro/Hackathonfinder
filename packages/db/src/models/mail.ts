import { Schema, type Types } from 'mongoose';
import { defineModel } from './define';

/**
 * Global switches for a mail sequence. There is one document per sequence, keyed
 * by name, so new sequences can be added without a schema change.
 */
export interface IMailAutomation {
  _id: Types.ObjectId;
  key: string;
  enabled: boolean;
  updatedBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

export type MailEnrollmentStatus = 'active' | 'paused' | 'completed' | 'stopped';

/**
 * One person's place in an automated mail sequence. The sequence itself lives in
 * code; this document only remembers the next step, when to send it and whether
 * the person asked us to stop.
 */
export interface IMailEnrollment {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  email: string;
  /** Random link token for the one-click stop link in every email. */
  stopToken: string;
  status: MailEnrollmentStatus;
  /** Index of the next step to send. */
  step: number;
  attempts: number;
  startedAt: Date;
  nextSendAt: Date | null;
  lastSentAt?: Date | null;
  completedAt?: Date | null;
  lastError?: string;
  createdAt: Date;
  updatedAt: Date;
}

const mailAutomationSchema = new Schema<IMailAutomation>(
  {
    key: { type: String, required: true, trim: true, maxlength: 40 },
    enabled: { type: Boolean, default: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);
mailAutomationSchema.index({ key: 1 }, { unique: true });

const mailEnrollmentSchema = new Schema<IMailEnrollment>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    stopToken: { type: String, required: true },
    status: { type: String, enum: ['active', 'paused', 'completed', 'stopped'], default: 'active' },
    step: { type: Number, default: 0, min: 0 },
    attempts: { type: Number, default: 0, min: 0 },
    startedAt: { type: Date, required: true },
    nextSendAt: { type: Date, default: null },
    lastSentAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    lastError: { type: String, default: '' },
  },
  { timestamps: true }
);
mailEnrollmentSchema.index({ userId: 1 }, { unique: true });
mailEnrollmentSchema.index({ stopToken: 1 }, { unique: true });
mailEnrollmentSchema.index({ status: 1, nextSendAt: 1 });

export const MailAutomation = defineModel<IMailAutomation>('MailAutomation', mailAutomationSchema);
export const MailEnrollment = defineModel<IMailEnrollment>('MailEnrollment', mailEnrollmentSchema);
