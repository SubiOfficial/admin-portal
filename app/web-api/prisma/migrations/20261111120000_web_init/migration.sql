-- SPEC-040 / ADR-015: web-api's own schema. Only web-api migrations touch it.
CREATE SCHEMA IF NOT EXISTS "web";

-- CreateEnum
CREATE TYPE "AttributeKind" AS ENUM ('TEXT', 'NUMBER', 'DATE', 'CHOICE', 'BOOLEAN');

-- CreateEnum
CREATE TYPE "AttributeSource" AS ENUM ('PACK', 'ORG');

-- CreateTable
CREATE TABLE "attribute_defs" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "feature" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "kind" "AttributeKind" NOT NULL,
    "options" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "help_text" TEXT,
    "required" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL,
    "access" JSONB NOT NULL,
    "source" "AttributeSource" NOT NULL DEFAULT 'ORG',
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "updated_by" TEXT,

    CONSTRAINT "attribute_defs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attribute_values" (
    "id" TEXT NOT NULL,
    "org_id" TEXT NOT NULL,
    "feature" TEXT NOT NULL,
    "content_id" TEXT NOT NULL,
    "values" JSONB NOT NULL DEFAULT '{}',
    "updated_by" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attribute_values_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "org_attribute_seeds" (
    "org_id" TEXT NOT NULL,
    "pack_id" TEXT NOT NULL,
    "pack_version" INTEGER NOT NULL,
    "seeded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "org_attribute_seeds_pkey" PRIMARY KEY ("org_id")
);

-- CreateIndex
CREATE INDEX "attribute_defs_org_id_feature_idx" ON "attribute_defs"("org_id", "feature");

-- CreateIndex
CREATE UNIQUE INDEX "attribute_defs_org_id_feature_key_key" ON "attribute_defs"("org_id", "feature", "key");

-- CreateIndex
CREATE UNIQUE INDEX "attribute_values_org_id_feature_content_id_key" ON "attribute_values"("org_id", "feature", "content_id");

