-- Etapa 2: doação, limpeza, foto antes do empréstimo e repasse. Só avança.
alter table equipamentos
  add column if not exists origem text check (origem in ('comprado', 'doado')),
  add column if not exists doador text check (doador is null or length(doador) <= 120),
  add column if not exists limpeza_cada_dias integer check (limpeza_cada_dias is null or limpeza_cada_dias between 1 and 3650),
  add column if not exists ultima_limpeza date;

alter table documentos drop constraint if exists documentos_categoria_check;
alter table documentos add constraint documentos_categoria_check
  check (categoria in ('nota_fiscal', 'manual', 'garantia', 'laudo', 'outro', 'termo_doacao'));

alter type tipo_movimentacao add value if not exists 'repasse';
alter table movimentacoes add column if not exists local_destino text check (local_destino is null or length(local_destino) <= 80);

create or replace function aplicar_movimentacao() returns trigger
language plpgsql set search_path = public as $$
declare
  e equipamentos%rowtype;
begin
  select * into e from equipamentos where id = new.equipamento_id for update;
  if e.tipo = 'patrimonio' then
    if new.quantidade <> 1 then raise exception 'Item patrimoniado movimenta uma unidade.'; end if;
    case new.tipo
      when 'retirada' then
        if e.situacao <> 'disponivel' then raise exception 'O equipamento não está disponível.'; end if;
        if not new.termo_aceito then raise exception 'É preciso aceitar o termo de responsabilidade para retirar.'; end if;
        -- Pedido entre ministérios (gravado pelo próprio banco) não passa por aqui como 'authenticated'.
        if new.foto_path is null and current_user = 'authenticated' then raise exception 'É preciso tirar uma foto do equipamento antes de emprestar.'; end if;
        update equipamentos set situacao = 'em_uso', responsavel_id = coalesce(new.membro_id, responsavel_id)
          where id = e.id or anexado_a = e.id;
      when 'repasse' then
        if e.situacao <> 'em_uso' then raise exception 'O equipamento não está em uso.'; end if;
        if new.membro_id is null then raise exception 'É preciso escolher para quem repassar.'; end if;
        if new.foto_path is null then raise exception 'É preciso tirar uma foto do equipamento antes de repassar.'; end if;
        update equipamentos set responsavel_id = new.membro_id where id = e.id or (anexado_a = e.id and situacao = 'em_uso');
      when 'devolucao' then
        if e.situacao <> 'em_uso' then raise exception 'O equipamento não está em uso.'; end if;
        update equipamentos set situacao = 'disponivel' where id = e.id or (anexado_a = e.id and situacao = 'em_uso');
        if new.conservacao_apos is not null then
          update equipamentos set conservacao = new.conservacao_apos where id = e.id;
        end if;
      when 'manutencao' then
        update equipamentos set situacao = 'manutencao' where id = e.id;
      when 'retorno_manutencao' then
        if e.situacao <> 'manutencao' then raise exception 'O equipamento não está em manutenção.'; end if;
        update equipamentos set situacao = 'disponivel', ultima_manutencao = current_date where id = e.id;
        if new.conservacao_apos is not null then
          update equipamentos set conservacao = new.conservacao_apos where id = e.id;
        end if;
      when 'baixa' then
        update equipamentos set situacao = 'baixado' where id = e.id;
      else
        raise exception 'Entrada/saída de quantidade vale só para consumíveis.';
    end case;
  else
    case new.tipo
      when 'entrada' then
        update equipamentos set quantidade = quantidade + new.quantidade where id = e.id;
      when 'saida', 'retirada' then
        if e.quantidade < new.quantidade then raise exception 'Quantidade insuficiente no estoque.'; end if;
        update equipamentos set quantidade = quantidade - new.quantidade where id = e.id;
      when 'devolucao' then
        update equipamentos set quantidade = quantidade + new.quantidade where id = e.id;
      when 'baixa' then
        if e.quantidade < new.quantidade then raise exception 'Quantidade insuficiente no estoque.'; end if;
        update equipamentos set quantidade = quantidade - new.quantidade where id = e.id;
      else
        raise exception 'Manutenção vale só para itens patrimoniados.';
    end case;
  end if;
  return new;
end $$;

-- Quem está com o item agora: a última retirada ou repasse.
create or replace view emprestimos_abertos with (security_invoker = true) as
select distinct on (m.equipamento_id)
  m.equipamento_id, m.ministerio_id, m.membro_id, m.devolucao_prevista, m.criado_em as retirado_em, m.local_destino
from movimentacoes m
join equipamentos e on e.id = m.equipamento_id
where m.tipo::text in ('retirada', 'repasse') and e.tipo = 'patrimonio' and e.situacao = 'em_uso'
order by m.equipamento_id, m.criado_em desc;
