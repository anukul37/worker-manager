/**
 * Shared OT calculation tests for default multiplier, fixed rate, overrides, and rounding.
 * Run: node tests/otCalc.test.js
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const context = { console: console };
context.window = context;
context.globalThis = context;
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "mockData.js"), "utf8"), context);

const MockData = context.MockData;
let passed = 0;

function assert(cond, message) {
  if (!cond) throw new Error(message);
  passed += 1;
}

function almostEqual(a, b) {
  return Math.abs(Number(a) - Number(b)) < 0.001;
}

const defaults = MockData.defaultOtSettings();
assert(defaults.mode === "multiplier", "default OT mode should be multiplier");
assert(defaults.multiplier === 1.5, "default multiplier should be 1.5");
assert(defaults.workHoursPerDay === 8, "default work hours should be 8");
assert(defaults.rounding === "round", "default rounding should be round");
assert(defaults.allowWorkerOverride === true, "default should allow worker override");

const legacy = Math.round(600 + 2 * (600 / 8) * 1.5);
assert(MockData.wageOf(600, "present", 2) === legacy, "default settings must reproduce the existing wage formula");
assert(MockData.wageOf(600, "present", 2, { otRule: "global" }, defaults) === legacy, "global rule must match default wage formula");
assert(MockData.wageOf(450, "half", 1, { otRule: "global" }, defaults) === Math.round(225 + 1 * (450 / 8) * 1.5), "half-day OT should use the same shared formula");
assert(MockData.wageOf(600, "absent", 3, { otRule: "global" }, defaults) === 0, "absent workers should earn no wage or OT");

const hourly = MockData.otHourlyRate(600, { otRule: "global" }, defaults);
assert(almostEqual(hourly, (600 / 8) * 1.5), "default hourly OT should be dailyRate / 8 * 1.5");

const fixed = MockData.normalizeOtSettings({ mode: "fixed", fixedRate: 120, rounding: "round" });
assert(MockData.otHourlyRate(600, { otRule: "global" }, fixed) === 120, "global fixed mode should ignore daily rate");
assert(MockData.wageOf(600, "present", 2, { otRule: "global" }, fixed) === Math.round(600 + 240), "fixed OT should add hours * fixedRate");

const overrideWorker = { otRule: "mult_2" };
assert(MockData.wageOf(600, "present", 2, overrideWorker, defaults) === Math.round(600 + 2 * (600 / 8) * 2), "mult_2 override should double the hourly multiplier");
assert(MockData.otHourlyRate(600, { otRule: "fixed_150" }, defaults) === 150, "fixed_150 override should use 150 baht/hour");
assert(MockData.otHourlyRate(600, { otRule: "mult_1" }, defaults) === 600 / 8, "mult_1 override should use 1.0x");

const locked = MockData.normalizeOtSettings({ allowWorkerOverride: false, mode: "multiplier", multiplier: 1.5, workHoursPerDay: 8 });
assert(MockData.wageOf(600, "present", 2, overrideWorker, locked) === legacy, "allowWorkerOverride false should ignore per-worker OT rules");
assert(MockData.resolveOtRule(overrideWorker, locked).id === "global", "disabled override should resolve to the global rule");

const exact = MockData.normalizeOtSettings({ rounding: "exact", mode: "multiplier", multiplier: 1.5, workHoursPerDay: 8 });
const exactWage = MockData.wageOf(500, "present", 1, { otRule: "global" }, exact);
assert(almostEqual(exactWage, 500 + (500 / 8) * 1.5), "exact rounding should keep 2 decimal places");
assert(MockData.wageOf(500, "present", 1, { otRule: "global" }, defaults) === Math.round(500 + (500 / 8) * 1.5), "round mode should snap to whole baht");

const breakdown = MockData.wageBreakdown(600, "present", 2, { otRule: "global" }, defaults);
assert(breakdown.base === 600, "breakdown should expose normal wage");
assert(breakdown.otHours === 2, "breakdown should expose OT hours");
assert(breakdown.total === breakdown.base + breakdown.otPay, "rounded base + OT should equal total wage");

const appSrc = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
assert(appSrc.indexOf('["wages", "ค่าแรงและเรท OT"]') >= 0, "database page should combine wage and OT settings into one tab");
assert(appSrc.indexOf('if (state.setupTab === "wages") body = otHtml + ratesHtml;') >= 0, "combined wage tab should show global OT settings above the per-worker rate table");
assert(appSrc.indexOf('["ot", "ตั้งค่าเรท OT กลาง"]') < 0 && appSrc.indexOf('["rates", "อัตราค่าแรงและเรท OT รายคน"]') < 0, "old separate OT tabs should be removed");

console.log("OT calculation tests passed:", passed);
