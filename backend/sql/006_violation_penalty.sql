-- Migration 006: Violation Penalty Score on Exam Attempts
-- Giữ nguyên total_score (điểm bài làm gốc) và tách riêng penalty_score / penalty_mode
-- Điểm chính thức = GREATEST(0, total_score - penalty_score)

ALTER TABLE exam_attempts
  ADD COLUMN IF NOT EXISTS penalty_score NUMERIC(6,2) NOT NULL DEFAULT 0
    CHECK (penalty_score >= 0),
  ADD COLUMN IF NOT EXISTS penalty_mode VARCHAR(24) NOT NULL DEFAULT 'none'
    CHECK (penalty_mode IN ('none', 'percent_25', 'percent_50', 'zero', 'custom'));
