-- إنجاز — محفظة على السيرفر (تحويل فلوس بين المستخدمين)
-- كل الدوال SECURITY DEFINER، والجداول RLS مقفولة: مفيش قراءة ولا كتابة مباشرة،
-- كل حاجة بتعدي على الدوال دي بس.

/* ---------- 1) مفتاح الاسم: توحيد قبل المقارنة ---------- */
create or replace function public.name_key(p text)
returns text language sql immutable as $fn$
  select nullif(btrim(
    regexp_replace(
      translate(
        lower(regexp_replace(coalesce(p, ''), '[\u064B-\u0652\u0640\u0670\u200C\u200D]', '', 'g')),
        'أإآٱىة', 'اااايه'
      ),
      '\s+', ' ', 'g'
    )
  ), '')
$fn$;

/* ---------- 2) الجداول ---------- */
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_key text not null unique,
  pin_salt text not null,
  pin_hash text not null,
  balance bigint not null default 0 check (balance >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.wallet_deltas (
  account_id uuid not null references public.accounts(id) on delete cascade,
  ref text not null,
  amount bigint not null,
  note text,
  created_at timestamptz not null default now(),
  primary key (account_id, ref)
);

create table if not exists public.wallet_transfers (
  id bigserial primary key,
  from_id uuid not null references public.accounts(id),
  to_id uuid not null references public.accounts(id),
  from_name text not null,
  to_name text not null,
  amount bigint not null check (amount > 0),
  note text,
  created_at timestamptz not null default now()
);
create index if not exists wallet_transfers_from_idx on public.wallet_transfers(from_id, id desc);
create index if not exists wallet_transfers_to_idx on public.wallet_transfers(to_id, id desc);

alter table public.accounts enable row level security;
alter table public.wallet_deltas enable row level security;
alter table public.wallet_transfers enable row level security;

/* ---------- 3) المصادقة: الاسم + الرقم السري ---------- */
create or replace function public.wallet_auth(p_name text, p_pin text)
returns public.accounts language plpgsql security definer set search_path to 'public' as $fn$
declare acc public.accounts; k text;
begin
  k := public.name_key(p_name);
  if k is null then raise exception 'no_account' using errcode = 'P0001'; end if;
  select * into acc from public.accounts where name_key = k for update;
  if not found then raise exception 'no_account' using errcode = 'P0001'; end if;
  if encode(sha256(convert_to(acc.pin_salt || coalesce(p_pin, ''), 'UTF8')), 'hex') <> acc.pin_hash then
    raise exception 'bad_pin' using errcode = 'P0001';
  end if;
  return acc;
end $fn$;

/* ---------- 4) حجز الاسم ---------- */
create or replace function public.wallet_claim(p_name text, p_pin text, p_seed bigint default 0)
returns jsonb language plpgsql security definer set search_path to 'public' as $fn$
declare n text; k text; s text; acc public.accounts; seed bigint;
begin
  n := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  if char_length(n) < 2 or char_length(n) > 24 then
    return jsonb_build_object('ok', false, 'reason', 'bad_name');
  end if;
  if coalesce(p_pin, '') !~ '^[0-9]{4,8}$' then
    return jsonb_build_object('ok', false, 'reason', 'bad_pin');
  end if;
  k := public.name_key(n);
  if k is null then return jsonb_build_object('ok', false, 'reason', 'bad_name'); end if;
  if exists (select 1 from public.accounts where name_key = k) then
    return jsonb_build_object('ok', false, 'reason', 'name_taken');
  end if;
  seed := greatest(0, coalesce(p_seed, 0));
  s := gen_random_uuid()::text;
  insert into public.accounts (name, name_key, pin_salt, pin_hash, balance)
  values (n, k, s, encode(sha256(convert_to(s || p_pin, 'UTF8')), 'hex'), seed)
  returning * into acc;
  insert into public.wallet_deltas (account_id, ref, amount, note)
  values (acc.id, 'seed', seed, 'رصيد البداية');
  return jsonb_build_object('ok', true, 'name', acc.name, 'balance', acc.balance);
exception when unique_violation then
  return jsonb_build_object('ok', false, 'reason', 'name_taken');
end $fn$;

/* ---------- 5) حالة الحساب + سجل التحويلات ---------- */
create or replace function public.wallet_state(p_name text, p_pin text)
returns jsonb language plpgsql security definer set search_path to 'public' as $fn$
declare acc public.accounts; tr jsonb;
begin
  acc := public.wallet_auth(p_name, p_pin);
  select coalesce(jsonb_agg(x order by (x->>'id')::bigint desc), '[]'::jsonb) into tr
  from (
    select jsonb_build_object(
      'id', t.id, 'from', t.from_name, 'to', t.to_name,
      'amount', t.amount, 'note', t.note, 'at', t.created_at
    ) as x
    from public.wallet_transfers t
    where t.from_id = acc.id or t.to_id = acc.id
    order by t.id desc
    limit 40
  ) s;
  return jsonb_build_object('ok', true, 'name', acc.name, 'balance', acc.balance, 'transfers', tr);
exception when others then
  return jsonb_build_object('ok', false, 'reason', case when sqlerrm = 'bad_pin' then 'bad_pin' else 'no_account' end);
end $fn$;

/* ---------- 6) مزامنة أرباح/مصروفات الجهاز ---------- */
-- سقف يومي للإضافة من الجهاز: ٥٠٠ جنيه — يحمي من قيد محلي متلاعب بيه.
create or replace function public.wallet_delta_batch(p_name text, p_pin text, p_items jsonb)
returns jsonb language plpgsql security definer set search_path to 'public' as $fn$
declare acc public.accounts; it jsonb; r text; amt bigint; applied jsonb := '[]'::jsonb;
        cap bigint := 50000; used bigint;
begin
  acc := public.wallet_auth(p_name, p_pin);
  select coalesce(sum(amount), 0) into used from public.wallet_deltas
   where account_id = acc.id and amount > 0 and created_at >= date_trunc('day', now());
  for it in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    r := it->>'ref';
    amt := coalesce((it->>'amount')::bigint, 0);
    if r is null or amt = 0 then continue; end if;
    if exists (select 1 from public.wallet_deltas where account_id = acc.id and ref = r) then
      applied := applied || to_jsonb(r);
      continue;
    end if;
    if amt > 0 and used + amt > cap then
      return jsonb_build_object('ok', false, 'reason', 'daily_cap', 'applied', applied, 'balance', acc.balance);
    end if;
    if acc.balance + amt < 0 then
      return jsonb_build_object('ok', false, 'reason', 'insufficient', 'applied', applied, 'balance', acc.balance);
    end if;
    insert into public.wallet_deltas (account_id, ref, amount, note)
    values (acc.id, r, amt, left(coalesce(it->>'note', ''), 120));
    update public.accounts set balance = balance + amt, updated_at = now() where id = acc.id
    returning * into acc;
    if amt > 0 then used := used + amt; end if;
    applied := applied || to_jsonb(r);
  end loop;
  return jsonb_build_object('ok', true, 'applied', applied, 'balance', acc.balance);
exception when others then
  return jsonb_build_object('ok', false, 'reason', case when sqlerrm = 'bad_pin' then 'bad_pin' else 'no_account' end);
end $fn$;

/* ---------- 7) التحويل ---------- */
create or replace function public.wallet_transfer(p_name text, p_pin text, p_to text, p_amount bigint, p_note text default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $fn$
declare acc public.accounts; dst public.accounts; k text; tid bigint; at timestamptz;
begin
  acc := public.wallet_auth(p_name, p_pin);
  if p_amount is null or p_amount <= 0 then
    return jsonb_build_object('ok', false, 'reason', 'bad_amount');
  end if;
  if p_amount > 10000000 then
    return jsonb_build_object('ok', false, 'reason', 'over_limit');
  end if;
  k := public.name_key(p_to);
  if k is null then return jsonb_build_object('ok', false, 'reason', 'no_recipient'); end if;
  select * into dst from public.accounts where name_key = k for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'no_recipient'); end if;
  if dst.id = acc.id then return jsonb_build_object('ok', false, 'reason', 'self'); end if;
  if acc.balance < p_amount then
    return jsonb_build_object('ok', false, 'reason', 'insufficient', 'balance', acc.balance);
  end if;
  update public.accounts set balance = balance - p_amount, updated_at = now() where id = acc.id
  returning * into acc;
  update public.accounts set balance = balance + p_amount, updated_at = now() where id = dst.id;
  insert into public.wallet_transfers (from_id, to_id, from_name, to_name, amount, note)
  values (acc.id, dst.id, acc.name, dst.name, p_amount, left(coalesce(p_note, ''), 140))
  returning id, created_at into tid, at;
  return jsonb_build_object('ok', true, 'balance', acc.balance, 'to', dst.name,
                            'amount', p_amount, 'id', tid, 'at', at);
exception when others then
  return jsonb_build_object('ok', false, 'reason',
    case when sqlerrm = 'bad_pin' then 'bad_pin' else 'no_account' end);
end $fn$;

/* ---------- 8) هل الاسم موجود؟ (للتحقق قبل التحويل) ---------- */
create or replace function public.wallet_lookup(p_name text)
returns jsonb language plpgsql security definer set search_path to 'public' as $fn$
declare k text; n text;
begin
  k := public.name_key(p_name);
  if k is null then return jsonb_build_object('ok', true, 'exists', false); end if;
  select name into n from public.accounts where name_key = k;
  return jsonb_build_object('ok', true, 'exists', n is not null, 'name', n);
end $fn$;

/* ---------- 9) الصلاحيات ---------- */
revoke all on function public.wallet_auth(text, text) from public;
grant execute on function public.name_key(text) to anon, authenticated;
grant execute on function public.wallet_claim(text, text, bigint) to anon, authenticated;
grant execute on function public.wallet_state(text, text) to anon, authenticated;
grant execute on function public.wallet_delta_batch(text, text, jsonb) to anon, authenticated;
grant execute on function public.wallet_transfer(text, text, text, bigint, text) to anon, authenticated;
grant execute on function public.wallet_lookup(text) to anon, authenticated;

notify pgrst, 'reload schema';
