// Sotto il lettore, al computer: i tasti che servono, secondo cosa c'è.
export default function AiutoTastiera({ sottotitoli, serie }: { sottotitoli: boolean; serie: boolean }) {
  return (
    <p className="text-xs text-zinc-500">
      Dalla tastiera: spazio pausa · ← → 10 secondi · F schermo intero · M audio{sottotitoli && ' · C sottotitoli · G/H sottotitoli prima/dopo'}
      {serie && ' · S salta la sigla · N episodio dopo · P episodio prima'}
    </p>
  )
}
