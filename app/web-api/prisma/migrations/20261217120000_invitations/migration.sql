-- Invitation management and menu permissions for the Org Admin portal.

-- CreateEnum
CREATE TYPE "web"."InvitationStatus" AS ENUM ('PENDING', 'SENT', 'ACCEPTED', 'EXPIRED', 'REVOKED');

-- CreateTable
CREATE TABLE "web"."web_invitations" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'SUPERVISOR',
    "menu_permissions" JSONB NOT NULL DEFAULT '[]',
    "token_hash" TEXT NOT NULL,
    "invited_by_id" TEXT NOT NULL,
    "invited_by_name" TEXT,
    "message" TEXT,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "status" "web"."InvitationStatus" NOT NULL DEFAULT 'PENDING',
    "accepted_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "web_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "web"."user_menu_permissions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "menu_keys" JSONB NOT NULL DEFAULT '[]',
    "granted_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_menu_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex: prevent duplicate pending invitations to the same email in the same org
CREATE INDEX "web_invitations_org_email_idx" ON "web"."web_invitations"("org_id", "email");
CREATE INDEX "web_invitations_token_hash_idx" ON "web"."web_invitations"("token_hash");
CREATE INDEX "web_invitations_status_idx" ON "web"."web_invitations"("status");

-- CreateIndex: one permission row per user per org
CREATE UNIQUE INDEX "user_menu_permissions_user_org_key" ON "web"."user_menu_permissions"("user_id", "org_id");
