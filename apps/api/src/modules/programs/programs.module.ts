import { Controller, Get, Injectable, Module } from '@nestjs/common';
import type { PublicProgram } from '@radar/contracts';
import { Public } from '../../core/http.js';
import { PrismaService } from '../../core/prisma.service.js';

const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

/** Public service of the programs module. */
@Injectable()
export class ProgramsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Programs visitors may see: upcoming or ongoing (never draft, completed or archived). */
  async publicPrograms(now = new Date()): Promise<PublicProgram[]> {
    const rows = await this.prisma.client.program.findMany({
      where: { status: { in: ['upcoming', 'ongoing'] } },
      orderBy: [{ applyUntil: { sort: 'asc', nulls: 'last' } }, { startsOn: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
      take: 12,
    });
    return rows.map((p) => ({
      id: p.id,
      title: p.title,
      status: p.status as PublicProgram['status'],
      startsOn: day(p.startsOn),
      applyFrom: p.applyFrom?.toISOString() ?? null,
      applyUntil: p.applyUntil?.toISOString() ?? null,
      capacity: p.capacity,
      applicationOpen: !!p.applyUntil && p.applyUntil > now && (!p.applyFrom || p.applyFrom <= now),
    }));
  }
}

@Controller('programs')
export class ProgramsController {
  constructor(private readonly programs: ProgramsService) {}

  @Public()
  @Get('public')
  list(): Promise<PublicProgram[]> {
    return this.programs.publicPrograms();
  }
}

@Module({ controllers: [ProgramsController], providers: [ProgramsService], exports: [ProgramsService] })
export class ProgramsModule {}
