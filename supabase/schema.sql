-- ============================================================================
-- لقطة | متجر الكاميرات والعدسات + Decorate Your Tree
-- Supabase PostgreSQL Schema, Triggers & Row Level Security (RLS)
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. جدول الأشجار (trees)
create table if not exists public.trees (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  slug text unique not null,
  title text not null default 'شجرة أمنياتي',
  created_at timestamptz not null default now(),
  constraint trees_one_per_owner unique (owner_id)
);

-- 2. جدول الزينات والأمنيات (ornaments)
create table if not exists public.ornaments (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references public.trees(id) on delete cascade,
  type text not null check (type in ('round', 'camera', 'lens', 'flash')),
  pos_x double precision not null,
  pos_y double precision not null,
  pos_z double precision not null,
  color text not null default '#34D399',
  sender_name text not null check (char_length(trim(sender_name)) between 1 and 40),
  wish text not null check (char_length(trim(wish)) between 1 and 140),
  visitor_token text not null check (char_length(visitor_token) >= 12),
  created_at timestamptz not null default now()
);

create index if not exists idx_ornaments_tree_id on public.ornaments(tree_id);
create index if not exists idx_ornaments_visitor on public.ornaments(tree_id, visitor_token);

-- 3. جدول سلة التسوق (cart_items)
create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id text not null,
  quantity integer not null default 1 check (quantity between 1 and 99),
  updated_at timestamptz not null default now(),
  constraint cart_items_user_product_unique unique (user_id, product_id)
);

create index if not exists idx_cart_items_user_id on public.cart_items(user_id);

-- ============================================================================
-- تفعيل Row Level Security (RLS)
-- ============================================================================
alter table public.trees enable row level security;
alter table public.ornaments enable row level security;
alter table public.cart_items enable row level security;

-- سياسات جدول trees
drop policy if exists "Anyone can view trees by link" on public.trees;
create policy "Anyone can view trees by link"
  on public.trees for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated user can create own tree" on public.trees;
create policy "Authenticated user can create own tree"
  on public.trees for insert
  to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists "Owner can update own tree" on public.trees;
create policy "Owner can update own tree"
  on public.trees for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- سياسات جدول ornaments
-- 1) منع صاحب الشجرة من إضافة زينة على شجرته في قاعدة البيانات نفسها
drop policy if exists "Visitors can add ornaments to others trees" on public.ornaments;
create policy "Visitors can add ornaments to others trees"
  on public.ornaments for insert
  to anon, authenticated
  with check (
    not exists (
      select 1 from public.trees t
      where t.id = tree_id
        and t.owner_id = auth.uid()
    )
  );

-- 2) الأمنيات يقرأها صاحب الشجرة المسجّل فقط
drop policy if exists "Only tree owner can read wishes" on public.ornaments;
create policy "Only tree owner can read wishes"
  on public.ornaments for select
  to authenticated
  using (
    exists (
      select 1 from public.trees t
      where t.id = tree_id
        and t.owner_id = auth.uid()
    )
  );

-- ============================================================================
-- دالة Trigger للتحقق من حد الزينات لكل زائر ومنع المالك والتحقق من الإحداثيات
-- ============================================================================
create or replace function public.enforce_ornament_rules()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner_id uuid;
  v_count integer;
begin
  select owner_id into v_owner_id
  from public.trees
  where id = new.tree_id;

  if v_owner_id is null then
    raise exception 'TREE_NOT_FOUND';
  end if;

  if auth.uid() is not null and auth.uid() = v_owner_id then
    raise exception 'OWNER_CANNOT_DECORATE';
  end if;

  -- حد أقصى 3 زينات لكل زائر على نفس الشجرة
  select count(*) into v_count
  from public.ornaments
  where tree_id = new.tree_id
    and visitor_token = new.visitor_token;

  if v_count >= 3 then
    raise exception 'VISITOR_LIMIT_REACHED';
  end if;

  -- التحقق من ثبات الإحداثيات داخل أبعاد الشجرة الثلاثية الأبعاد
  if abs(new.pos_x) > 3.5 or new.pos_y < 0.2 or new.pos_y > 5.4 or abs(new.pos_z) > 3.5 then
    raise exception 'INVALID_ORNAMENT_COORDINATES';
  end if;

  new.sender_name := trim(new.sender_name);
  new.wish := trim(new.wish);

  return new;
end;
$$;

drop trigger if exists trg_enforce_ornament_rules on public.ornaments;
create trigger trg_enforce_ornament_rules
  before insert on public.ornaments
  for each row
  execute function public.enforce_ornament_rules();

-- ============================================================================
-- دالة RPC آمنة لعرض الزينات للزوار بدون كشف نص الأمنية (wish)
-- ============================================================================
create or replace function public.get_public_tree_ornaments(p_tree_id uuid)
returns table (
  id uuid,
  tree_id uuid,
  type text,
  pos_x double precision,
  pos_y double precision,
  pos_z double precision,
  color text,
  sender_name text,
  created_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select
    o.id,
    o.tree_id,
    o.type,
    o.pos_x,
    o.pos_y,
    o.pos_z,
    o.color,
    o.sender_name,
    o.created_at
  from public.ornaments o
  where o.tree_id = p_tree_id
  order by o.created_at asc;
$$;

grant execute on function public.get_public_tree_ornaments(uuid) to anon, authenticated;

-- سياسات جدول cart_items
drop policy if exists "Users can read own cart" on public.cart_items;
create policy "Users can read own cart"
  on public.cart_items for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own cart" on public.cart_items;
create policy "Users can insert own cart"
  on public.cart_items for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own cart" on public.cart_items;
create policy "Users can update own cart"
  on public.cart_items for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own cart" on public.cart_items;
create policy "Users can delete own cart"
  on public.cart_items for delete
  to authenticated
  using (auth.uid() = user_id);

-- 4. جدول إعدادات المتجر (store_settings) - القراءة للجميع والتعديل للأدمن فقط
create table if not exists public.store_settings (
  id text primary key default 'default',
  admin_email text not null default 'beshoy786786@gmail.com',
  config jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.store_settings enable row level security;

drop policy if exists "Anyone can read store settings" on public.store_settings;
create policy "Anyone can read store settings"
  on public.store_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "Only admin can insert store settings" on public.store_settings;
create policy "Only admin can insert store settings"
  on public.store_settings for insert
  to authenticated
  with check (lower(auth.jwt() ->> 'email') = lower(admin_email));

drop policy if exists "Only admin can update store settings" on public.store_settings;
create policy "Only admin can update store settings"
  on public.store_settings for update
  to authenticated
  using (lower(auth.jwt() ->> 'email') = lower(admin_email))
  with check (lower(auth.jwt() ->> 'email') = lower(admin_email));
