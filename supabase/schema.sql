-- ============================================================
-- العطار × جليل — قاعدة البيانات الكاملة
-- شغّل هذا الملف كاملًا مرة واحدة في Supabase > SQL Editor
-- قبل التشغيل: عدّل البريدين في قسم "الحسابان المعتمدان" بالأسفل
-- ============================================================

-- ---------- الحسابان المعتمدان (لا يمكن لأي بريد آخر إنشاء حساب) ----------
create table public.allowed_emails (
  email text primary key,
  display_name text not null,
  slug text not null unique check (slug in ('yousef','galil'))
);
alter table public.allowed_emails enable row level security; -- بدون سياسات = مغلق على العملاء

create table public.workspace (
  id int primary key default 1 check (id = 1),
  name text not null default 'العطار × جليل',
  quote_of_day_id uuid,
  quote_of_day_date date
);
insert into public.workspace default values;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  slug text not null unique check (slug in ('yousef','galil')),
  created_at timestamptz not null default now()
);

create table public.user_settings (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  notify_study boolean not null default true,
  notify_tasks boolean not null default true,
  notify_quotes boolean not null default true,
  notify_notes boolean not null default true,
  notify_goal boolean not null default true,
  browser_push boolean not null default false,
  daily_goal_hours numeric(4,1) not null default 4
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  task_date date not null,
  position int not null default 1,
  subject text not null default '',
  lesson text not null default '',
  details text not null default '',
  start_time time,
  end_time time,
  done boolean not null default false,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index tasks_user_date_idx on public.tasks(user_id, task_date);

create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  subject text not null default '',
  details text not null default '',
  status text not null default 'studying' check (status in ('studying','break','finished')),
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  break_started_at timestamptz,
  paused_seconds int not null default 0,
  duration_seconds int not null default 0
);
-- جلسة واحدة مفتوحة فقط لكل شخص (يمنع التداخل وتكرار الاحتساب)
create unique index one_open_session_per_user on public.study_sessions(user_id) where status <> 'finished';
create index study_sessions_user_started_idx on public.study_sessions(user_id, started_at desc);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  is_shared boolean not null default false,
  title text not null default '',
  body text not null default '',
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  text text not null,
  author text not null default '',
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create table public.quote_favorites (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  quote_id uuid not null references public.quotes(id) on delete cascade,
  primary key (user_id, quote_id)
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  type text not null,
  message text not null,
  link text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, created_at desc);

-- ---------- دوال مساعدة ----------
create function public.is_member() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from public.profiles where id = auth.uid()) $$;

create function public.server_now() returns timestamptz
language sql stable as $$ select now() $$;

-- منع إنشاء أي حساب خارج القائمة المعتمدة + إنشاء الملف الشخصي تلقائيًا
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare a public.allowed_emails;
begin
  select * into a from public.allowed_emails where lower(email) = lower(new.email);
  if not found then
    raise exception 'هذا البريد غير معتمد لدخول مساحة العمل';
  end if;
  insert into public.profiles(id, display_name, slug) values (new.id, a.display_name, a.slug);
  insert into public.user_settings(user_id) values (new.id);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.touch_updated_at() returns trigger language plpgsql as
$$ begin new.updated_at = now(); return new; end $$;
create trigger notes_touch before update on public.notes
  for each row execute function public.touch_updated_at();

create function public.notes_guard() returns trigger language plpgsql as $$
begin
  if new.owner_id <> old.owner_id then raise exception 'لا يمكن تغيير مالك النوت'; end if;
  if new.is_shared <> old.is_shared and auth.uid() <> old.owner_id then
    raise exception 'فقط صاحب النوت يغيّر نوعها';
  end if;
  return new;
end $$;
create trigger notes_guard_trg before update on public.notes
  for each row execute function public.notes_guard();

-- ---------- المؤقت: كل الحسابات على الخادم فقط ----------
create function public.start_study(p_subject text default '', p_details text default '')
returns public.study_sessions language plpgsql security definer set search_path = public as $$
declare s public.study_sessions;
begin
  if not public.is_member() then raise exception 'غير مسموح'; end if;
  select * into s from public.study_sessions where user_id = auth.uid() and status <> 'finished';
  if found then return s; end if;          -- جلسة مفتوحة بالفعل: نعيدها دون تكرار
  begin
    insert into public.study_sessions(user_id, subject, details)
    values (auth.uid(), coalesce(p_subject,''), coalesce(p_details,'')) returning * into s;
  exception when unique_violation then
    select * into s from public.study_sessions where user_id = auth.uid() and status <> 'finished';
  end;
  return s;
end $$;

