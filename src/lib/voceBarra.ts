// L'aspetto della barra in alto sul computer: le voci stanno in una capsula
// centrata, come sulle piattaforme di streaming, e quella della pagina aperta
// è una pillola piena. Sta qui, e non in Navbar, perché lo usano sia i link
// della barra sia i pulsanti delle tendine (MenuATendina): con due copie una
// tendina accesa finiva per non somigliare alla voce accesa accanto.

// La capsula: bordo sottile, fondo scuro semitrasparente e sfocato. Solo da
// xl, dove le voci stanno in fila: sotto c'è il menu compatto, che resta com'è.
export const CAPSULA_BARRA =
  'xl:rounded-full xl:border xl:border-white/10 xl:bg-theatre-900/70 xl:p-1 xl:shadow-lg xl:shadow-black/30 xl:backdrop-blur-md'

// La voce accesa ha il colore del proiettore col testo scuro, come i pulsanti
// principali (btn-primary): cambia col tema e resta leggibile in tutti (il
// più scuro, l'horror, dà 5:1; l'oro di partenza 10:1). Un «bianco con testo
// nero» alla Prime Video avrebbe tolto alla barra l'unico colore di Ciak.
//
// Sotto xl queste voci si vedono solo nella barra del profilo bambini, che lì
// è l'unico menu: resta com'era (riquadro scuro, testo del colore del tema),
// uguale alle voci del menu compatto.
export function classeVoceBarra(attivo: boolean): string {
  return `whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition xl:rounded-full ${
    attivo
      ? 'bg-theatre-800 text-projector xl:bg-projector xl:text-theatre-950 xl:shadow'
      : 'text-zinc-400 hover:text-zinc-100 xl:text-zinc-300 xl:hover:bg-white/10'
  }`
}

// Le icone tonde a destra (🔎 ❓ ⚙️). Un'emoji non prende il colore del testo:
// sul computer la pagina aperta si dice con un anello, perché `text-projector`
// su un'emoji non si vedeva.
export function classeIconaBarra(attivo: boolean): string {
  return `rounded-lg px-2 py-2 text-lg transition xl:h-9 xl:w-9 xl:items-center xl:justify-center xl:rounded-full xl:p-0 xl:text-base ${
    attivo ? 'text-projector xl:bg-projector/15 xl:ring-1 xl:ring-projector/70' : 'text-zinc-400 hover:text-zinc-100 xl:hover:bg-white/10'
  }`
}
