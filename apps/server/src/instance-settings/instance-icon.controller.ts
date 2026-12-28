import { Controller, Get, NotFoundException, Param, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { etagMatches } from '../agent-spec/contracts-files';
import { Public } from '../auth/decorators';
import { INSTANCE_ICON_SIZES, renderInstanceIcon } from './instance-icon';
import { InstanceSettingsService } from './instance-settings.service';

@Controller('instance/icons')
export class InstanceIconController {
  private readonly rendered = new Map<string, { color: string; png: Buffer }>();

  constructor(private readonly settings: InstanceSettingsService) {}

  @Public()
  @Get(':file')
  async icon(@Param('file') file: string, @Req() req: Request, @Res() res: Response) {
    const size = INSTANCE_ICON_SIZES.get(file);
    if (!size) throw new NotFoundException('Icon not found');
    const { value: color } = await this.settings.getIconColorState();
    const etag = `"${color.slice(1)}-${size}"`;
    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'public, no-cache');
    if (etagMatches(req.headers['if-none-match'], etag)) {
      res.status(304).end();
      return;
    }
    let icon = this.rendered.get(file);
    if (icon?.color !== color) {
      icon = { color, png: await renderInstanceIcon(color, size) };
      this.rendered.set(file, icon);
    }
    res.type('image/png').status(200).send(icon.png);
  }
}
