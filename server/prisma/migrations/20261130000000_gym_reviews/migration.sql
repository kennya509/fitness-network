CREATE TABLE "GymReview" (
    "gymId" INTEGER NOT NULL REFERENCES "Gym"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "authorKey" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "stars" INTEGER NOT NULL CHECK ("stars" BETWEEN 1 AND 5),
    "text" TEXT NOT NULL DEFAULT '',
    "demo" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    PRIMARY KEY ("gymId", "authorKey")
);
