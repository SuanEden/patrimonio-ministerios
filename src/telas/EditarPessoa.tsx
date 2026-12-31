import { useState, type FormEvent } from 'react'
import type { Contexto } from '../lib/contexto'
import { cliente } from '../lib/dados'
import { avisar } from '../lib/interacao'
import { CATEGORIAS } from '../lib/completar'
import type { Membro } from '../lib/tipos'
import { CampoFuncao } from './CampoFuncao'

type Opcao = [string, string, string]

/** Função, área e, para liderados, o que a pessoa pode mudar. Líder e coordenadores. */
export function EditarPessoa({ ctx, m, fechar }: { ctx: Contexto; m: Membro; fechar: () => void }) {
  const [funcao, setFuncao] = useState(m.funcao ?? '')
  const [area, setArea] = useState(m.area ?? '')
  const [perm, setPerm] = useState<string[]>(m.permissoes ?? [])
  const [erro, setErro] = useState('')
  const areas = [...new Set(ctx.membros.map(x => x.area).filter(Boolean) as string[])]
  const categorias = [...new Set([...ctx.equipamentos.map(e => e.categoria).filter(Boolean) as string[], ...CATEGORIAS, ...perm.filter(p => p.startsWith('equip:') && p !== 'equip:*').map(p => p.slice(6))])]
  const gerais: Opcao[] = [
    ['equip:*', 'Todos os equipamentos', 'cadastrar, editar e emprestar'],
    ['escalas', 'Escalas e eventos', 'montar e mudar'],
    ['orcamentos', 'Orçamentos', 'criar e editar'],
  ]
  const porCategoria = categorias.map((c): Opcao => [`equip:${c}`, c, 'equipamentos dessa categoria'])
  const chave = ([k, t, s]: Opcao) => <label key={k} className="chave"><span><strong>{t}</strong><small>{s}</small></span>
    <input type="checkbox" role="switch" checked={perm.includes(k)} onChange={e => setPerm(e.target.checked ? [...perm, k] : perm.filter(x => x !== k))} /></label>

  async function salvar(ev: FormEvent) {
    ev.preventDefault()
    const { error } = await cliente().from('membros').update({ funcao: funcao.trim() || null, area: area.trim() || null, ...(ctx.ehLider && m.papel === 'leitor' ? { permissoes: perm } : {}) }).eq('id', m.id)
    if (error) return setErro(error.message.includes('membros_funcao_check') ? 'Funções demais: falta rodar no Supabase a atualização de várias funções.' : 'Não foi possível salvar.')
    await ctx.recarregar(); avisar('Salvo'); fechar()
  }

  return (
    <form className="funcao-aba" onSubmit={salvar}>
      <section>
        <h3>O que faz no ministério</h3>
        <CampoFuncao ctx={ctx} valor={funcao} mudar={setFuncao} emLinha />
      </section>
      <section>
        <h3>Área no organograma</h3>
        <input aria-label="Área no organograma" maxLength={60} list="areas" placeholder="Som, Transmissão…" value={area} onChange={e => setArea(e.target.value)} />
        <datalist id="areas">{areas.map(a => <option key={a} value={a} />)}</datalist>
      </section>
      {ctx.ehLider && <section>
        <h3>O que pode mudar no sistema</h3>
        {m.papel === 'leitor' ? <>
          <p className="muted">Sem marcar nada, a pessoa só consulta.</p>
          {gerais.map(chave)}
          <details open={perm.some(p => p.startsWith('equip:') && p !== 'equip:*')}>
            <summary>Só algumas categorias de equipamento</summary>
            {porCategoria.map(chave)}
          </details>
        </> : <p className="muted">Líder e coordenador já podem mudar o ministério.</p>}
      </section>}
      {erro && <p className="erro" role="alert">{erro}</p>}
      <button className="btn salvar">Salvar função</button>
    </form>
  )
}
