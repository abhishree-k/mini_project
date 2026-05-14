/**
 * sdk/signals.ts  –  CIV browser signal collector (Day 2)
 *
 * Tracks:
 *   - mousemove   → velocity (px/s)
 *   - keydown/up  → dwell time (ms key is held)
 *   - visibilitychange → active_tab flag
 *   - scroll      → scroll pattern (avg px/s over flush window)
 *
 * Payload flushed every 5 s:
 *   POST /api/signals  { Authorization: Bearer <token> }
 *   Body: {
 *     session_id,
 *     ip: "client",
 *     ua: navigator.userAgent,
 *     mouse_velocity,     // avg px/s over window, null if no movement
 *     keystroke_dwell,    // avg dwell ms over window, null if no keys
 *     scroll_pattern,     // avg px/s over window, null if no scroll
 *     active_tab,         // !document.hidden at flush time
 *     timestamp,          // Unix ms
 *   }
 *
 * Usage:
 *   const stop = startSignalCollection(sessionId, token);
 *   // later:
 *   stop();
 */

export interface SignalPayload {
  session_id: string;
  ip: "client";
  ua: string;
  mouse_velocity: number | null;
  keystroke_dwell: number | null;
  scroll_pattern: number | null;
  active_tab: boolean;
  timestamp: number;
}

// ─── Accumulator buckets (reset after each flush) ─────────────────────────

interface Bucket {
  mouseVelocities: number[];
  keyDwells: number[];
  scrollSpeeds: number[];
}

function emptyBucket(): Bucket {
  return { mouseVelocities: [], keyDwells: [], scrollSpeeds: [] };
}

function avg(arr: number[]): number | null {
  if (arr.length === 0) return null;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

// ─── Public API ───────────────────────────────────────────────────────────

/**
 * Start collecting browser signals and flushing to /api/signals.
 * Returns a stop function — call it to clean up listeners and cancel the timer.
 */
export function startSignalCollection(
  sessionId: string,
  token: string
): () => void {
  let bucket = emptyBucket();

  // ── Mouse velocity ──────────────────────────────────────────────────
  let lastX = 0, lastY = 0, lastMouseT = 0;

  function onMouseMove(e: MouseEvent) {
    const now = Date.now();
    if (lastMouseT !== 0) {
      const dt = now - lastMouseT;
      if (dt > 0) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        const dist = Math.sqrt(dx * dx + dy * dy);
        bucket.mouseVelocities.push((dist / dt) * 1_000); // px/s
      }
    }
    lastX = e.clientX;
    lastY = e.clientY;
    lastMouseT = now;
  }

  // ── Keystroke dwell ─────────────────────────────────────────────────
  const pendingKeys = new Map<string, number>(); // key → keydown timestamp

  function onKeyDown(e: KeyboardEvent) {
    if (!pendingKeys.has(e.code)) {
      pendingKeys.set(e.code, Date.now());
    }
  }

  function onKeyUp(e: KeyboardEvent) {
    const t = pendingKeys.get(e.code);
    if (t !== undefined) {
      const dwell = Date.now() - t;
      if (dwell > 0 && dwell < 2_000) { // sanity cap at 2 s
        bucket.keyDwells.push(dwell);
      }
      pendingKeys.delete(e.code);
    }
  }

  // ── Scroll pattern ──────────────────────────────────────────────────
  let lastScrollY = window.scrollY, lastScrollT = 0;

  function onScroll() {
    const now = Date.now();
    if (lastScrollT !== 0) {
      const dt = now - lastScrollT;
      if (dt > 0) {
        const dy = Math.abs(window.scrollY - lastScrollY);
        bucket.scrollSpeeds.push((dy / dt) * 1_000); // px/s
      }
    }
    lastScrollY = window.scrollY;
    lastScrollT = now;
  }

  // ── Register listeners ───────────────────────────────────────────────
  window.addEventListener("mousemove", onMouseMove, { passive: true });
  window.addEventListener("keydown",   onKeyDown,   { passive: true });
  window.addEventListener("keyup",     onKeyUp,     { passive: true });
  window.addEventListener("scroll",    onScroll,    { passive: true });

  // ── Flush ───────────────────────────────────────────────────────────
  async function flush() {
    const payload: SignalPayload = {
      session_id:      sessionId,
      ip:              "client",
      ua:              navigator.userAgent,
      mouse_velocity:  avg(bucket.mouseVelocities),
      keystroke_dwell: avg(bucket.keyDwells),
      scroll_pattern:  avg(bucket.scrollSpeeds),
      active_tab:      !document.hidden,
      timestamp:       Date.now(),
    };

    bucket = emptyBucket(); // reset immediately (don't wait for fetch)

    try {
      await fetch("/api/signals", {
        method:  "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization:  `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
    } catch {
      // Best-effort — drop on network error in dev/offline mode
    }
  }

  const timer = setInterval(flush, 5_000);

  // ── Stop function ───────────────────────────────────────────────────
  return function stop() {
    clearInterval(timer);
    window.removeEventListener("mousemove", onMouseMove);
    window.removeEventListener("keydown",   onKeyDown);
    window.removeEventListener("keyup",     onKeyUp);
    window.removeEventListener("scroll",    onScroll);
    // Final flush (fire-and-forget)
    flush().catch(() => {});
  };
}
