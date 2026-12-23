create extension if not exists vector with schema extensions;

create table if not exists public.procedure_sections (
  id text primary key,
  procedure_id uuid not null,
  procedure_title text not null,
  section_type text not null,
  content text not null,
  source_url text not null,
  content_hash text not null,
  embedding extensions.vector(1024) not null,
  updated_at timestamptz not null default now()
);

create index if not exists procedure_sections_procedure_id_idx
  on public.procedure_sections (procedure_id);

create index if not exists procedure_sections_embedding_idx
  on public.procedure_sections using hnsw (embedding extensions.vector_cosine_ops);

alter table public.procedure_sections enable row level security;
revoke all on public.procedure_sections from anon, authenticated;
grant all on public.procedure_sections to service_role;

create or replace function public.match_procedure_sections(
  query_embedding extensions.vector(1024),
  match_count integer default 5,
  filter_procedure_id uuid default null
)
returns table (
  id text,
  procedure_id uuid,
  procedure_title text,
  section_type text,
  content text,
  source_url text,
  similarity real
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select
    sections.id,
    sections.procedure_id,
    sections.procedure_title,
    sections.section_type,
    sections.content,
    sections.source_url,
    (1 - (sections.embedding <=> query_embedding))::real as similarity
  from public.procedure_sections as sections
  where filter_procedure_id is null
    or sections.procedure_id = filter_procedure_id
  order by sections.embedding <=> query_embedding
  limit least(greatest(match_count, 1), 8);
$$;

revoke all on function public.match_procedure_sections(extensions.vector, integer, uuid) from public, anon, authenticated;
grant execute on function public.match_procedure_sections(extensions.vector, integer, uuid) to service_role;

create or replace function public.prune_procedure_sections(active_section_ids text[])
returns void
language sql
security invoker
set search_path = public
as $$
  delete from public.procedure_sections
  where not (id = any(active_section_ids));
$$;

revoke all on function public.prune_procedure_sections(text[]) from public, anon, authenticated;
grant execute on function public.prune_procedure_sections(text[]) to service_role;
