export function NeonBackground() {
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      {/* Gradient blobs */}
      <div className="absolute -top-40 -left-40 h-[520px] w-[520px] rounded-full bg-neon-violet/40 blur-[140px]" />
      <div className="absolute top-1/3 -right-40 h-[520px] w-[520px] rounded-full bg-neon-magenta/30 blur-[140px]" />
      <div className="absolute -bottom-40 left-1/3 h-[420px] w-[420px] rounded-full bg-neon-cyan/25 blur-[160px]" />

      {/* Animated grid */}
      <div className="absolute inset-0 grid-bg animate-gridMove opacity-60" />

      {/* Scanlines */}
      <div className="absolute inset-0 scanlines opacity-70" />

      {/* Vignette */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_0%,rgba(0,0,0,0.55)_80%)]" />
    </div>
  )
}
