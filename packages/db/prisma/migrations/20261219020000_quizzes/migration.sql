-- AlterTable
ALTER TABLE "lessons" ADD COLUMN     "quiz" JSONB;

-- CreateTable
CREATE TABLE "quiz_attempts" (
    "id" UUID NOT NULL,
    "enrollmentId" UUID NOT NULL,
    "lessonId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "quiz" JSONB NOT NULL,
    "answers" JSONB NOT NULL,
    "correct" JSONB NOT NULL,
    "score" INTEGER NOT NULL,
    "passed" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "quiz_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "quiz_attempts_enrollmentId_lessonId_createdAt_idx" ON "quiz_attempts"("enrollmentId", "lessonId", "createdAt");

-- CreateIndex
CREATE INDEX "quiz_attempts_lessonId_idx" ON "quiz_attempts"("lessonId");

-- AddForeignKey
ALTER TABLE "quiz_attempts" ADD CONSTRAINT "quiz_attempts_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

