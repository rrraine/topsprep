import { Injectable } from '@nestjs/common';

interface ModuleStatus {
  module: string;
  ready: boolean;
}

@Injectable()
export class RoadmapService {
  getModuleStatus(): ModuleStatus {
    return { module: 'roadmap', ready: true };
  }
}
