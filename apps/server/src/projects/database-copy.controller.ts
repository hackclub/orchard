import { Body, Controller, Param, Post, Request, UseInterceptors } from '@nestjs/common';
import { Auth } from '../auth/decorators';
import { Idempotent } from '../idempotency/idempotency.interceptor';
import { DatabaseCopyService, type CopyRequest } from './database-copy.service';
import { StripOperationSecretsInterceptor } from './strip-operation-secrets.interceptor';

function who(req: any) {
  return {
    email: req.user.email,
    username: req.user.username,
    firstName: req.user.firstName,
    lastName: req.user.lastName,
    imageUrl: req.user.imageUrl
  };
}

@Auth()
@UseInterceptors(StripOperationSecretsInterceptor)
@Controller('databases')
export class DatabaseCopyController {
  constructor(private readonly copies: DatabaseCopyService) {}

  @Post(':id/copy')
  @Idempotent()
  copy(@Param('id') id: string, @Body() body: CopyRequest, @Request() req) {
    return this.copies.start(id, body ?? {}, req.user.sub, who(req));
  }

  @Post(':id/reset')
  @Idempotent()
  reset(@Param('id') id: string, @Request() req) {
    return this.copies.reset(id, req.user.sub, who(req));
  }
}
