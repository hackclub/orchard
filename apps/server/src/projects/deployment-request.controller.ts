import { Body, Controller, HttpCode, Param, Post, Request } from '@nestjs/common';
import { Auth, RequireScope } from '../auth/decorators';
import { DeploymentRequestService } from './deployment-request.service';

@Auth()
@Controller('deployments')
export class DeploymentRequestController {
  constructor(private readonly requests: DeploymentRequestService) {}

  @Post(':id/request')
  @HttpCode(200)
  @RequireScope('exec')
  send(
    @Param('id') id: string,
    @Body() body: { path: string; method?: string; host?: string },
    @Request() req
  ) {
    return this.requests.send(id, body, req.user.sub, {
      email: req.user.email,
      username: req.user.username,
      firstName: req.user.firstName,
      lastName: req.user.lastName,
      imageUrl: req.user.imageUrl
    });
  }
}
