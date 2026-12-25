import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Post,
  Query,
  Request,
  ServiceUnavailableException
} from '@nestjs/common';
import { AttacksService } from './attacks.service';
import { LogsStoreError } from '../logs/victoria-logs.service';
import { parseRange } from '../logs/logs.controller';
import { Throttle } from '@nestjs/throttler';
import { Auth } from '../auth/decorators';
import { ProjectAccessService } from '../projects/project-access.service';
import { HarborScanError } from './harbor-scan.client';
import { ScanNotPossibleError, SecurityService } from './security.service';

@Auth()
@Controller('deployments')
export class SecurityController {
  constructor(
    private readonly security: SecurityService,
    private readonly access: ProjectAccessService,
    private readonly attacks: AttacksService
  ) {}

  @Get(':id/security/attacks')
  async getAttacks(
    @Param('id') id: string,
    @Request() req,
    @Query('start') start?: string,
    @Query('end') end?: string
  ) {
    const { access } = await this.access.assertDeploymentView(id, req.user.sub, this.userData(req));
    if (!this.attacks.available) {
      throw new ServiceUnavailableException("No log store is set up, so requests aren't recorded");
    }
    const range = parseRange(start, end, 24 * 60 * 60 * 1000);
    try {
      return await this.attacks.report(id, {
        ...range,
        showSources: access.permissions.has('project.security.read')
      });
    } catch (err) {
      if (err instanceof LogsStoreError) throw new ServiceUnavailableException(err.message);
      throw err;
    }
  }

  private userData(req: any) {
    return {
      email: req.user.email,
      username: req.user.username,
      firstName: req.user.firstName,
      lastName: req.user.lastName,
      imageUrl: req.user.imageUrl
    };
  }

  @Get(':id/security')
  async report(@Param('id') id: string, @Request() req) {
    const { access } = await this.access.assertDeploymentView(id, req.user.sub, this.userData(req));
    return this.security.report(id, access.permissions.has('project.security.scan'));
  }

  @Throttle({ default: { ttl: 60_000, limit: 6 } })
  @Post(':id/security/scan')
  async scan(@Param('id') id: string, @Request() req) {
    const { access } = await this.access.assertDeploymentView(id, req.user.sub, this.userData(req));
    if (!access.permissions.has('project.security.scan')) {
      throw new ForbiddenException("Your role doesn't allow you to scan this app");
    }
    try {
      return await this.security.rescan(id, req.user.sub ?? null);
    } catch (err) {
      if (err instanceof ScanNotPossibleError) throw new BadRequestException(err.message);
      if (err instanceof HarborScanError) {
        if (err.kind === 'not_found')
          throw new NotFoundException("The image isn't in the registry");
        if (err.kind === 'not_scannable')
          throw new BadRequestException("This image can't be scanned");
        throw new ServiceUnavailableException('The image scanner is unavailable');
      }
      throw err;
    }
  }
}
