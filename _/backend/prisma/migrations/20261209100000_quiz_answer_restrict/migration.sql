-- Do not cascade-delete answers when a question is removed (preserves finished attempt data).
ALTER TABLE "QuizAnswer" DROP CONSTRAINT IF EXISTS "QuizAnswer_questionId_fkey";
ALTER TABLE "QuizAnswer" ADD CONSTRAINT "QuizAnswer_questionId_fkey"
  FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE RESTRICT ON UPDATE CASCADE;