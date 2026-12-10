// Sopra il video fermo, finché i sottotitoli non arrivano (vedi
// attesaSottotitoli): si dice perché non parte, e si può partire subito.
export default function AttesaSottotitoli({ onGuarda }: { onGuarda: () => void }) {
  return (
    <div role="status" className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/60 text-center">
      <p className="text-sm text-zinc-200 sm:text-base">Preparo i sottotitoli…</p>
      <button type="button" onClick={onGuarda} className="rounded-xl bg-theatre-950/90 px-4 py-2 text-sm text-zinc-100 shadow-reel">
        ▶ Guarda senza aspettare
      </button>
    </div>
  )
}
