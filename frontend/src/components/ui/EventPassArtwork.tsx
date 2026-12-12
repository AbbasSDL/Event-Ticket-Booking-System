interface EventPassArtworkProps {
  accentColor?: string
  eventCode?: string
}

export default function EventPassArtwork({
  accentColor = '#a4abb5',
  eventCode = 'GLOBAL',
}: EventPassArtworkProps) {
  return (
    <div
      aria-hidden="true"
      className="event-pass-float relative mx-auto h-64 w-full max-w-md sm:h-72"
    >
      <div
        className="absolute inset-[12%] rounded-[50%] border bg-white/10"
        style={{
          borderColor: `${accentColor}66`,
          boxShadow: `0 0 42px ${accentColor}25`,
          transform: 'rotateX(66deg) rotateZ(-20deg)',
        }}
      />
      <div
        className="absolute inset-[20%] rounded-[50%] border border-white/60"
        style={{
          boxShadow: `inset 0 0 24px ${accentColor}20`,
          transform: 'rotateX(66deg) rotateZ(25deg)',
        }}
      />
      <span
        className="absolute left-[17%] top-[24%] h-4 w-4 rounded-full bg-white shadow-lg shadow-black/20"
        style={{ boxShadow: `0 0 22px ${accentColor}99` }}
      />
      <span
        className="absolute right-[18%] top-[34%] h-2.5 w-2.5 rounded-full bg-white shadow-lg shadow-black/20"
        style={{ boxShadow: `0 0 18px ${accentColor}99` }}
      />
      <span
        className="absolute bottom-[22%] right-[26%] h-3.5 w-3.5 rounded-full bg-white shadow-lg shadow-black/20"
        style={{ boxShadow: `0 0 20px ${accentColor}99` }}
      />
      <div className="absolute left-1/2 top-1/2 w-52 -translate-x-1/2 -translate-y-1/2 rotate-[-9deg] rounded-2xl border border-white/80 bg-white/75 p-5 shadow-2xl shadow-slate-950/15 backdrop-blur-xl dark:border-white/15 dark:bg-slate-900/65">
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-ink">Eventide</span>
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: accentColor }} />
        </div>
        <p className="mt-5 text-lg font-semibold leading-tight tracking-tight text-ink">
          GLOBAL
          <br />
          <span className="font-normal tracking-[0.15em] text-ink-muted">EVENT PASS</span>
        </p>
        <div className="mt-5 flex items-center justify-between border-t border-border/80 pt-3">
          <span className="text-[9px] font-semibold tracking-[0.2em] text-ink-muted">
            {eventCode}
          </span>
          <span className="flex gap-0.5" aria-hidden="true">
            {[1, 2, 3, 4, 5, 6, 7].map((bar) => (
              <span
                className="h-4 w-0.5 bg-ink/60"
                key={bar}
                style={{ opacity: bar % 2 === 0 ? 0.4 : 0.9 }}
              />
            ))}
          </span>
        </div>
      </div>
    </div>
  )
}
