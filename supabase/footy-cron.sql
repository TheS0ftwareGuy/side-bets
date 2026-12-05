-- Update 3: run the footy-sync function every minute. Run after deploying the function.
-- The function throttles itself, so an extra call now and then does nothing. Safe to re-run.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;
select cron.unschedule(jobid) from cron.job where jobname = 'footy-sync';
select cron.schedule('footy-sync', '* * * * *', $$
  select net.http_post(
    url := 'https://gvwimdxcjgblkmtzftwt.supabase.co/functions/v1/footy-sync',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
$$);
