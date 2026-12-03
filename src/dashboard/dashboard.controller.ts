import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { API_BEARER_AUTH_NAME } from '../common/constants/api.constants';
import { Roles } from '../common/decorators/common.decorators';
import { UserRole } from '../common/enums/domain.enums';
import { DashboardService } from './dashboard.service';

@ApiTags('Dashboard')
@ApiBearerAuth(API_BEARER_AUTH_NAME)
@Controller({ path: 'dashboard', version: '1' })
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('overview')
  @Roles(UserRole.ADMIN, UserRole.EDITOR, UserRole.VIEWER)
  @ApiOperation({ summary: 'Récupérer les indicateurs KPI et activités récentes du back-office' })
  getOverview() {
    return this.dashboardService.getOverview();
  }
}
