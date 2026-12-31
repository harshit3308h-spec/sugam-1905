// Nodal Officer / CM Analytics Dashboard (zero heavy chart libraries):
// Surfaces total/pending/overdue/resolved KPIs, Average CSAT Rating from `surveys` (previously write-only!),
// department breakdown bars, district backlog, channel/urgency split, and recent citizen survey feedback.

import React, { useMemo } from 'react';
import { BarChart3, Star, Clock, AlertTriangle, CheckCircle2, Mic, FileText } from 'lucide-react';
import { getDistrictDisplay, getDepartmentDisplay } from '../../data/complaints';
import { getSlaStatus } from '../../data/uttarakhandLocations';

export default function AnalyticsDashboard({
  complaints = [],
  surveys = [],
  isDevanagari = false,
  vt,
}) {
  const summary = useMemo(() => {
    const total = complaints.length;
    const resolved = complaints.filter((c) => c.stage === 4).length;
    const pending = total - resolved;
    const overdue = complaints.filter((c) => getSlaStatus(c.slaDueAt, c.stage).state === 'overdue').length;
    const resolvedPct = total > 0 ? Math.round((resolved / total) * 100) : 0;

    const voiceCount = complaints.filter((c) => c.source === 'voice').length;
    const formCount = total - voiceCount;

    const urgencyMap = { urgent: 0, many: 0, one: 0 };
    complaints.forEach((c) => {
      const key = c.urgency || 'one';
      urgencyMap[key] = (urgencyMap[key] || 0) + 1;
    });

    const deptCounts = new Map();
    const distCounts = new Map();
    complaints.forEach((c) => {
      const dKey = c.department || 'Other';
      const dEntry = deptCounts.get(dKey) || { name: dKey, open: 0, resolved: 0, total: 0 };
      dEntry.total += 1;
      if (c.stage === 4) dEntry.resolved += 1;
      else dEntry.open += 1;
      deptCounts.set(dKey, dEntry);

      const distKey = c.district || 'Confirm on Call';
      const distEntry = distCounts.get(distKey) || { name: distKey, open: 0, resolved: 0, total: 0 };
      distEntry.total += 1;
      if (c.stage === 4) distEntry.resolved += 1;
      else distEntry.open += 1;
      distCounts.set(distKey, distEntry);
    });

    const allowedIds = new Set(complaints.map((c) => c.id));
    const scopedSurveys = surveys.filter(
      (s) => s.complaintId === 'PORTAL-GENERAL' || allowedIds.has(s.complaintId)
    );
    const avgCsat =
      scopedSurveys.length > 0
        ? scopedSurveys.reduce((acc, s) => acc + Number(s.rating || 0), 0) / scopedSurveys.length
        : null;

    return {
      total,
      resolved,
      pending,
      overdue,
      resolvedPct,
      voiceCount,
      formCount,
      urgencyMap,
      depts: [...deptCounts.values()].sort((a, b) => b.total - a.total),
      districts: [...distCounts.values()].sort((a, b) => b.total - a.total),
      scopedSurveys,
      avgCsat,
    };
  }, [complaints, surveys]);

  const maxDept = Math.max(1, ...summary.depts.map((d) => d.total));
  const maxDist = Math.max(1, ...summary.districts.map((d) => d.total));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <h2 className="text-xl font-extrabold text-ukNavy flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-ukSaffron shrink-0" aria-hidden="true" />
          <span>{vt.care.analyticsTitle}</span>
        </h2>
        <span className="inline-flex items-center px-3 py-1 rounded-full bg-sky-50 border border-sky-300 text-sky-950 text-xs font-bold">
          {vt.care.analyticsBadge}
        </span>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white border-2 border-ukNavy/30 p-4 shadow-sm">
          <span className="block text-xs font-bold text-slate-600">{vt.care.kpiTotal}</span>
          <span className="block text-2xl sm:text-3xl font-extrabold text-ukNavy mt-1">
            {summary.total}
          </span>
        </div>
        <div className="rounded-2xl bg-white border-2 border-amber-400 p-4 shadow-sm">
          <span className="flex items-center gap-1 text-xs font-bold text-slate-600">
            <Clock className="w-3.5 h-3.5 text-ukSaffron" aria-hidden="true" />
            <span>{vt.care.kpiPending}</span>
          </span>
          <span className="block text-2xl sm:text-3xl font-extrabold text-ukSaffron mt-1">
            {summary.pending}
          </span>
        </div>
        <div className="rounded-2xl bg-white border-2 border-rose-500 p-4 shadow-sm">
          <span className="flex items-center gap-1 text-xs font-bold text-slate-600">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-700" aria-hidden="true" />
            <span>{vt.care.kpiOverdue}</span>
          </span>
          <span className="block text-2xl sm:text-3xl font-extrabold text-rose-800 mt-1">
            {summary.overdue}
          </span>
        </div>
        <div className="rounded-2xl bg-white border-2 border-ukEmerald p-4 shadow-sm">
          <span className="flex items-center gap-1 text-xs font-bold text-slate-600">
            <CheckCircle2 className="w-3.5 h-3.5 text-ukEmerald" aria-hidden="true" />
            <span>{vt.care.kpiResolved}</span>
          </span>
          <span className="block text-2xl sm:text-3xl font-extrabold text-ukEmerald mt-1">
            {summary.resolvedPct}%
          </span>
        </div>
        <div className="col-span-2 lg:col-span-1 rounded-2xl bg-white border-2 border-amber-500 p-4 shadow-sm">
          <span className="flex items-center gap-1 text-xs font-bold text-slate-600">
            <Star className="w-3.5 h-3.5 text-amber-700 fill-amber-700" aria-hidden="true" />
            <span>{vt.care.kpiCsat}</span>
          </span>
          <span className="block text-2xl sm:text-3xl font-extrabold text-ukNavy mt-1">
            {summary.avgCsat !== null ? `${summary.avgCsat.toFixed(1)} / 5` : '—'}
          </span>
          <span className="text-[11px] font-semibold text-slate-600">
            ({summary.scopedSurveys.length})
          </span>
        </div>
      </div>

      {/* Department Breakdown & District Backlog */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-extrabold text-ukNavy uppercase tracking-wider">
            {vt.care.deptBreakdownTitle}
          </h3>
          {summary.depts.length === 0 ? (
            <p className="text-xs text-slate-600">—</p>
          ) : (
            <ul className="space-y-3">
              {summary.depts.map((dept) => {
                const openPct = Math.round((dept.open / maxDept) * 100);
                const resPct = Math.round((dept.resolved / maxDept) * 100);
                return (
                  <li key={dept.name} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs font-bold text-ukNavy">
                      <span className="truncate">{getDepartmentDisplay(dept.name, isDevanagari)}</span>
                      <span className="font-mono shrink-0 text-slate-600">
                        {dept.open} {vt.care.openWord} / {dept.resolved} {vt.care.resolvedWord}
                      </span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-slate-100 border border-slate-200 overflow-hidden flex">
                      {openPct > 0 && (
                        <div className="h-full bg-ukSaffron" style={{ width: `${openPct}%` }} />
                      )}
                      {resPct > 0 && (
                        <div className="h-full bg-ukEmerald" style={{ width: `${resPct}%` }} />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-extrabold text-ukNavy uppercase tracking-wider">
            {vt.care.districtBacklogTitle}
          </h3>
          {summary.districts.length === 0 ? (
            <p className="text-xs text-slate-600">—</p>
          ) : (
            <ul className="space-y-3">
              {summary.districts.map((dist) => {
                const pct = Math.round((dist.total / maxDist) * 100);
                return (
                  <li key={dist.name} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs font-bold text-ukNavy">
                      <span className="truncate">{getDistrictDisplay(dist.name, isDevanagari)}</span>
                      <span className="font-mono shrink-0 text-slate-600">
                        {dist.total} ({dist.open} {vt.care.openWord})
                      </span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-slate-100 border border-slate-200 overflow-hidden">
                      <div className="h-full bg-ukNavy" style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Channel & Urgency Split */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="space-y-2.5">
          <h3 className="text-sm font-extrabold text-ukNavy uppercase tracking-wider">
            {vt.care.channelSplitTitle}
          </h3>
          <div className="flex flex-wrap gap-3 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-400 text-amber-950">
              <Mic className="w-4 h-4 text-ukSaffron" aria-hidden="true" />
              <span>{vt.care.voiceCountLabel}: {summary.voiceCount}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-50 border border-sky-400 text-sky-950">
              <FileText className="w-4 h-4 text-sky-800" aria-hidden="true" />
              <span>{vt.care.formCountLabel}: {summary.formCount}</span>
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <span className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-600 text-rose-900">
            {vt.record.urgencyUrgent}: {summary.urgencyMap.urgent || 0}
          </span>
          <span className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-500 text-amber-950">
            {vt.record.urgencyMany}: {summary.urgencyMap.many || 0}
          </span>
          <span className="px-3 py-2 rounded-xl bg-slate-100 border border-ukBorder text-ukNavy">
            {vt.record.urgencyOne}: {summary.urgencyMap.one || 0}
          </span>
        </div>
      </div>

      {/* Recent Citizen Survey Feedback Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3 overflow-x-auto">
        <h3 className="text-sm font-extrabold text-ukNavy uppercase tracking-wider">
          {vt.care.surveysHeading} ({summary.scopedSurveys.length})
        </h3>
        {summary.scopedSurveys.length === 0 ? (
          <p className="text-sm text-slate-600">{vt.care.surveysEmpty}</p>
        ) : (
          <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-[520px]">
            <thead>
              <tr className="border-b-2 border-slate-200 text-ukNavy">
                <th className="py-2 pr-3 font-extrabold">{vt.care.colTicket}</th>
                <th className="py-2 pr-3 font-extrabold">{vt.care.colRating}</th>
                <th className="py-2 pr-3 font-extrabold">{vt.care.colComment}</th>
                <th className="py-2 font-extrabold">{vt.care.colDate}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summary.scopedSurveys.slice(0, 20).map((entry, idx) => (
                <tr key={`${entry.complaintId}-${entry.date}-${idx}`}>
                  <td className="py-2.5 pr-3 font-mono font-bold text-ukSaffron whitespace-nowrap">
                    {entry.complaintId}
                  </td>
                  <td className="py-2.5 pr-3 font-bold text-ukNavy whitespace-nowrap">
                    {entry.rating} / 5 ★
                  </td>
                  <td className="py-2.5 pr-3 text-slate-700">
                    {entry.comment || '—'}
                  </td>
                  <td className="py-2.5 text-slate-600 whitespace-nowrap">
                    {entry.date
                      ? new Date(entry.date).toLocaleDateString(isDevanagari ? 'hi-IN' : 'en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
