import { createContext, useContext, useEffect, useRef, useState } from "react"
import { flushSync } from "react-dom"

type Theme = "dark" | "light" | "system"

type ThemeProviderProps = {
  children: React.ReactNode
  defaultTheme?: Theme
  storageKey?: string
}

type ThemeProviderState = {
  theme: Theme
  setTheme: (theme: Theme) => void
}

const initialState: ThemeProviderState = {
  theme: "system",
  setTheme: () => null,
}

const ThemeProviderContext = createContext<ThemeProviderState>(initialState)

const resolveTheme = (theme: Theme) => {
  if (theme !== "system") return theme
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

const applyTheme = (theme: Theme) => {
  const root = window.document.documentElement
  root.classList.remove("light", "dark")
  root.classList.add(resolveTheme(theme))
}

export function ThemeProvider({
  children,
  defaultTheme = "system",
  storageKey = "vite-ui-theme",
  ...props
}: ThemeProviderProps) {
  const [theme, setTheme] = useState<Theme>(
    () => (localStorage.getItem(storageKey) as Theme) || defaultTheme
  )

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  // จุดที่กดล่าสุด ใช้เป็นจุดกำเนิดของวงกลม (กดด้วยคีย์บอร์ดใช้ปุ่มที่โฟกัสแทน)
  const pointer = useRef<{ x: number; y: number } | null>(null)
  const latestTransition = useRef<object | null>(null)

  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      pointer.current = { x: event.clientX, y: event.clientY }
    }
    const onKey = () => {
      pointer.current = null
    }
    window.addEventListener("pointerdown", onPointer, true)
    window.addEventListener("keydown", onKey, true)
    return () => {
      window.removeEventListener("pointerdown", onPointer, true)
      window.removeEventListener("keydown", onKey, true)
    }
  }, [])

  const revealOrigin = () => {
    if (pointer.current) return pointer.current
    const rect = document.activeElement?.getBoundingClientRect()
    return rect
      ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      : { x: window.innerWidth, y: 0 }
  }

  const changeTheme = (next: Theme) => {
    localStorage.setItem(storageKey, next)

    // เบราว์เซอร์เก่า ผู้ใช้ปิดการเคลื่อนไหว หรือสีไม่เปลี่ยน: สลับทันที
    if (
      typeof document.startViewTransition !== "function" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      resolveTheme(next) === resolveTheme(theme)
    ) {
      setTheme(next)
      return
    }

    const { x, y } = revealOrigin()
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
    const root = document.documentElement

    // วงกลมถูกคุมด้วย CSS (index.css) ตั้งแต่เฟรมแรก จึงไม่มีช่วงที่สีใหม่โผล่เต็มจอก่อน
    // ไปมืด: วงกลมมืดขยายออก / ไปสว่าง: ภาพมืดเดิมหดกลับเข้าจุดที่กด
    root.style.setProperty("--reveal-x", `${x}px`)
    root.style.setProperty("--reveal-y", `${y}px`)
    root.style.setProperty("--reveal-r", `${radius}px`)
    root.classList.add("theme-reveal")
    root.classList.toggle("theme-shrink", resolveTheme(next) === "light")

    const transition = document.startViewTransition(() => {
      flushSync(() => setTheme(next))
      applyTheme(next)
    })
    latestTransition.current = transition

    // ถูกข้ามเพราะกดสลับซ้ำเร็ว ๆ: ธีมเปลี่ยนแล้ว ไม่ต้องทำอะไร
    transition.ready.catch(() => undefined)
    void transition.finished.finally(() => {
      if (latestTransition.current === transition) root.classList.remove("theme-reveal", "theme-shrink")
    })
  }

  const value = { theme, setTheme: changeTheme }

  return (
    <ThemeProviderContext.Provider {...props} value={value}>
      {children}
    </ThemeProviderContext.Provider>
  )
}

export const useTheme = () => {
  const context = useContext(ThemeProviderContext)

  if (context === undefined)
    throw new Error("useTheme must be used within a ThemeProvider")

  return context
}
