-- 扩展 feedbacks.category，支持「我要置顶/强烈推荐」「好玩求升级/变体」「操作不顺手/太难」
-- 在 Supabase Dashboard -> SQL Editor 执行本文件。
-- 注意：客户端 FeedbackApi.kt 已带兼容兜底，未执行本 SQL 前也可正常提交（自动回退到 other + 标签前缀）。

alter table public.feedbacks
  drop constraint if exists feedbacks_category_check;

alter table public.feedbacks
  add constraint feedbacks_category_check
  check (category in (
    'pin_recommend',
    'love_more',
    'crash_black',
    'stuck',
    'visual',
    'controls',
    'hard_to_find',
    'other'
  ));

drop policy if exists feedbacks_insert_anon on public.feedbacks;
create policy feedbacks_insert_anon
  on public.feedbacks
  for insert
  to anon, authenticated
  with check (
    category in (
      'pin_recommend',
      'love_more',
      'crash_black',
      'stuck',
      'visual',
      'controls',
      'hard_to_find',
      'other'
    )
    and char_length(coalesce(message, '')) <= 2000
    and coalesce(status, 'open') = 'open'
  );
