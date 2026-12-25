-- CreateTable
CREATE TABLE "organization_member_extra_roles" (
    "id" UUID NOT NULL,
    "member_id" UUID NOT NULL,
    "role" VARCHAR(50) NOT NULL,
    "added_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "added_by" UUID,
    "managed_by_provider_id" UUID,

    CONSTRAINT "organization_member_extra_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "idp_extra_role_rules" (
    "id" UUID NOT NULL,
    "provider_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "value" VARCHAR(256) NOT NULL,
    "role" VARCHAR(50) NOT NULL,
    "created_by" UUID,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "idp_extra_role_rules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_organization_member_extra_roles_managed_by" ON "organization_member_extra_roles"("managed_by_provider_id");

-- CreateIndex
CREATE UNIQUE INDEX "organization_member_extra_roles_member_id_role_key" ON "organization_member_extra_roles"("member_id", "role");

-- CreateIndex
CREATE INDEX "idx_idp_extra_role_rules_org" ON "idp_extra_role_rules"("organization_id");

-- CreateIndex
CREATE UNIQUE INDEX "idp_extra_role_rules_provider_id_organization_id_value_role_key" ON "idp_extra_role_rules"("provider_id", "organization_id", "value", "role");

-- AddForeignKey
ALTER TABLE "organization_member_extra_roles" ADD CONSTRAINT "organization_member_extra_roles_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "organization_members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_member_extra_roles" ADD CONSTRAINT "organization_member_extra_roles_added_by_fkey" FOREIGN KEY ("added_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "organization_member_extra_roles" ADD CONSTRAINT "organization_member_extra_roles_managed_by_provider_id_fkey" FOREIGN KEY ("managed_by_provider_id") REFERENCES "identity_providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "idp_extra_role_rules" ADD CONSTRAINT "idp_extra_role_rules_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "identity_providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "idp_extra_role_rules" ADD CONSTRAINT "idp_extra_role_rules_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
