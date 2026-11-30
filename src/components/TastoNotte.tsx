// Il tasto della modalità notte nella barra del lettore. Dove il suono non si
// può elaborare (il file diretto dal server di casa) resta, spento, e dice il
// perché: sparire farebbe credere che la modalità non esista più.

interface Props {
  attiva: boolean
  disponibile: boolean
  alterna: () => void
}

export default function TastoNotte({ attiva, disponibile, alterna }: Props) {
  const spiegazione = !disponibile
    ? 'Modalità notte: non si può con questo video, che arriva dal server di casa così com’è'
    : attiva
      ? 'Modalità notte accesa: voci più chiare, esplosioni più basse'
      : 'Modalità notte: voci più chiare, esplosioni più basse'
  return (
    <button
      type="button"
      aria-label="Modalità notte"
      aria-pressed={disponibile && attiva}
      title={spiegazione}
      disabled={!disponibile}
      onClick={alterna}
      className={`flex min-h-10 min-w-10 items-center justify-center rounded-lg text-lg transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40 ${
        disponibile && attiva ? 'bg-white/15 text-amber-200' : ''
      }`}
    >
      🌙
    </button>
  )
}
