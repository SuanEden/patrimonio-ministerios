-- Uma pessoa pode ter várias funções (separadas por vírgula). Só amplia o limite.
alter table membros drop constraint if exists membros_funcao_check;
alter table membros add constraint membros_funcao_check check (funcao is null or length(funcao) <= 300);
