import { useId, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { MOTION_DURATION, MOTION_EASE } from "@/lib/motion";
import { cn } from "@/lib/utils";

const WIDTH = 96;
const HEIGHT = 32;

/** ความกว้างของแสงที่วิ่งบนเส้น (หน่วยเดียวกับ viewBox) */
const GLOW_WIDTH = 36;

const randomBetween = (min: number, max: number) =>
  min + Math.random() * (max - min);

/** จังหวะของกราฟหนึ่งตัว (หน่วยวินาที) สุ่มแยกกันเพื่อไม่ให้หลายกราฟขยับพร้อมกัน */
const createTiming = () => ({
  glowStart: randomBetween(0, 2.5),
  glowDuration: randomBetween(1.4, 2.8),
  glowPause: randomBetween(0.6, 2.4),
  ringStart: randomBetween(0, 1.5),
  ringDuration: randomBetween(1.4, 2.4),
  ringPause: randomBetween(0.1, 1.2),
  areaStart: randomBetween(0, 2),
  areaDuration: randomBetween(2.6, 4.8),
});

type SparklineProps = {
  /** ค่าแกน Y ของแต่ละจุดใน viewBox 96x32 (0 = บนสุด) กระจายห่างเท่ากันตามแกน X */
  points: number[];
  /** สีเส้น (ใช้ currentColor ถ้าไม่ระบุ) */
  className?: string;
  /** flat = เส้นประเรียบ ใช้ตอนไม่มีความเคลื่อนไหว */
  flat?: boolean;
  /** หน่วงเวลาเริ่มวาดเส้นให้สอดคล้องกับจังหวะ stagger ของการ์ด */
  delay?: number;
  /** true = ขยับต่อเนื่องหลังเปิดตัว (แสงวิ่ง จุดปลายเต้น พื้นสีหายใจ) */
  live?: boolean;
};

/** กราฟเส้น minimal ข้างตัวเลขสถิติ: วาดเส้น pathLength แบบ smooth + พื้นสีจาง 8% */
export const Sparkline = ({
  points,
  className,
  flat = false,
  delay = 0.12,
  live = false,
}: SparklineProps) => {
  const prefersReduced = useReducedMotion();
  // สุ่มครั้งเดียวตอน mount ไม่ให้จังหวะเปลี่ยนทุกครั้งที่ re-render
  const [timing] = useState(createTiming);
  const looping = live && !prefersReduced;
  const glowId = `spark-glow-${useId().replace(/[^\w-]/g, "")}`;

  if (flat) {
    return (
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className={className}
        aria-hidden
      >
        <motion.path
          d={`M 0 27 L ${WIDTH} 27`}
          fill="none"
          stroke="#d4d4d4"
          strokeWidth={1.6}
          strokeDasharray="3 4"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
          initial={prefersReduced ? false : { opacity: 0, scaleX: 0 }}
          animate={{
            opacity: 1,
            scaleX: 1,
            // 7 = ความยาวเส้นประหนึ่งรอบ (3 + 4) วนแล้วจึงต่อกันสนิท
            ...(looping && { strokeDashoffset: [0, -7] }),
          }}
          style={{ originX: 0 }}
          transition={{
            duration: MOTION_DURATION.slow,
            delay,
            ease: MOTION_EASE.out,
            strokeDashoffset: {
              duration: 0.9,
              ease: "linear",
              repeat: Infinity,
            },
          }}
        />
      </svg>
    );
  }

  const step = points.length > 1 ? WIDTH / (points.length - 1) : WIDTH;
  const coords = points.map((y, i) => [Math.round(i * step), y] as const);
  const linePath = coords
    .map(([x, y], i) => `${i === 0 ? "M" : "L"} ${x} ${y}`)
    .join(" ");
  const [endX, endY] = coords[coords.length - 1] ?? [WIDTH, HEIGHT];
  // เส้นยาวเกือบศูนย์ + ปลายมน = จุดกลมที่ไม่เบี้ยวตามการยืดของ viewBox
  const endDot = `M ${endX} ${endY} l 0.001 0`;
  // เริ่ม loop หลังวาดเส้นเสร็จ
  const loopDelay = delay + MOTION_DURATION.chart;
  const polygonPoints = `${coords.map(([x, y]) => `${x},${y}`).join(" ")} ${WIDTH},${HEIGHT} 0,${HEIGHT}`;

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      className={cn("overflow-visible", className)}
      aria-hidden
    >
      <motion.polygon
        points={polygonPoints}
        fill="currentColor"
        initial={prefersReduced ? { fillOpacity: 0.08 } : { fillOpacity: 0 }}
        animate={{ fillOpacity: 0.08 }}
        transition={{
          duration: MOTION_DURATION.slow,
          delay: delay + 0.22,
          ease: MOTION_EASE.out,
        }}
      />
      <motion.path
        d={linePath}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        initial={prefersReduced ? false : { pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{
          pathLength: {
            duration: MOTION_DURATION.chart,
            delay,
            ease: MOTION_EASE.out,
          },
          opacity: {
            duration: MOTION_DURATION.fast,
            delay,
            ease: MOTION_EASE.out,
          },
        }}
      />

      {looping && (
        <>
          {/* พื้นสีอีกชั้นที่เข้มและจางสลับกัน */}
          <motion.polygon
            points={polygonPoints}
            fill="currentColor"
            initial={{ fillOpacity: 0 }}
            animate={{ fillOpacity: [0, 0.1, 0] }}
            transition={{
              duration: timing.areaDuration,
              delay: loopDelay + timing.areaStart,
              ease: "easeInOut",
              repeat: Infinity,
            }}
          />

          <defs>
            <motion.linearGradient
              id={glowId}
              gradientUnits="userSpaceOnUse"
              y1={0}
              y2={0}
              initial={{ x1: -GLOW_WIDTH, x2: 0 }}
              animate={{ x1: WIDTH, x2: WIDTH + GLOW_WIDTH }}
              transition={{
                duration: timing.glowDuration,
                delay: loopDelay + timing.glowStart,
                ease: "easeInOut",
                repeat: Infinity,
                repeatDelay: timing.glowPause,
              }}
            >
              <stop offset="0%" stopColor="currentColor" stopOpacity={0} />
              <stop offset="50%" stopColor="currentColor" stopOpacity={0.55} />
              <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
            </motion.linearGradient>
          </defs>

          {/* แสงที่วิ่งตามเส้น */}
          <path
            d={linePath}
            fill="none"
            stroke={`url(#${glowId})`}
            strokeWidth={5}
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />

          {/* วงคลื่นรอบจุดล่าสุด */}
          <motion.path
            d={endDot}
            stroke="currentColor"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            initial={{ strokeWidth: 5, strokeOpacity: 0 }}
            animate={{ strokeWidth: [5, 16], strokeOpacity: [0.45, 0] }}
            transition={{
              duration: timing.ringDuration,
              delay: loopDelay + timing.ringStart,
              ease: "easeOut",
              repeat: Infinity,
              repeatDelay: timing.ringPause,
            }}
          />

          <motion.path
            d={endDot}
            stroke="currentColor"
            strokeWidth={5}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: MOTION_DURATION.fast, delay: loopDelay }}
          />
        </>
      )}
    </svg>
  );
};
