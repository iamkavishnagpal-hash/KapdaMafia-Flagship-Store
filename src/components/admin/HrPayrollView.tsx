'use client';

import { useEffect, useState } from 'react';
import { UserCheck, Plus, CheckCircle2 } from 'lucide-react';
import type { OsAttendance, OsEmployee, OsLeave, OsPayroll } from '@/lib/os-db/types';

export default function HrPayrollView() {
  const [subTab, setSubTab] = useState<'employees' | 'attendance' | 'leaves' | 'payroll'>('employees');
  const [employees, setEmployees] = useState<OsEmployee[]>([]);
  const [attendance, setAttendance] = useState<OsAttendance[]>([]);
  const [leaves, setLeaves] = useState<OsLeave[]>([]);
  const [payroll, setPayroll] = useState<OsPayroll[]>([]);
  const [empOpen, setEmpOpen] = useState(false);
  const [empForm, setEmpForm] = useState({ name: '', phone: '', department: 'Store Operations', designation: 'Sales Associate', base_salary: 18000 });
  const [monthKey, setMonthKey] = useState(new Date().toISOString().slice(0, 7));

  async function load() {
    const res = await fetch('/api/admin/hr', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      setEmployees(data.employees || []);
      setAttendance(data.attendance || []);
      setLeaves(data.leaves || []);
      setPayroll(data.payroll || []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function saveEmployee(e: React.FormEvent) {
    e.preventDefault();
    await fetch('/api/admin/hr', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'employee', ...empForm }),
    });
    setEmpOpen(false);
    setEmpForm({ name: '', phone: '', department: 'Store Operations', designation: 'Sales Associate', base_salary: 18000 });
    await load();
  }

  async function markToday(emp: OsEmployee, status: OsAttendance['status']) {
    await fetch('/api/admin/hr', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'attendance',
        employee_id: emp.id,
        employee_name: emp.name,
        att_date: new Date().toISOString().slice(0, 10),
        status,
        check_in: '11:00',
      }),
    });
    await load();
  }

  async function generatePayroll() {
    await fetch('/api/admin/hr', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'payroll', month_key: monthKey }),
    });
    await load();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-emerald-400" /> Employee HR, Attendance & Payroll
          </h2>
          <p className="text-xs text-[#a1a1aa]">
            Staff directory, daily attendance register, leave approvals & monthly salary slips.
          </p>
        </div>
        <button
          onClick={() => setEmpOpen(true)}
          className="bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs font-semibold px-4 py-2.5 flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Add Employee
        </button>
      </div>

      <div className="flex gap-2 border-b border-[#232329]">
        {[
          ['employees', `Employees (${employees.length})`],
          ['attendance', `Attendance (${attendance.length})`],
          ['leaves', `Leaves (${leaves.length})`],
          ['payroll', `Payroll (${payroll.length})`],
        ].map(([k, lbl]) => (
          <button
            key={k}
            onClick={() => setSubTab(k as typeof subTab)}
            className={`px-4 py-2 text-xs font-semibold border-b-2 cursor-pointer ${
              subTab === k ? 'border-[#dc2626] text-white' : 'border-transparent text-[#a1a1aa]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {subTab === 'employees' && (
        <div className="border border-[#232329] bg-[#111114] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#232329] bg-[#09090b] text-[#a1a1aa] uppercase text-[10px]">
              <tr>
                <th className="p-3">Code</th>
                <th className="p-3">Name</th>
                <th className="p-3">Dept / Role</th>
                <th className="p-3 text-right">Base Salary</th>
                <th className="p-3 text-right">Mark Today</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e1e24]">
              {employees.map((e) => (
                <tr key={e.id}>
                  <td className="p-3 font-mono text-[#a1a1aa]">{e.emp_code}</td>
                  <td className="p-3 font-semibold text-white">{e.name}</td>
                  <td className="p-3 text-[#d4d4d8]">{e.department} · {e.designation}</td>
                  <td className="p-3 text-right tabular-nums text-white">₹{e.base_salary.toLocaleString('en-IN')}</td>
                  <td className="p-3 text-right">
                    <div className="inline-flex gap-1">
                      <button onClick={() => markToday(e, 'present')} className="px-2 py-1 bg-emerald-950/50 border border-emerald-800 text-emerald-300 text-[10px] cursor-pointer">
                        Present
                      </button>
                      <button onClick={() => markToday(e, 'absent')} className="px-2 py-1 bg-red-950/50 border border-red-800 text-red-300 text-[10px] cursor-pointer">
                        Absent
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'attendance' && (
        <div className="border border-[#232329] bg-[#111114] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#232329] bg-[#09090b] text-[#a1a1aa] uppercase text-[10px]">
              <tr>
                <th className="p-3">Date</th>
                <th className="p-3">Employee</th>
                <th className="p-3">Status</th>
                <th className="p-3">Check-In</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1e1e24]">
              {attendance.map((a) => (
                <tr key={a.id}>
                  <td className="p-3 text-[#a1a1aa]">{a.att_date}</td>
                  <td className="p-3 text-white font-semibold">{a.employee_name}</td>
                  <td className="p-3 uppercase text-[10px] text-emerald-400 font-bold">{a.status}</td>
                  <td className="p-3 text-[#d4d4d8]">{a.check_in}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'leaves' && (
        <div className="border border-[#232329] bg-[#111114] p-6 text-center text-xs text-[#71717a]">
          {leaves.length === 0 ? 'No pending leave requests.' : `${leaves.length} leave records`}
        </div>
      )}

      {subTab === 'payroll' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <input type="month" value={monthKey} onChange={(e) => setMonthKey(e.target.value)} className="bg-[#111114] border border-[#27272a] px-3 py-2 text-xs text-white" />
            <button onClick={generatePayroll} className="px-4 py-2 bg-[#dc2626] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer">
              <CheckCircle2 className="h-3.5 w-3.5" /> Generate Monthly Payroll
            </button>
          </div>
          <div className="border border-[#232329] bg-[#111114] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#232329] bg-[#09090b] text-[#a1a1aa] uppercase text-[10px]">
                <tr>
                  <th className="p-3">Month</th>
                  <th className="p-3">Employee</th>
                  <th className="p-3 text-right">Days</th>
                  <th className="p-3 text-right">Net Pay</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e1e24]">
                {payroll.map((p) => (
                  <tr key={p.id}>
                    <td className="p-3 font-mono text-[#a1a1aa]">{p.month_key}</td>
                    <td className="p-3 font-semibold text-white">{p.employee_name}</td>
                    <td className="p-3 text-right tabular-nums">{p.days_worked}</td>
                    <td className="p-3 text-right font-bold text-white tabular-nums">₹{p.net_pay.toLocaleString('en-IN')}</td>
                    <td className="p-3 uppercase text-[10px] text-amber-300">{p.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {empOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form onSubmit={saveEmployee} className="w-full max-w-sm bg-[#111114] border border-[#27272a] p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-white">Add Employee</h3>
            <input required placeholder="Full Name *" value={empForm.name} onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })} className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white" />
            <input placeholder="Phone" value={empForm.phone} onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })} className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white" />
            <input placeholder="Department" value={empForm.department} onChange={(e) => setEmpForm({ ...empForm, department: e.target.value })} className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white" />
            <input placeholder="Designation" value={empForm.designation} onChange={(e) => setEmpForm({ ...empForm, designation: e.target.value })} className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white" />
            <input type="number" placeholder="Monthly Base Salary (₹)" value={empForm.base_salary} onChange={(e) => setEmpForm({ ...empForm, base_salary: Number(e.target.value) })} className="w-full bg-[#09090b] border border-[#27272a] px-3 py-2 text-white" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEmpOpen(false)} className="px-3 py-1.5 border border-[#27272a] text-[#a1a1aa]">Cancel</button>
              <button type="submit" className="px-4 py-1.5 bg-[#dc2626] text-white font-semibold">Save Employee</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
