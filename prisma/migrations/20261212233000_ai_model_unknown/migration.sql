-- Analyses saved before model tracking existed got the default
-- "keyword" even though the source is AI. Mark their model as unknown.
UPDATE "MatchAnalysis" SET model = 'unknown' WHERE source = 'AI' AND model = 'keyword';
