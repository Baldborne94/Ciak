// hls.js «light»: la stessa API senza lingue alternative, sottotitoli e DRM,
// che le conversioni di Jellyfin non usano (una lingua per flusso, i
// sottotitoli li disegna Ciak). Il pacchetto non ne dichiara i tipi.
declare module 'hls.js/light' {
  export * from 'hls.js'
  export { default } from 'hls.js'
}
