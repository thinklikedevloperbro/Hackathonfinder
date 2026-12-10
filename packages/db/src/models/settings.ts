import { Schema, type Types } from 'mongoose';
import { defineModel } from './define';

/**
 * One site-wide switch an admin can change without a deploy, keyed by name (e.g. "theme"),
 * so new switches need no schema change. The value is a short string the web app checks.
 */
export interface ISiteSetting {
  _id: Types.ObjectId;
  key: string;
  value: string;
  updatedBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const siteSettingSchema = new Schema<ISiteSetting>(
  {
    key: { type: String, required: true, trim: true, maxlength: 40 },
    value: { type: String, required: true, trim: true, maxlength: 200 },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);
siteSettingSchema.index({ key: 1 }, { unique: true });

export const SiteSetting = defineModel<ISiteSetting>('SiteSetting', siteSettingSchema);
