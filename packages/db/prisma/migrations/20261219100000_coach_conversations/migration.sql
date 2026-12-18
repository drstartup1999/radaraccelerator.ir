-- CreateTable
CREATE TABLE "coach_conversations" (
    "id" UUID NOT NULL,
    "enrollmentId" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "programId" UUID NOT NULL,
    "subject" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "startedBy" TEXT NOT NULL,
    "createdById" UUID NOT NULL,
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastFromCompany" BOOLEAN NOT NULL DEFAULT true,
    "resolvedById" UUID,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "coach_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "coach_messages" (
    "id" UUID NOT NULL,
    "conversationId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "fromCompany" BOOLEAN NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "coach_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "coach_conversations_companyId_idx" ON "coach_conversations"("companyId");

-- CreateIndex
CREATE INDEX "coach_conversations_programId_status_idx" ON "coach_conversations"("programId", "status");

-- CreateIndex
CREATE INDEX "coach_messages_conversationId_createdAt_idx" ON "coach_messages"("conversationId", "createdAt");

-- AddForeignKey
ALTER TABLE "coach_messages" ADD CONSTRAINT "coach_messages_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "coach_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

