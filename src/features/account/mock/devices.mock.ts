import type { DeviceSession } from "../type";

/** อุปกรณ์อื่นที่ล็อกอินอยู่ — backend ยังไม่เก็บ session ต่ออุปกรณ์ */
export const MOCK_OTHER_DEVICES: DeviceSession[] = [
  { id: "mock-iphone", browser: "Safari", os: "iPhone", daysAgo: 2 },
];
