-- CreateEnum
CREATE TYPE "BookingSource" AS ENUM ('WEB', 'WALK_IN');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('PENDING_DEPOSIT', 'BOOKED', 'COMPLETED', 'NO_SHOW', 'EXPIRED', 'CANCELLED');

-- CreateTable
CREATE TABLE "bookings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "pitch_id" UUID NOT NULL,
    "source" "BookingSource" NOT NULL,
    "status" "BookingStatus" NOT NULL,
    "customer_name" TEXT NOT NULL,
    "customer_phone" TEXT,
    "start_at" TIMESTAMPTZ(3) NOT NULL,
    "end_at" TIMESTAMPTZ(3) NOT NULL,
    "total_amount" INTEGER NOT NULL,
    "cancel_reason" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pitch_blocks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "pitch_id" UUID NOT NULL,
    "start_at" TIMESTAMPTZ(3) NOT NULL,
    "end_at" TIMESTAMPTZ(3) NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pitch_blocks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "occupancies" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "unit_pitch_id" UUID NOT NULL,
    "pitch_id" UUID NOT NULL,
    "during" tstzrange NOT NULL,
    "booking_id" UUID,
    "block_id" UUID,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "occupancies_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "bookings_code_key" ON "bookings"("code");

-- CreateIndex
CREATE INDEX "bookings_pitch_id_start_at_idx" ON "bookings"("pitch_id", "start_at");

-- CreateIndex
CREATE INDEX "pitch_blocks_pitch_id_start_at_idx" ON "pitch_blocks"("pitch_id", "start_at");

-- CreateIndex
CREATE INDEX "occupancies_booking_id_idx" ON "occupancies"("booking_id");

-- CreateIndex
CREATE INDEX "occupancies_block_id_idx" ON "occupancies"("block_id");

-- CreateIndex
CREATE INDEX "occupancies_pitch_id_idx" ON "occupancies"("pitch_id");

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_pitch_id_fkey" FOREIGN KEY ("pitch_id") REFERENCES "pitches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pitch_blocks" ADD CONSTRAINT "pitch_blocks_pitch_id_fkey" FOREIGN KEY ("pitch_id") REFERENCES "pitches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "occupancies" ADD CONSTRAINT "occupancies_unit_pitch_id_fkey" FOREIGN KEY ("unit_pitch_id") REFERENCES "pitches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "occupancies" ADD CONSTRAINT "occupancies_pitch_id_fkey" FOREIGN KEY ("pitch_id") REFERENCES "pitches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "occupancies" ADD CONSTRAINT "occupancies_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "occupancies" ADD CONSTRAINT "occupancies_block_id_fkey" FOREIGN KEY ("block_id") REFERENCES "pitch_blocks"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- QT-01: no two active bookings or blocks share a physical pitch at the same time.
ALTER TABLE "occupancies"
  ADD CONSTRAINT "occupancies_no_overlap"
    EXCLUDE USING gist ("unit_pitch_id" WITH =, "during" WITH &&) WHERE ("active"),
  ADD CONSTRAINT "occupancies_not_empty" CHECK (NOT isempty("during")),
  ADD CONSTRAINT "occupancies_one_owner" CHECK (num_nonnulls("booking_id", "block_id") = 1);
ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_range" CHECK ("start_at" < "end_at"),
  ADD CONSTRAINT "bookings_total_amount" CHECK ("total_amount" >= 0);
ALTER TABLE "pitch_blocks" ADD CONSTRAINT "pitch_blocks_range" CHECK ("start_at" < "end_at");

-- Business parameters (QT-05).
INSERT INTO "system_configs" ("key", "value") VALUES
  ('booking_min_lead_minutes', '120'),
  ('booking_max_days_ahead', '30');
