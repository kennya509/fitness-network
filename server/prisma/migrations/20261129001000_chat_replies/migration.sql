ALTER TABLE "ChatMessage"
  ADD COLUMN "replyToId" INTEGER REFERENCES "ChatMessage"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD COLUMN "demoStep" INTEGER;
CREATE INDEX "ChatMessage_replyToId_idx" ON "ChatMessage"("replyToId");
CREATE UNIQUE INDEX "ChatMessage_demoStep_key" ON "ChatMessage"("demoStep");