create function public.pause_study() returns public.study_sessions
language plpgsql security definer set search_path = public as $$
declare s public.study_sessions;
begin
  if not public.is_member() then raise exception 'غير مسموح'; end if;
  update public.study_sessions set status = 'break', break_started_at = now()
   where user_id = auth.uid() and status = 'studying' returning * into s;
  if found then return s; end if;
  select * into s from public.study_sessions where user_id = auth.uid() and status = 'break';
  if not found then raise exception 'لا توجد جلسة جارية'; end if;
  return s;
end $$;

create function public.resume_study() returns public.study_sessions
language plpgsql security definer set search_path = public as $$
declare s public.study_sessions;
begin
  if not public.is_member() then raise exception 'غير مسموح'; end if;
  update public.study_sessions
     set paused_seconds = paused_seconds + greatest(0, extract(epoch from now() - break_started_at)::int),
         status = 'studying', break_started_at = null
   where user_id = auth.uid() and status = 'break' returning * into s;
  if found then return s; end if;
  select * into s from public.study_sessions where user_id = auth.uid() and status = 'studying';
  if not found then raise exception 'لا توجد جلسة جارية'; end if;
  return s;
end $$;

create function public.finish_study() returns public.study_sessions
language plpgsql security definer set search_path = public as $$
declare s public.study_sessions;
begin
  if not public.is_member() then raise exception 'غير مسموح'; end if;
  select * into s from public.study_sessions where user_id = auth.uid() and status <> 'finished' for update;
  if not found then
    select * into s from public.study_sessions where user_id = auth.uid() order by started_at desc limit 1;
    if not found then raise exception 'لا توجد جلسة'; end if;
    return s;                                -- أُنهيت من قبل: لا نحتسب شيئًا مرتين
  end if;
  update public.study_sessions
     set paused_seconds = paused_seconds + case when status = 'break'
           then greatest(0, extract(epoch from now() - break_started_at)::int) else 0 end,
         ended_at = now(), status = 'finished', break_started_at = null
   where id = s.id returning * into s;
  update public.study_sessions
     set duration_seconds = greatest(0, extract(epoch from ended_at - started_at)::int - paused_seconds)
   where id = s.id returning * into s;
  return s;
end $$;

create function public.study_totals() returns table(uid uuid, seconds bigint)
language sql stable security invoker as $$
  select s.user_id, coalesce(sum(s.duration_seconds), 0)::bigint
  from public.study_sessions s where s.status = 'finished' group by s.user_id
$$;

-- ---------- الإشعارات (تُنشأ بالتريجر فقط، لا يكتبها العميل) ----------
create function public.notify_other(p_actor uuid, p_type text, p_msg text, p_link text)
returns void language plpgsql security definer set search_path = public as $$
declare r record; ok boolean;
begin
  for r in select id from public.profiles where id <> p_actor loop
    select case p_type
             when 'study_start' then notify_study when 'study_end' then notify_study
             when 'task_done' then notify_tasks when 'quote_added' then notify_quotes
             when 'note_shared' then notify_notes else true end
      into ok from public.user_settings where user_id = r.id;
    if coalesce(ok, true) then
      insert into public.notifications(user_id, actor_id, type, message, link)
      values (r.id, p_actor, p_type, p_msg, p_link);
    end if;
  end loop;
end $$;

create function public.pname(p uuid) returns text language sql stable security definer set search_path = public as
$$ select display_name from public.profiles where id = p $$;

create function public.trg_session_notify() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.notify_other(new.user_id, 'study_start', public.pname(new.user_id) || ' بدأ المذاكرة الآن', '#/live');
  elsif tg_op = 'UPDATE' and old.status <> 'finished' and new.status = 'finished' then
    perform public.notify_other(new.user_id, 'study_end',
      public.pname(new.user_id) || ' أنهى جلسة مذاكرة (' ||
      (new.duration_seconds / 3600) || ' س ' || ((new.duration_seconds % 3600) / 60) || ' د)', '#/history');
  end if;
  return new;
end $$;
create trigger session_notify after insert or update on public.study_sessions
  for each row execute function public.trg_session_notify();

create function public.trg_task_notify() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not old.done and new.done then
    new.done_at = coalesce(new.done_at, now());
    perform public.notify_other(new.user_id, 'task_done',
      public.pname(new.user_id) || ' أكمل مهمة' || case when new.subject <> '' then ': ' || new.subject else '' end, '#/tasks');
  end if;
  return new;
end $$;
create trigger task_notify before update on public.tasks
  for each row execute function public.trg_task_notify();

create function public.trg_quote_notify() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.created_by is not null then
    perform public.notify_other(new.created_by, 'quote_added', public.pname(new.created_by) || ' أضاف اقتباسًا جديدًا', '#/quotes');
  end if;
  return new;
end $$;
create trigger quote_notify after insert on public.quotes
  for each row execute function public.trg_quote_notify();

