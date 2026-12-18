-- CreateTable
CREATE TABLE "orders" (
    "id" UUID NOT NULL,
    "seq" SERIAL NOT NULL,
    "companyId" UUID NOT NULL,
    "createdById" UUID NOT NULL,
    "offeringId" UUID NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'course',
    "courseId" UUID,
    "title" TEXT NOT NULL,
    "buyer" JSONB NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'IRR',
    "baseIrr" BIGINT NOT NULL,
    "discountCodeId" UUID,
    "discountCode" TEXT,
    "discountIrr" BIGINT NOT NULL DEFAULT 0,
    "charges" JSONB NOT NULL DEFAULT '[]',
    "chargesIrr" BIGINT NOT NULL DEFAULT 0,
    "totalIrr" BIGINT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'awaiting_payment',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "paidAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invoices" (
    "id" UUID NOT NULL,
    "seq" SERIAL NOT NULL,
    "orderId" UUID NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_transactions" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "amountIrr" BIGINT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "authority" TEXT,
    "referenceId" TEXT,
    "message" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verifiedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "payment_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "entitlements" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "offeringId" UUID NOT NULL,
    "courseId" UUID,
    "orderId" UUID NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "entitlements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "test_gateway_payments" (
    "authority" TEXT NOT NULL,
    "amountIrr" BIGINT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "referenceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "settledAt" TIMESTAMP(3),

    CONSTRAINT "test_gateway_payments_pkey" PRIMARY KEY ("authority")
);

-- CreateIndex
CREATE UNIQUE INDEX "orders_seq_key" ON "orders"("seq");

-- CreateIndex
CREATE INDEX "orders_companyId_createdAt_idx" ON "orders"("companyId", "createdAt");

-- CreateIndex
CREATE INDEX "orders_status_idx" ON "orders"("status");

-- CreateIndex
CREATE INDEX "orders_discountCodeId_idx" ON "orders"("discountCodeId");

-- CreateIndex
CREATE UNIQUE INDEX "invoices_seq_key" ON "invoices"("seq");

-- CreateIndex
CREATE UNIQUE INDEX "invoices_orderId_key" ON "invoices"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "payment_transactions_authority_key" ON "payment_transactions"("authority");

-- CreateIndex
CREATE UNIQUE INDEX "payment_transactions_idempotencyKey_key" ON "payment_transactions"("idempotencyKey");

-- CreateIndex
CREATE INDEX "payment_transactions_orderId_createdAt_idx" ON "payment_transactions"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "payment_transactions_status_idx" ON "payment_transactions"("status");

-- CreateIndex
CREATE UNIQUE INDEX "entitlements_orderId_key" ON "entitlements"("orderId");

-- CreateIndex
CREATE INDEX "entitlements_companyId_idx" ON "entitlements"("companyId");

-- AddForeignKey
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

