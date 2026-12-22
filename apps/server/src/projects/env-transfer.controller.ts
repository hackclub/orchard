import { Body, Controller, Get, Param, Post, Request } from '@nestjs/common';
import { Auth, RequireScope } from '../auth/decorators';
import { EnvTransferService } from './env-transfer.service';

function userData(req: any) {
  return {
    email: req.user.email,
    username: req.user.username,
    firstName: req.user.firstName,
    lastName: req.user.lastName,
    imageUrl: req.user.imageUrl
  };
}

@Auth()
@Controller('deployments')
export class EnvTransferController {
  constructor(private readonly transfer: EnvTransferService) {}

  @Post(':id/env/copy')
  async copy(
    @Param('id') id: string,
    @Body() body: { sourceDeploymentId: string; overwrite?: boolean },
    @Request() req
  ) {
    return this.transfer.copy(id, body ?? {}, req.user.sub, userData(req));
  }

  @Get(':id/env/export')
  @RequireScope('exec')
  async export(@Param('id') id: string, @Request() req) {
    return this.transfer.export(id, req.user.sub, userData(req));
  }
}
