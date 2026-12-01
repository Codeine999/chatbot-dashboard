import type { DeviceSession } from "../type";

/** ลำดับสำคัญ: user agent ของ Edge/Opera มีคำว่า Chrome และ Chrome มีคำว่า Safari */
const BROWSERS: [RegExp, string][] = [
  [/Edg\//, "Edge"],
  [/OPR\//, "Opera"],
  [/Firefox\/|FxiOS/, "Firefox"],
  [/Chrome\/|CriOS/, "Chrome"],
  [/Safari\//, "Safari"],
];

/** iPhone/iPad และ Android มีคำว่า Mac OS X / Linux ปนอยู่ จึงต้องเช็คก่อน */
const SYSTEMS: [RegExp, string][] = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/Mac OS X/, "macOS"],
  [/Linux/, "Linux"],
];

const match = (table: [RegExp, string][], userAgent: string) =>
  table.find(([pattern]) => pattern.test(userAgent))?.[1] ?? "—";

export const getCurrentDevice = (userAgent = navigator.userAgent): DeviceSession => ({
  id: "current",
  browser: match(BROWSERS, userAgent),
  os: match(SYSTEMS, userAgent),
  daysAgo: 0,
});
