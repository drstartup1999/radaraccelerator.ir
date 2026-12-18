-- CreateTable
CREATE TABLE "offerings" (
    "id" UUID NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'course',
    "courseId" UUID,
    "priceIrr" BIGINT,
    "currency" TEXT NOT NULL DEFAULT 'IRR',
    "status" TEXT NOT NULL DEFAULT 'draft',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "offerings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "offering_changes" (
    "id" UUID NOT NULL,
    "offeringId" UUID NOT NULL,
    "priceIrr" BIGINT,
    "status" TEXT NOT NULL,
    "byId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "offering_changes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "finance_settings" (
    "id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "byId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "finance_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "discount_codes" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "kind" TEXT NOT NULL,
    "percentBp" INTEGER,
    "amountIrr" BIGINT,
    "maxDiscountIrr" BIGINT,
    "validFrom" DATE,
    "validTo" DATE,
    "maxUses" INTEGER,
    "oncePerCompany" BOOLEAN NOT NULL DEFAULT true,
    "audience" TEXT NOT NULL DEFAULT 'all',
    "companyId" UUID,
    "courseIds" UUID[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "discount_codes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "offerings_courseId_key" ON "offerings"("courseId");

-- CreateIndex
CREATE INDEX "offerings_status_idx" ON "offerings"("status");

-- CreateIndex
CREATE INDEX "offering_changes_offeringId_createdAt_idx" ON "offering_changes"("offeringId", "createdAt");

-- CreateIndex
CREATE INDEX "finance_settings_kind_createdAt_idx" ON "finance_settings"("kind", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "discount_codes_code_key" ON "discount_codes"("code");

-- AddForeignKey
ALTER TABLE "offering_changes" ADD CONSTRAINT "offering_changes_offeringId_fkey" FOREIGN KEY ("offeringId") REFERENCES "offerings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

