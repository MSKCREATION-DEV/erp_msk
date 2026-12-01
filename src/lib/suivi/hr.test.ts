import assert from "node:assert/strict";
import {
  absenceDaySpan,
  absencePartialMinutes,
  assertJustifiedRequiresGed,
  combineSvDateTime,
  computeMinutesLate,
  formatAbsenceDuration,
  formatAbsencePeriodFr,
  formatSvTimeFr,
  isSvAbsencePartial,
  normalizeSvTimeInput,
  parseSvAbsenceSchedule,
  parseSvDateOnly,
  statusAfterJustification,
  SV_ABSENCE_JUSTIFIED_REQUIRES_GED,
} from "@/lib/suivi/hr";

const d = parseSvDateOnly("2026-11-13");
assert.ok(d);
assert.equal(d.getUTCFullYear(), 2026);
assert.equal(d.getUTCMonth(), 10);
assert.equal(d.getUTCDate(), 13);
assert.equal(parseSvDateOnly("bad"), null);

const expected = combineSvDateTime("2026-11-13", "08:00");
const arrived = combineSvDateTime("2026-11-13", "08:25");
assert.ok(expected && arrived);
assert.equal(computeMinutesLate(expected, arrived), 25);
assert.equal(computeMinutesLate(null, arrived), null);

const a = parseSvDateOnly("2026-11-10")!;
const b = parseSvDateOnly("2026-11-12")!;
assert.equal(absenceDaySpan(a, b), 3);
assert.equal(absenceDaySpan(a, a), 1);

assert.equal(statusAfterJustification("ENREGISTREE", true), "JUSTIFIEE");
assert.equal(statusAfterJustification("NON_JUSTIFIEE", true), "JUSTIFIEE");
assert.equal(statusAfterJustification("ANNULEE", true), "ANNULEE");
assert.equal(statusAfterJustification("ENREGISTREE", false), "ENREGISTREE");
assert.equal(statusAfterJustification("JUSTIFIEE", false), "NON_JUSTIFIEE");
assert.equal(statusAfterJustification("JUSTIFIEE", true), "JUSTIFIEE");

assert.equal(assertJustifiedRequiresGed("JUSTIFIEE", false), SV_ABSENCE_JUSTIFIED_REQUIRES_GED);
assert.equal(assertJustifiedRequiresGed("JUSTIFIEE", true), null);
assert.equal(assertJustifiedRequiresGed("NON_JUSTIFIEE", false), null);
assert.equal(assertJustifiedRequiresGed("ENREGISTREE", false), null);

const partial = parseSvAbsenceSchedule({
  spanKind: "PARTIAL",
  startDate: "2026-11-30",
  endDate: "2026-11-30",
  startTime: "12:00",
  endTime: "17:00",
});
assert.equal(partial.ok, true);
if (partial.ok) {
  assert.equal(partial.endDate.getTime(), partial.startDate.getTime());
  assert.ok(partial.startTime && partial.endTime);
  assert.equal(absencePartialMinutes(partial.startTime, partial.endTime), 300);
  assert.equal(
    formatAbsenceDuration({
      startDate: partial.startDate,
      endDate: partial.endDate,
      startTime: partial.startTime,
      endTime: partial.endTime,
    }),
    "5 h",
  );
  assert.equal(
    formatAbsencePeriodFr(
      {
        startDate: partial.startDate,
        endDate: partial.endDate,
        startTime: partial.startTime,
        endTime: partial.endTime,
      },
      () => "30/11/2026",
    ),
    "30/11/2026 · 12 h 00 → 17 h 00",
  );
  assert.equal(isSvAbsencePartial(partial), true);
}

const badPartial = parseSvAbsenceSchedule({
  spanKind: "PARTIAL",
  startDate: "2026-11-30",
  endDate: "2026-11-30",
  startTime: "17:00",
  endTime: "12:00",
});
assert.equal(badPartial.ok, false);

const full = parseSvAbsenceSchedule({
  spanKind: "FULL",
  startDate: "2026-11-10",
  endDate: "2026-11-12",
});
assert.equal(full.ok, true);
if (full.ok) {
  assert.equal(full.startTime, null);
  assert.equal(full.endTime, null);
  assert.equal(
    formatAbsenceDuration({
      startDate: full.startDate,
      endDate: full.endDate,
      startTime: null,
      endTime: null,
    }),
    "3 j",
  );
  assert.equal(isSvAbsencePartial(full), false);
}

assert.equal(formatSvTimeFr(combineSvDateTime("2026-11-30", "12:00")), "12 h 00");

assert.equal(normalizeSvTimeInput("12:00"), "12:00");
assert.equal(normalizeSvTimeInput("12:00:00"), "12:00");
assert.equal(normalizeSvTimeInput("9:05"), "09:05");
assert.equal(normalizeSvTimeInput("bad"), null);
assert.ok(combineSvDateTime("2026-11-30", "12:00:00"));
assert.equal(
  parseSvAbsenceSchedule({
    spanKind: "PARTIAL",
    startDate: "2026-11-30",
    endDate: "2026-11-30",
    startTime: "12:00:00",
    endTime: "17:00:00",
  }).ok,
  true,
);

console.log("ok — suivi hr helpers");
