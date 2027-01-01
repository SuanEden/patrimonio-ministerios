import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { cliente } from '../lib/dados'
import { avisar, confirmarExclusao } from '../lib/interacao'
import { linkWhatsApp } from '../lib/orcamento'

interface Grupo { id: string; nome: string; link: string }

/** O WhatsApp não aceita texto pronto num link de grupo: o botão copia a mensagem e abre o grupo para colar. */
export function EnviarGrupo({ ministerioId, texto, podeMudar, enviado }: { ministerioId: string; texto: string; podeMudar: boolean; enviado?: () => void }) {
  const [grupos, setGrupos] = useState<Grupo[] | null>(null)
  const [nome, setNome] = useState('')
  const [link, setLink] = useState('')
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    const r = await cliente().from('grupos').select('id, nome, link').eq('ministerio_id', ministerioId).order('nome')
    setGrupos(Array.isArray(r.data) ? r.data as Grupo[] : [])
  }, [ministerioId])
  useEffect(() => { void carregar() }, [carregar])

  async function abrir(g: Grupo) {
    setErro('')
    window.open(g.link, '_blank', 'noopener,noreferrer')
    try { await navigator.clipboard.writeText(texto); avisar(`Mensagem copiada: cole no grupo ${g.nome}`); enviado?.() }
    catch { setErro('Não foi possível copiar. Use “Copiar mensagem” e cole no grupo.') }
  }
  async function guardar(ev: FormEvent) {
    ev.preventDefault()
    setErro('')
    const limpo = link.trim()
    if (!limpo.startsWith('https://chat.whatsapp.com/')) return setErro('O link de um grupo começa com https://chat.whatsapp.com/')
    const { error } = await cliente().from('grupos').insert({ ministerio_id: ministerioId, nome: nome.trim(), link: limpo })
    if (error) return setErro('Não foi possível guardar o link. Falta rodar no Supabase a atualização dos grupos.')
    setNome(''); setLink(''); avisar('Grupo guardado'); await carregar()
  }
  async function tirar(g: Grupo) {
    if (!await confirmarExclusao(`Tirar o link do grupo ${g.nome}?`, 'Tirar')) return
    await cliente().from('grupos').delete().eq('id', g.id)
    await carregar()
  }

  const novo = (
    <form className="grupo-novo" onSubmit={guardar}>
      <label>Nome do grupo<input required maxLength={60} placeholder="Jovens, Adolescentes…" value={nome} onChange={e => setNome(e.target.value)} /></label>
      <label>Link do grupo<input required inputMode="url" placeholder="https://chat.whatsapp.com/…" value={link} onChange={e => setLink(e.target.value)} /></label>
      <button className="btn btn-sec">Guardar grupo</button>
    </form>
  )

  if (!grupos) return null
  return (
    <section className="card enviar-grupo" aria-label="Enviar para o grupo">
      <h2>Enviar para o grupo</h2>
      {erro && <p className="erro" role="alert">{erro}</p>}
      {grupos.map(g => <div key={g.id} className="grupo">
        <button type="button" className="btn btn-zap" onClick={() => void abrir(g)}>Copiar e abrir {g.nome}</button>
        {podeMudar && <button type="button" className="btn btn-sec" aria-label={`Tirar o grupo ${g.nome}`} onClick={() => void tirar(g)}>✕</button>}
      </div>)}
      {grupos.length === 0 && <p className="muted">{podeMudar ? 'Este ministério ainda não tem grupo. Cole o link do convite abaixo.' : 'Este ministério ainda não tem grupo cadastrado.'}</p>}
      <a className="btn btn-sec" href={linkWhatsApp(texto)} target="_blank" rel="noopener noreferrer" onClick={() => enviado?.()}>Escolher a conversa no WhatsApp</a>
      {podeMudar && (grupos.length === 0 ? novo : <details><summary>Adicionar outro grupo</summary>{novo}</details>)}
    </section>
  )
}
