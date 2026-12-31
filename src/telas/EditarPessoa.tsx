import { useState, type FormEvent } from 'react'
import type { Contexto } from '../lib/contexto'
import { cliente } from '../lib/dados'
import { avisar } from '../lib/interacao'
import { CATEGORIAS } from '../lib/completar'
import type { Membro } from '../lib/tipos'
import { CampoFuncao } from './CampoFuncao'
import { TambemEm } from './TambemEm'

/** Função, área e, para liderados, o que a pessoa pode mudar. Líder e coordenadores. */
export function EditarPessoa({ ctx, m, fechar }: { ctx: Contexto; m: Membro; fechar: () => void }) {
  const [funcao, setFuncao] = useState(m.funcao ?? '')
  const [area, setArea] = useState(m.area ?? '')
  const [perm, setPerm] = useState<string[]>(m.permissoes ?? [])
  const [erro, setErro] = useState('')
  const [tambem, setTambem] = useState<string[]>([])
  const areas = [...new Set(ctx.membros.map(x => x.area).filter(Boolean) as string[])]
  const categorias = [...new Set([...ctx.equipamentos.map(e => e.categoria).filter(Boolean) as string[], ...CATEGORIAS, ...perm.filter(p => p.startsWith('equip:') && p !== 'equip:*').map(p => p.slice(6))])]
  const opcoes: [string, string, string][] = [
    ['equip:*', 'Todos os equipamentos', 'cadastrar, editar e emprestar'],
    ...categorias.map((c): [string, string, string] => [`equip:${c}`, `Equipamentos de ${c}`, 'só dessa categoria']),
    ['escalas', 'Escalas e eventos', 'montar e mudar'],
    ['orcamentos', 'Orçamentos', 'criar e editar'],
  ]

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    const { error } = await cliente().from('membros').update({ funcao: funcao.trim() || null, area: area.trim() || null, ...(ctx.ehLider && m.papel === 'leitor' ? { permissoes: perm } : {}) }).eq('id', m.id)
    if (error) return setErro(error.message.includes('membros_funcao_check') ? 'Funções demais: falta rodar no Supabase a atualização de várias funções.' : 'Não foi possível salvar.')
    const falhas: string[] = []
    let jaEstava = false
    for (const id of tambem) {
      const r = await cliente().from('membros').insert({ ministerio_id: id, nome: m.nome, email: m.email, telefone: m.telefone, papel: 'leitor' })
      if (r.error?.message.includes('membros_email_unico')) jaEstava = true
      else if (r.error) falhas.push(ctx.outrosQueLidero.find(v => v.ministerio.id === id)!.ministerio.nome)
    }
    if (falhas.length) return setErro(`Salvo aqui, mas não entrou em: ${falhas.join(', ')}.`)
    await ctx.recarregar(); avisar(jaEstava ? 'Salvo. Em algum ministério ela já estava.' : 'Salvo'); fechar()
  }

  return (
    <form className="form-grande editar-pessoa" onSubmit={salvar}>
      <div className="grade">
        <CampoFuncao ctx={ctx} valor={funcao} mudar={setFuncao} emLinha />
        <label>Área (para o organograma)<input maxLength={60} list="areas" placeholder="Som, Transmissão…" value={area} onChange={e => setArea(e.target.value)} /></label>
        <datalist id="areas">{areas.map(a => <option key={a} value={a} />)}</datalist>
      </div>
      {!ctx.ehLider ? null : m.papel === 'leitor' ? <>
        <p className="muted">O que esse membro pode mudar. Sem marcar nada, ela só vê.</p>
        {opcoes.map(([k, t, s]) => (
          <label key={k} className="chave"><span><strong>{t}</strong><small>{s}</small></span>
            <input type="checkbox" role="switch" checked={perm.includes(k)} onChange={e => setPerm(e.target.checked ? [...perm, k] : perm.filter(x => x !== k))} /></label>
        ))}
      </> : <p className="muted">Líder e coordenador já podem mudar o ministério. As permissões separadas valem para liderados.</p>}
      {!ctx.ehLider ? null : m.email ? <TambemEm opcoes={ctx.outrosQueLidero} marcados={tambem} mudar={setTambem} />
        : ctx.outrosQueLidero.length > 0 && <p className="muted">Para colocar em outro ministério, o membro precisa de e-mail.</p>}
      {erro && <p className="erro" role="alert">{erro}</p>}
      <div className="acoes"><button className="btn">Salvar</button><button type="button" className="btn btn-sec" onClick={fechar}>Cancelar</button></div>
    </form>
  )
}
