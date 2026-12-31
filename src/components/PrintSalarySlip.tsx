import React from 'react';
import { Printer } from 'lucide-react';
import { Modal } from './Modal';
import { useApp } from '../context/AppContext';
import { StaffPayrollSummary } from '../utils/payroll';
import { formatDateDDMMYYYY, formatINR, formatMonthLabel, formatPhoneIN, getTodayIso } from '../utils/formatters';

interface PrintSalarySlipProps {
  summary: StaffPayrollSummary | null;
  onClose: () => void;
}

export function PrintSalarySlip({ summary, onClose }: PrintSalarySlipProps) {
  const { school } = useApp();
  if (!summary) return null;

  const { staff, monthKey } = summary;

  const slipMarkup = (
    <div className="print-sheet bg-white text-[#18181B] space-y-5">
      <div className="border-b-2 border-[#18181B] pb-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-[#18181B]">{school.name}</h1>
          <p className="text-xs text-zinc-600 mt-0.5 tabular-nums">{school.address} · {school.phone}</p>
        </div>
        <div className="text-right">
          <div className="font-display text-sm font-bold text-[#18181B]">Monthly Salary Slip</div>
          <div className="text-xs text-zinc-600 tabular-nums">
            For {formatMonthLabel(monthKey)} · Issued {formatDateDDMMYYYY(getTodayIso())}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs border border-[#18181B] rounded-md p-3 bg-white">
        <div>
          <div className="text-zinc-500 font-medium">Staff Name</div>
          <div className="font-semibold text-[#18181B] mt-0.5">{staff.name}</div>
        </div>
        <div>
          <div className="text-zinc-500 font-medium">Role</div>
          <div className="font-semibold text-[#18181B] mt-0.5">{staff.role}</div>
        </div>
        <div>
          <div className="text-zinc-500 font-medium">Contact</div>
          <div className="font-mono tabular-nums text-[#18181B] mt-0.5">{formatPhoneIN(staff.phone)}</div>
        </div>
        <div>
          <div className="text-zinc-500 font-medium">Joining Date</div>
          <div className="font-mono tabular-nums text-[#18181B] mt-0.5">{formatDateDDMMYYYY(staff.joiningDate)}</div>
        </div>
        <div>
          <div className="text-zinc-500 font-medium">KYC / License ID</div>
          <div className="font-mono text-[#18181B] mt-0.5">{staff.kycId || '—'}</div>
        </div>
        <div>
          <div className="text-zinc-500 font-medium">Bank / UPI</div>
          <div className="font-mono text-[#18181B] mt-0.5">{staff.bankUpi || '—'}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs text-center border border-[#18181B] rounded-md p-3 bg-white">
        <div>
          <div className="text-zinc-500">Days in Month</div>
          <div className="font-mono tabular-nums font-bold text-[#18181B] mt-0.5">{summary.daysInMonth}</div>
        </div>
        <div>
          <div className="text-zinc-500">Present (P)</div>
          <div className="font-mono tabular-nums font-bold text-[#16A34A] mt-0.5">{summary.presentDays}</div>
        </div>
        <div>
          <div className="text-zinc-500">Absent (A)</div>
          <div className="font-mono tabular-nums font-bold text-[#DC2626] mt-0.5">{summary.absentDays}</div>
        </div>
        <div>
          <div className="text-zinc-500">Half-Day (HD)</div>
          <div className="font-mono tabular-nums font-bold text-[#D97706] mt-0.5">{summary.halfDays}</div>
        </div>
        <div>
          <div className="text-zinc-500">Paid Leaves / H</div>
          <div className="font-mono tabular-nums font-bold text-[#2563EB] mt-0.5">
            {summary.holidayLeaveDays} (Allowed: {staff.allowedPaidLeaves})
          </div>
        </div>
      </div>

      <table className="w-full text-xs border-collapse border border-[#18181B]">
        <thead>
          <tr className="bg-zinc-100 text-left text-[#18181B]">
            <th className="border border-[#18181B] px-3 py-2 font-bold">Particulars</th>
            <th className="border border-[#18181B] px-3 py-2 text-right w-40 font-bold">Amount (INR)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="border border-[#18181B] px-3 py-2 font-medium">Gross Monthly Salary</td>
            <td className="border border-[#18181B] px-3 py-2 text-right font-mono tabular-nums">
              {formatINR(staff.monthlySalary)}
            </td>
          </tr>
          <tr>
            <td className="border border-[#18181B] px-3 py-2">
              Per Day Rate ({formatINR(staff.monthlySalary)} / {summary.daysInMonth} days)
            </td>
            <td className="border border-[#18181B] px-3 py-2 text-right font-mono tabular-nums text-zinc-600">
              {formatINR(summary.perDayRate)} / day
            </td>
          </tr>
          <tr>
            <td className="border border-[#18181B] px-3 py-2 text-[#DC2626]">
              Less: Unpaid Absence Deduction ({summary.unpaidDeductionDays} day{summary.unpaidDeductionDays === 1 ? '' : 's'} beyond {staff.allowedPaidLeaves} paid leave{staff.allowedPaidLeaves === 1 ? '' : 's'})
            </td>
            <td className="border border-[#18181B] px-3 py-2 text-right font-mono tabular-nums text-[#DC2626]">
              − {formatINR(summary.absenceDeduction)}
            </td>
          </tr>
          <tr>
            <td className="border border-[#18181B] px-3 py-2 text-[#DC2626]">
              Less: Cash Advances (Udhaar) ({summary.advances.length} entr{summary.advances.length === 1 ? 'y' : 'ies'})
            </td>
            <td className="border border-[#18181B] px-3 py-2 text-right font-mono tabular-nums text-[#DC2626]">
              − {formatINR(summary.totalAdvances)}
            </td>
          </tr>
          <tr className="bg-zinc-100 font-bold text-sm">
            <td className="border border-[#18181B] px-3 py-2.5">Net Payable Salary</td>
            <td className="border border-[#18181B] px-3 py-2.5 text-right font-mono tabular-nums">
              {formatINR(summary.netPayable)}
            </td>
          </tr>
        </tbody>
      </table>

      {summary.advances.length > 0 && (
        <div className="text-xs">
          <div className="font-bold text-[#18181B] mb-1">Advance (Udhaar) Breakdown</div>
          <ul className="space-y-0.5 text-zinc-700">
            {summary.advances.map((a) => (
              <li key={a.id} className="flex justify-between gap-4 border-b border-zinc-200 py-1">
                <span>
                  <span className="font-mono tabular-nums">{formatDateDDMMYYYY(a.date)}</span>
                  {a.note ? ` · ${a.note}` : ''}
                </span>
                <span className="font-mono tabular-nums font-medium text-[#18181B]">{formatINR(a.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="pt-10 flex items-end justify-between text-xs text-zinc-700">
        <div className="border-t border-[#18181B] w-44 pt-1 font-medium">Staff Signature</div>
        <div className="border-t border-[#18181B] w-44 pt-1 text-right font-medium">Authorized Signatory</div>
      </div>
    </div>
  );

  return (
    <>
      <Modal
        open={!!summary}
        onClose={onClose}
        title={`Salary Slip · ${staff.name}`}
        subtitle={formatMonthLabel(monthKey)}
        icon={<Printer className="w-4 h-4" />}
        maxWidth="2xl"
      >
        <div className="flex justify-end mb-4">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#18181B]" />
            Print / Save PDF
          </button>
        </div>
        <div className="border border-zinc-300 rounded-lg p-5 bg-white">{slipMarkup}</div>
      </Modal>
      <div className="print-only">{slipMarkup}</div>
    </>
  );
}
