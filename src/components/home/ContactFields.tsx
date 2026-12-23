import React from 'react';
import { MONTHS } from '../../utils/birthday';

export interface ContactValue { phone: string; day: string; month: string }
const C = { grey: '#6E6E6E', line: 'rgba(20,20,20,0.10)' };
const input = 'w-full rounded-xl px-3.5 py-3 text-[16px] border bg-white outline-none focus:border-[#2D4A3E]';

/** Mobile number (required) and birthday day + month (optional). Used at sign-up, after Google/Apple, and in Edit profile. */
export const ContactFields: React.FC<{ value: ContactValue; onChange: (v: ContactValue) => void }> = ({ value, onChange }) => (
  <>
    <input value={value.phone} onChange={(e) => onChange({ ...value, phone: e.target.value })} placeholder="Mobile number" type="tel" inputMode="tel" autoComplete="tel" aria-label="Mobile number" className={input} style={{ borderColor: C.line }} />
    <div>
      <p className="text-[13px] font-semibold mb-1" style={{ color: C.grey }}>Birthday (optional), for a birthday treat</p>
      <div className="flex gap-2">
        <select value={value.day} onChange={(e) => onChange({ ...value, day: e.target.value })} aria-label="Birthday day" className={input} style={{ borderColor: C.line }}>
          <option value="">Day</option>
          {Array.from({ length: 31 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
        </select>
        <select value={value.month} onChange={(e) => onChange({ ...value, month: e.target.value })} aria-label="Birthday month" className={input} style={{ borderColor: C.line }}>
          <option value="">Month</option>
          {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </select>
      </div>
    </div>
  </>
);

export const emptyContact: ContactValue = { phone: '', day: '', month: '' };
export const toExtra = (v: ContactValue) => ({ phone: v.phone, birthDay: v.day ? Number(v.day) : undefined, birthMonth: v.month ? Number(v.month) : undefined });
