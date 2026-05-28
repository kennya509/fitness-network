/*
  Warnings:

  - You are about to drop the column `rating` on the `Trainer` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Gym" ADD COLUMN     "description" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "image_url" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Trainer" DROP COLUMN "rating";

-- CreateTable
CREATE TABLE "Equipment" (
    "id" SERIAL NOT NULL,
    "gymId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "gif_url" TEXT NOT NULL,
    "muscles" TEXT NOT NULL,
    "is_unique" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Equipment_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "Equipment" ADD CONSTRAINT "Equipment_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
