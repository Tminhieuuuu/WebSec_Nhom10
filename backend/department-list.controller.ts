import { Controller, Get, UseGuards } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Department, type DepartmentDocument } from './department.schema.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';

@Controller('departments')
@UseGuards(JwtAuthGuard)
export class DepartmentListController {
  constructor(@InjectModel(Department.name) private readonly departments: Model<DepartmentDocument>) {}

  @Get()
  list() {
    return this.departments.find().sort({ status: 1, name: 1 }).exec();
  }
}
