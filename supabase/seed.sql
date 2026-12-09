INSERT INTO public.types (type_name) VALUES
  ('Hoodie'),
  ('Jaket'),
  ('Jeans'),
  ('Kaos'),
  ('Kemeja')
ON CONFLICT (type_name) DO NOTHING;

INSERT INTO public.grades (grade_name, sort_order, is_default) VALUES
  ('Grade S', 0, false),
  ('Grade A', 1, true),
  ('Grade B', 2, true),
  ('Grade C', 3, true),
  ('Reject', 99, false)
ON CONFLICT (grade_name) DO NOTHING;
