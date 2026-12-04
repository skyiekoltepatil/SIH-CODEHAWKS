-- Migration 0002: Enable zero-cost inline document storage in D1 USERS_DB (no R2 card required)
ALTER TABLE user_documents ADD COLUMN file_data_url TEXT;
