-- ONLY the separately approved, freshly created Staging DB. Never use production.
INSERT INTO feedback(id,type,content) VALUES('phase2-synthetic-smoke-v1','idea','[DEMO-SYNTHETIC] 隔離 Staging CRUD 驗收資料。');
SELECT id,type,content FROM feedback WHERE id='phase2-synthetic-smoke-v1';
UPDATE feedback SET content='[DEMO-SYNTHETIC] 隔離 Staging 更新驗收資料。' WHERE id='phase2-synthetic-smoke-v1';
SELECT id,type,content FROM feedback WHERE id='phase2-synthetic-smoke-v1';
-- Read again in a NEW invocation/connection before the following approved deletion.
-- DELETE FROM feedback WHERE id='phase2-synthetic-smoke-v1';
