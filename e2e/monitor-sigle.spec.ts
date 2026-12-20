import { test, expect } from '@playwright/test'
import { signIn, mockSupabase, mockTmdb, E2E_USER } from './support/mocks'

test('il monitor delle sigle distingue segnalazioni e correzioni senza toccare la visione', async ({page}) => {
  await signIn(page)
  await mockTmdb(page)
  const db = await mockSupabase(page, {user_streaming: ['Serie S01E01.mkv','Serie S01E02.mkv'].map((nome_file,i)=>({
    user_id:E2E_USER.id,drive_file_id:'jf-'+i,nome_file,media_type:'tv',posizione:123,
  }))})
  await page.route('**/api/stato-sigle',route=>{
    const nomi = route.request().postDataJSON()
    return route.fulfill({ json:{ totale:10,analizzati:5, sigle:4,code:5,entrambi:4,errori:0,ambigui:0,
      campioni:1,corretti:1,daVerificare:1,inAttesa:1,aggiornato:Date.now(),ultimo:Date.now(),
      dettagli:nomi.length ? [
        {indice:0,motivi:['Sigla assente'],campione:false,corretto:false},
        {indice:1,motivi:[],campione:true,corretto:true,corrette:['inizio'],inizio:{da:0,a:85}},
      ]:[] } })
  })
  await page.goto('/settings')
  const sezione = page.getByRole('region',{name:'Monitoraggio delle sigle'})
  await expect(sezione.getByRole('progressbar')).toHaveAttribute('value','5')
  await sezione.getByRole('button',{name:/Mostra episodi/}).click()
  await expect(sezione.getByText('Sigla assente')).toBeVisible()
  await sezione.getByRole('button',{name:'Corretti'}).click()
  await expect(sezione.getByText('Serie S01E02.mkv')).toBeVisible()
  await expect(sezione.getByText(/Sigla 0:00 – 1:25/)).toBeVisible()
  await sezione.getByRole('searchbox').fill('altro')
  await expect(sezione.getByText(/Nessun episodio/)).toBeVisible()
  expect(db.writes.filter(w=>w.table==='user_streaming')).toEqual([])
})
