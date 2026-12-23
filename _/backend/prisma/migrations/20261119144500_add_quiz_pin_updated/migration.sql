-- pin + updatedAt (были в schema, но не в init migration)
ALTER TABLE "Quiz" ADD COLUMN IF NOT EXISTS "pin" TEXT;
ALTER TABLE "Quiz" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE UNIQUE INDEX IF NOT EXISTS "Quiz_pin_key" ON "Quiz"("pin");