/**
 * Attendance confirm UX: lasting confirmed state, unsaved edits, and source wiring.
 * Run: node tests/attendanceConfirm.test.js
 */
const fs = require("fs");
const path = require("path");

const appSrc = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
const cssSrc = fs.readFileSync(path.join(__dirname, "..", "styles.css"), "utf8");
let passed = 0;

function assert(cond, message) {
  if (!cond) throw new Error(message);
  passed += 1;
}

assert(appSrc.indexOf("✓ ยืนยันเช็กชื่อแล้ว") >= 0, "confirmed attendance should keep a lasting confirmed button label");
assert(appSrc.indexOf("✓ ยืนยันเช็กชื่อทีมนี้แล้ว (") >= 0, "confirmed attendance should show a summary status pill");
assert(appSrc.indexOf("บันทึกการแก้ไขเช็กชื่อ") >= 0, "post-confirm edits should switch the button to save attendance changes");
assert(appSrc.indexOf("attDrafts") >= 0, "post-confirm attendance edits should be tracked as drafts");
assert(appSrc.indexOf("skipFlash: true") >= 0, "confirming attendance should skip the temporary flash that restored the old button");
assert(appSrc.indexOf("state.preserveScroll = true;") >= 0, "attendance saves should preserve scroll position");
assert(cssSrc.indexOf(".btn.confirmed") >= 0, "confirmed attendance button should have a distinct green style");
assert(cssSrc.indexOf(".att-confirm-status") >= 0, "confirmed attendance should have a dedicated status banner style");

console.log("attendance confirm tests passed:", passed);
