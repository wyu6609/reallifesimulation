// Only sample successive frames requested by active movement or B1.
// Paused tabs, modal dialogs and idle animations must not lower the resolution.
export function createFrameMonitor() {
  let average, samples, slow, fast, severe
  function reset() {
    average = 17
    samples = slow = fast = severe = 0
  }
  reset()
  return {
    reset,
    sample(ms, tier) {
      if (!(ms >= 3) || !Number.isFinite(ms)) {
        reset()
        return tier
      }
      // A shader compilation spike is transient. A run of very slow frames
      // warrants a fast step down, even on a software renderer below 6 FPS.
      severe = ms > 72 ? severe + 1 : 0
      average += (Math.min(ms, 80) - average) * .08
      if (tier > 0 && severe >= 4) return tier - 1
      if (++samples < 12) return tier
      slow = average > 27 ? slow + 1 : 0
      fast = average < 18.9 ? fast + 1 : 0
      if (slow >= 21 && tier > 0) return tier - 1
      if (fast > 160 && tier < 3) return tier + 1
      return tier
    }
  }
}
