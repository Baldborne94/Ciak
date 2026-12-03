// «Vai a» sotto la testata della scheda: episodi, trailer, cast… La scheda è
// lunga, e ciò che si cercava stava a due o tre schermate di distanza.
//
// Pulsanti e non àncore: un «#cast» nell'indirizzo lo riporterebbe in cima
// ScrollManager, che a ogni cambio d'indirizzo torna all'inizio.
export default function IndiceScheda({ voci }: { voci: { id: string; label: string }[] }) {
  if (voci.length < 2) return null
  const vai = (id: string) => {
    const meno = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    document.getElementById(id)?.scrollIntoView({ behavior: meno ? 'auto' : 'smooth', block: 'start' })
  }
  return (
    <nav aria-label="Vai a" className="-mt-4 flex flex-wrap gap-2">
      {voci.map((v) => (
        <button
          key={v.id}
          type="button"
          onClick={() => vai(v.id)}
          className="rounded-full border border-theatre-700 bg-theatre-900/60 px-3 py-1.5 text-sm text-zinc-300 transition hover:border-projector/40 hover:text-projector"
        >
          {v.label}
        </button>
      ))}
    </nav>
  )
}
