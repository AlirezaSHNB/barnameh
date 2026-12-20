import type { AppState } from '../types';
import {
  addDaysIso,
  formatDualDate,
  getSaturdayOfWeek,
  isoToJalali,
  JALALI_MONTHS,
  jalaliToIso,
  monthCursorFor,
  monthDays,
  toPersianDigits,
} from './jalali';
import { buildDaySchedule } from './schedule';
import { fmt, fmtHours } from './time';
import { calculateLeaveBalance, calculateWorkCycle } from './workHours';

export type PdfPeriod = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'work-report';

function openPrintHtml(title: string, bodyHtml: string) {
  const win = window.open('', '_blank', 'width=960,height=720');
  if (!win) {
    alert('مرورگر پنجره چاپ/PDF را مسدود کرد؛ لطفاً pop-up را برای این صفحه مجاز کن.');
    return;
  }
  win.document.write(`<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8" />
<title>${title}</title>
<link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;600;700;800&display=swap" rel="stylesheet" />
<style>
  @page { size: A4; margin: 14mm; }
  body { font-family: "Vazirmatn", Tahoma, sans-serif; color: #0f172a; margin: 0; font-size: 12px; line-height: 1.6; }
  .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #004D98; padding-bottom: 10px; margin-bottom: 16px; }
  .brand { font-size: 18px; font-weight: 800; color: #004D98; }
  .sub { font-size: 11px; color: #64748b; }
  .badge { display: inline-block; background: #A50044; color: #fff; padding: 2px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; }
  h2 { font-size: 14px; color: #004D98; margin: 16px 0 8px; border-right: 3px solid #A50044; padding-right: 8px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
  th, td { border: 1px solid #e2e8f0; padding: 6px 8px; text-align: right; vertical-align: top; }
  th { background: #f8fafc; font-weight: 700; color: #334155; }
  .cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 14px; }
  .card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 8px 10px; background: #f8fafc; }
  .card .k { font-size: 10px; color: #64748b; }
  .card .v { font-size: 15px; font-weight: 800; color: #004D98; }
  .fb { color: #A50044; font-weight: 700; }
  .no-print { margin-bottom: 14px; display: flex; gap: 8px; }
  .btn { background: #004D98; color: #fff; border: none; padding: 8px 16px; border-radius: 10px; font-family: inherit; font-weight: 700; cursor: pointer; }
  @media print { .no-print { display: none; } }
</style>
</head>
<body>
  <div class="no-print">
    <button class="btn" onclick="window.print()">ذخیره به عنوان PDF / چاپ</button>
    <button class="btn" style="background:#64748b" onclick="window.close()">بستن</button>
  </div>
  <div class="header">
    <div>
      <div class="brand">برنامه · Barnameh</div>
      <div class="sub">${title}</div>
    </div>
    <span class="badge">خروجی PDF</span>
  </div>
  ${bodyHtml}
  <script>setTimeout(() => window.print(), 350);</script>
</body>
</html>`);
  win.document.close();
}

