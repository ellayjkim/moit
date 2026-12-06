begin;

-- Remaining institution codes from STANDARD_CODES v0.2.
insert into public.universities (code,name) values
  ('snu','서울대학교'),
  ('skku','성균관대학교'),
  ('cau','중앙대학교'),
  ('khu','경희대학교'),
  ('hufs','한국외국어대학교'),
  ('uos','서울시립대학교'),
  ('sookmyung','숙명여자대학교'),
  ('kookmin','국민대학교'),
  ('soongsil','숭실대학교'),
  ('sejong','세종대학교'),
  ('kwangwoon','광운대학교'),
  ('seoultech','서울과학기술대학교'),
  ('sungshin','성신여자대학교'),
  ('dongduk','동덕여자대학교'),
  ('duksung','덕성여자대학교'),
  ('swu','서울여자대학교'),
  ('smu','상명대학교'),
  ('knua','한국예술종합학교'),
  ('snue','서울교육대학교');

commit;
