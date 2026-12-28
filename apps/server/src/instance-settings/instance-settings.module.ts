import { Global, Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { InstanceSettingsService } from './instance-settings.service';
import { InstanceSettingsController } from './instance-settings.controller';
import { InstanceFeaturesController } from './instance-features.controller';
import { InstanceIconController } from './instance-icon.controller';

// Global so the resolver (InstanceSettingsService) is injectable anywhere
// (the userspace-scheduling guard and NodesService both read it) without every
// module importing this one.
@Global()
@Module({
  imports: [PrismaModule],
  controllers: [InstanceSettingsController, InstanceFeaturesController, InstanceIconController],
  providers: [InstanceSettingsService],
  exports: [InstanceSettingsService]
})
export class InstanceSettingsModule {}
