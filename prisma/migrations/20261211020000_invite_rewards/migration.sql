-- Récompenses d'invitation Discord : montant réglé par serveur, et une seule
-- récompense par membre invité et par serveur (rejoindre à nouveau ne paie pas).
CREATE TABLE "InviteConfig" (
    "guildId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL DEFAULT 0,
    "updatedBy" TEXT NOT NULL,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InviteConfig_pkey" PRIMARY KEY ("guildId"),
    CONSTRAINT "InviteConfig_amount_check" CHECK ("amount" BETWEEN 0 AND 100000)
);

CREATE TABLE "InviteReward" (
    "guildId" TEXT NOT NULL,
    "inviteeId" TEXT NOT NULL,
    "inviterId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InviteReward_pkey" PRIMARY KEY ("guildId", "inviteeId")
);

CREATE INDEX "InviteReward_inviter_idx" ON "InviteReward" ("guildId", "inviterId");
