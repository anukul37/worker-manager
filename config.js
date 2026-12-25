/**
 * ChangThai Workforce — การตั้งค่าการเชื่อมต่อ
 * แก้ไขไฟล์นี้ใน GitHub ได้โดยตรง แล้ว commit
 *
 * GAS_WEB_APP_URL : วาง URL ของ Google Apps Script Web App
 *   ตัวอย่าง: https://script.google.com/macros/s/AKfycb.../exec
 *   เว้นว่างไว้ = เปิดโหมดทดลอง (ข้อมูลตัวอย่างในเครื่อง)
 *
 * API_TOKEN : รหัสผ่าน API (ถ้าตั้งใน Script Properties ชื่อ API_TOKEN)
 *   เว้นว่างไว้ได้ระหว่างติดตั้งครั้งแรก
 *
 * ค่าที่บันทึกจากหน้าต่าง "ตั้งค่าการเชื่อมต่อ" ในแอป
 * จะถูกเก็บใน localStorage และมีผลเหนือไฟล์นี้
 */
window.APP_CONFIG = {
  GAS_WEB_APP_URL: "https://script.google.com/macros/s/AKfycbxVy2i96GRg0yAOtJGr9acWX69qgbGpQyHYP5XQb5EXg5FuDwk2jdctj1_ilTy8JKIMnw/exec",
  API_TOKEN: "",
  APP_NAME: "ระบบจัดการคนงาน",
  BRAND: "ChangThai Workforce",
  STORAGE_KEY: "changthai_workforce_v1",
  URL_KEY: "changthai_gas_url",
  TOKEN_KEY: "changthai_api_token"
};