export function exportPdf(period: PdfPeriod, selectedDate: string, state: AppState) {
  const mode = state.settings.calendarMode;
  const dual = formatDualDate(selectedDate, mode);

  if (period === 'daily') {
    const sched = buildDaySchedule(selectedDate, state);
    const rows = sched.blocks
      .map((b) => {
        const t =
          b.timeLabel ??
          (b.duration >= 30
            ? `${toPersianDigits(fmt(b.start))} تا ${toPersianDigits(fmt(b.start + b.duration))}`
            : toPersianDigits(fmt(b.start)));
        return `<tr><td><strong>${t}</strong></td><td>${b.title}</td><td>${b.subtitle ?? ''}</td></tr>`;
      })
      .join('');
    openPrintHtml(
      `برنامه روزانه — ${dual.weekday}، ${dual.primary} (${dual.secondary})`,
      `<table><thead><tr><th style="width:130px">ساعت</th><th>برنامه</th><th>توضیحات</th></tr></thead><tbody>${rows}</tbody></table>`
    );
    return;
  }

  if (period === 'weekly') {
    const start = getSaturdayOfWeek(selectedDate);
    let html = '';
    for (let i = 0; i < 7; i++) {
      const iso = addDaysIso(start, i);
      const d = formatDualDate(iso, mode);
      const sched = buildDaySchedule(iso, state);
      const meal = state.mealPlans[iso];
      const fb = sched.fixtures.map((m) => `⚽ ${m.home}-${m.away} (${m.timeConfirmed ? toPersianDigits(m.time) : 'TBD'})`).join(' | ');
      html += `<h2>${d.weekday}، ${d.primary} (${d.secondary})</h2>`;
      if (fb) html += `<p class="fb">${fb}</p>`;
      html += `<table><thead><tr><th style="width:120px">ساعت</th><th>کار</th><th>توضیح</th></tr></thead><tbody>`;
      for (const b of sched.blocks) {
        const t = b.timeLabel ?? toPersianDigits(fmt(b.start));
        html += `<tr><td>${t}</td><td>${b.title}</td><td>${b.subtitle ?? ''}</td></tr>`;
      }
      html += `</tbody></table>`;
      if (meal?.lunchNote) html += `<p class="sub">ناهار ثبت‌شده: ${meal.lunchNote}</p>`;
    }
    openPrintHtml(`برنامه هفتگی — شروع از ${formatDualDate(start, mode).primary}`, html);
    return;
  }

  if (period === 'monthly') {
    const cursor = monthCursorFor(selectedDate, mode);
    const { title, days } = monthDays(cursor, mode);
    const work = calculateWorkCycle(selectedDate, state);
    const rows = days
      .map((iso) => {
        const d = formatDualDate(iso, mode);
        const sched = buildDaySchedule(iso, state);
        const hol = state.holidays.find((h) => h.date === iso)?.title ?? '';
        const lv = state.workLogs[iso]?.leaveHours ? `مرخصی ${toPersianDigits(state.workLogs[iso].leaveHours!)}س` : '';
        const fb = sched.fixtures.map((m) => `⚽ ${m.home}-${m.away} (${m.timeConfirmed ? toPersianDigits(m.time) : 'TBD'})`).join('، ');
        const meal = state.mealPlans[iso]?.lunchNote ?? '';
        return `<tr><td><strong>${d.primary}</strong><br/><span class="sub">${d.weekday} · ${d.secondary}</span></td><td>${hol || lv || 'عادی'}</td><td class="fb">${fb}</td><td>${meal}</td></tr>`;
      })
      .join('');
    openPrintHtml(
      `برنامه ماهانه — ${title}`,
      `<div class="cards">
        <div class="card"><div class="k">ساعت لازم دوره کاری</div><div class="v">${toPersianDigits(work.requiredHours)} س</div></div>
        <div class="card"><div class="k">کارکرد + مرخصی</div><div class="v">${toPersianDigits(fmtHours(work.creditedHours))}</div></div>
        <div class="card"><div class="k">میانگین روزهای مانده</div><div class="v">${toPersianDigits(fmtHours(work.avgPerDay))}</div></div>
        <div class="card"><div class="k">تعطیلات دوره</div><div class="v">${toPersianDigits(work.holidayCount)} روز</div></div>
      </div>
      <table><thead><tr><th>تاریخ</th><th>وضعیت</th><th>فوتبال</th><th>ناهار</th></tr></thead><tbody>${rows}</tbody></table>`
    );
    return;
  }

  if (period === 'yearly') {
    const { jy } = isoToJalali(selectedDate);
    const rows = JALALI_MONTHS.map((mName, idx) => {
      const m = idx + 1;
      const refIso = jalaliToIso(jy, m, 15);
      const work = calculateWorkCycle(refIso, state);
      const monthStart = jalaliToIso(jy, m, 1);
      const monthEnd = jalaliToIso(m === 12 ? jy + 1 : jy, m === 12 ? 1 : m + 1, 1);
      const matches = state.footballMatches.filter((f) => f.date >= monthStart && f.date < monthEnd).length;
      const closed = state.closedCycles[`${jy}-${String(m).padStart(2, '0')}`];
      return `<tr>
        <td><strong>${mName} ${toPersianDigits(jy)}</strong></td>
        <td>${toPersianDigits(work.totalWeekdays)} روز</td>
        <td>${toPersianDigits(work.holidayCount)} روز</td>
        <td>${toPersianDigits(work.requiredHours)} ساعت</td>
        <td>${toPersianDigits(fmtHours(work.leaveHours))} ساعت</td>
        <td>${toPersianDigits(matches)} بازی</td>
        <td>${closed ? 'بسته‌شده ✓' : 'باز'}</td>
      </tr>`;
    }).join('');
    openPrintHtml(
      `نمای سالانه — سال ${toPersianDigits(jy)}`,
      `<table><thead><tr><th>ماه</th><th>روز کاری</th><th>تعطیلی</th><th>ساعت لازم</th><th>مرخصی</th><th>فوتبال</th><th>وضعیت دوره</th></tr></thead><tbody>${rows}</tbody></table>`
    );
    return;
  }

  // Work & Leave comprehensive report
  const { jy } = isoToJalali(selectedDate);
  const leaveBal = calculateLeaveBalance(state, selectedDate);
  const rows = JALALI_MONTHS.map((mName, idx) => {
    const m = idx + 1;
    const refIso = jalaliToIso(jy, m, 15);
    const w = calculateWorkCycle(refIso, state);
    const key = `${jy}-${String(m).padStart(2, '0')}`;
    const closed = state.closedCycles[key];
    return `<tr>
      <td>${mName} ${toPersianDigits(jy)}</td>
      <td>${toPersianDigits(w.requiredHours)} س</td>
      <td>${toPersianDigits(fmtHours(w.workedHours))}</td>
      <td>${toPersianDigits(fmtHours(w.leaveHours))}</td>
      <td>${toPersianDigits(fmtHours(w.creditedHours - w.requiredHours))}</td>
      <td>${closed ? `بسته‌شده (${formatDualDate(closed.closedAt, mode).primary})` : 'باز'}</td>
    </tr>`;
  }).join('');

  openPrintHtml(
    `گزارش جامع کار و مرخصی — سال ${toPersianDigits(jy)}`,
    `<div class="cards">
      <div class="card"><div class="k">سهمیه مرخصی جمع‌شده</div><div class="v">${toPersianDigits(fmtHours(leaveBal.accrued))} س</div></div>
      <div class="card"><div class="k">مرخصی مصرف‌شده</div><div class="v">${toPersianDigits(fmtHours(leaveBal.used))} س</div></div>
      <div class="card"><div class="k">مانده مرخصی</div><div class="v">${toPersianDigits(fmtHours(leaveBal.balance))} س</div></div>
      <div class="card"><div class="k">دوره‌های بسته‌شده</div><div class="v">${toPersianDigits(Object.keys(state.closedCycles).length)}</div></div>
    </div>
    <table><thead><tr><th>دوره کاری</th><th>ساعت لازم</th><th>کارکرد ثبت‌شده</th><th>مرخصی</th><th>تراز (اضافه/کسری)</th><th>وضعیت</th></tr></thead><tbody>${rows}</tbody></table>`
  );
}
