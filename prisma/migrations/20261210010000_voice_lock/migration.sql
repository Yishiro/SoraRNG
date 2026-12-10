-- Verrous vocaux du bot : un membre est ramené dans le salon vocal choisi
-- à chaque entrée ou déplacement dans un salon du serveur.
CREATE TABLE "VoiceLock" (
    "guildId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "VoiceLock_pkey" PRIMARY KEY ("guildId", "userId")
);
