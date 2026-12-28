import { Prisma } from '@cinema/database';
import type {
  CmsPageQueryInput,
  CreateCmsPageInput,
  SetCmsPageStatusInput,
  UpdateCmsPageInput,
} from '@cinema/shared-types';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class CmsPagesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: CreateCmsPageInput) {
    try {
      return await this.prisma.cmsPage.create({
        data: {
          slug: input.slug,
          title: input.title,
          body: input.body as Prisma.InputJsonValue,
          status: input.status,
          seoTitle: input.seoTitle,
          seoDescription: input.seoDescription,
          publishedAt: input.status === 'PUBLISHED' ? new Date() : null,
        },
      });
    } catch (error) {
      this.throwConflict(error);
    }
  }

  async findAll(query: CmsPageQueryInput = {}) {
    return this.prisma.cmsPage.findMany({
      where: {
        deletedAt: null,
        ...(query.status ? { status: query.status } : {}),
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const page = await this.prisma.cmsPage.findFirst({ where: { id, deletedAt: null } });
    if (!page) {
      throw new NotFoundException({ code: 'CMS_PAGE_NOT_FOUND', message: 'CMS page not found' });
    }
    return page;
  }

  async findPublicPages() {
    return this.prisma.cmsPage.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: { slug: true, title: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  async findPublicBySlug(slug: string) {
    const page = await this.prisma.cmsPage.findFirst({
      where: { slug, status: 'PUBLISHED', deletedAt: null },
    });
    if (!page) {
      throw new NotFoundException({ code: 'CMS_PAGE_NOT_FOUND', message: 'CMS page not found' });
    }
    return page;
  }

  async update(id: string, input: UpdateCmsPageInput) {
    const existing = await this.findOne(id);
    const { body, ...rest } = input;
    try {
      return await this.prisma.cmsPage.update({
        where: { id },
        data: {
          ...rest,
          ...(body === undefined ? {} : { body: body as Prisma.InputJsonValue }),
          ...(input.status === undefined
            ? {}
            : {
                publishedAt:
                  input.status === 'PUBLISHED' ? (existing.publishedAt ?? new Date()) : null,
              }),
        },
      });
    } catch (error) {
      this.throwConflict(error);
    }
  }

  async setStatus(id: string, input: SetCmsPageStatusInput) {
    const existing = await this.findOne(id);
    return this.prisma.cmsPage.update({
      where: { id },
      data: {
        status: input.status,
        publishedAt: input.status === 'PUBLISHED' ? (existing.publishedAt ?? new Date()) : null,
      },
    });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.cmsPage.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  private throwConflict(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ConflictException({ code: 'CMS_PAGE_SLUG_IN_USE', message: 'CMS page slug is already in use' });
    }
    throw error;
  }
}