create function public.trg_note_notify() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.is_shared then
    perform public.notify_other(new.owner_id, 'note_shared', public.pname(new.owner_id) || ' أضاف نوت مشتركة', '#/notes');
  end if;
  return new;
end $$;
create trigger note_notify after insert on public.notes
  for each row execute function public.trg_note_notify();

-- تذكير هدف اليوم (يحتاج جدولة، انظر آخر الملف)
create function public.send_goal_reminders() returns void language sql security definer set search_path = public as $$
  insert into public.notifications(user_id, type, message, link)
  select p.id, 'goal_reminder',
         'تذكير بهدف اليوم: ' || us.daily_goal_hours || ' ساعات، أنجزت ' ||
         round(coalesce(sum(s.duration_seconds), 0) / 3600.0, 1) || ' ساعة حتى الآن', '#/live'
  from public.profiles p
  join public.user_settings us on us.user_id = p.id
  left join public.study_sessions s on s.user_id = p.id and s.status = 'finished'
       and (s.started_at at time zone 'Africa/Cairo')::date = (now() at time zone 'Africa/Cairo')::date
  where us.notify_goal
  group by p.id, us.daily_goal_hours
$$;

-- ---------- صلاحيات التنفيذ ----------
revoke execute on function public.notify_other(uuid,text,text,text) from public, anon, authenticated;
revoke execute on function public.send_goal_reminders() from public, anon, authenticated;
revoke execute on function public.start_study(text,text), public.pause_study(),
  public.resume_study(), public.finish_study() from public, anon;
grant execute on function public.start_study(text,text), public.pause_study(),
  public.resume_study(), public.finish_study(), public.study_totals(), public.server_now() to authenticated;

-- ---------- Row Level Security ----------
alter table public.workspace enable row level security;
alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.tasks enable row level security;
alter table public.study_sessions enable row level security;
alter table public.notes enable row level security;
alter table public.quotes enable row level security;
alter table public.quote_favorites enable row level security;
alter table public.notifications enable row level security;

create policy ws_select on public.workspace for select to authenticated using (public.is_member());
create policy ws_update on public.workspace for update to authenticated using (public.is_member()) with check (public.is_member());

create policy profiles_select on public.profiles for select to authenticated using (public.is_member());

create policy settings_select on public.user_settings for select to authenticated using (user_id = auth.uid());
create policy settings_update on public.user_settings for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- المهام: الاثنان يشاهدان، وكل شخص يعدّل مهامه فقط (والحذف قبل الإكمال فقط)
create policy tasks_select on public.tasks for select to authenticated using (public.is_member());
create policy tasks_insert on public.tasks for insert to authenticated with check (public.is_member() and user_id = auth.uid());
create policy tasks_update on public.tasks for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy tasks_delete on public.tasks for delete to authenticated using (user_id = auth.uid() and done = false);

-- الجلسات: قراءة فقط للعميل، والكتابة عبر الدوال فقط (منع التلاعب بالساعات)
create policy sessions_select on public.study_sessions for select to authenticated using (public.is_member());

create policy notes_select on public.notes for select to authenticated using (public.is_member() and (is_shared or owner_id = auth.uid()));
create policy notes_insert on public.notes for insert to authenticated with check (public.is_member() and owner_id = auth.uid());
create policy notes_update on public.notes for update to authenticated using (public.is_member() and (is_shared or owner_id = auth.uid())) with check (public.is_member() and (is_shared or owner_id = auth.uid()));
create policy notes_delete on public.notes for delete to authenticated using (public.is_member() and (is_shared or owner_id = auth.uid()));

create policy quotes_all on public.quotes for all to authenticated using (public.is_member()) with check (public.is_member());
create policy fav_all on public.quote_favorites for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy notif_select on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notif_update on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke update on public.notifications from authenticated;
grant update (read) on public.notifications to authenticated;

-- ---------- Realtime ----------
alter publication supabase_realtime add table
  public.tasks, public.study_sessions, public.notes, public.quotes, public.notifications, public.workspace;

-- ============================================================
-- الحسابان المعتمدان — عدّل البريدين ثم شغّل
-- ============================================================
insert into public.allowed_emails(email, display_name, slug) values
  ('PUT_YOUSEF_EMAIL@example.com', 'يوسف العطار', 'yousef'),
  ('PUT_GALIL_EMAIL@example.com',  'جليل',        'galil');

-- اقتباس البداية (من مثالك)
insert into public.quotes(text, author, created_by) values ('النعيم لا يُدرك بالنعيم', '', null);

-- ============================================================
-- اختياري: تذكير هدف اليوم تلقائيًا الساعة 6 مساءً بتوقيت القاهرة (4 م UTC)
-- فعّل إضافة pg_cron من Database > Extensions ثم شغّل:
-- select cron.schedule('goal-reminder', '0 16 * * *', $$select public.send_goal_reminders()$$);
-- ============================================================
