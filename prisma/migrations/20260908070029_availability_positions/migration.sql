-- CreateTable
CREATE TABLE "AvailabilityPosition" (
    "id" SERIAL NOT NULL,
    "availabilityId" INTEGER NOT NULL,
    "positionId" INTEGER NOT NULL,

    CONSTRAINT "AvailabilityPosition_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AvailabilityPosition_positionId_idx" ON "AvailabilityPosition"("positionId");

-- CreateIndex
CREATE UNIQUE INDEX "AvailabilityPosition_availabilityId_positionId_key" ON "AvailabilityPosition"("availabilityId", "positionId");

-- AddForeignKey
ALTER TABLE "AvailabilityPosition" ADD CONSTRAINT "AvailabilityPosition_availabilityId_fkey" FOREIGN KEY ("availabilityId") REFERENCES "Availability"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AvailabilityPosition" ADD CONSTRAINT "AvailabilityPosition_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES "Position"("id") ON DELETE CASCADE ON UPDATE CASCADE;
