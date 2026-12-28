-- Todo dia às 8h (Fortaleza) o banco chama a função "avisos".
do $$ begin
  if (select count(*) from pg_available_extensions where name in ('pg_cron', 'pg_net')) = 2 then
    create extension if not exists pg_cron;
    create extension if not exists pg_net;
    perform cron.schedule('avisos-diarios', '0 11 * * *', $job$
      select net.http_post(
        url := 'https://kpwhkykfztcfjyzpyngg.supabase.co/functions/v1/avisos',
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-segredo', coalesce((select segredo_cron from public.push_config), '')),
        body := '{"acao":"diario"}'::jsonb)
    $job$);
  end if;
end $$;
