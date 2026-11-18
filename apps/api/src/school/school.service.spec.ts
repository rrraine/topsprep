import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { SchoolService } from './school.service.js';

function setup(
  overrides: {
    findUnique?: ReturnType<typeof vi.fn>;
    findMany?: ReturnType<typeof vi.fn>;
    create?: ReturnType<typeof vi.fn>;
    updateMany?: ReturnType<typeof vi.fn>;
  } = {},
): { service: SchoolService; prisma: Record<string, ReturnType<typeof vi.fn>> } {
  const school = {
    findUnique: overrides.findUnique ?? vi.fn().mockResolvedValue(null),
    findMany: overrides.findMany ?? vi.fn().mockResolvedValue([]),
    create: overrides.create ?? vi.fn().mockResolvedValue({ id: 'new-school' }),
    updateMany: overrides.updateMany ?? vi.fn().mockResolvedValue({ count: 1 }),
  };
  const prisma = { school };
  return { service: new SchoolService(prisma as never), prisma };
}

describe('SchoolService.suggest', () => {
  it('short-circuits on an exact normalized match without ranking', async () => {
    const findUnique = vi
      .fn()
      .mockResolvedValue({ id: 's1', name: 'Cebu Institute of Technology' });
    const findMany = vi.fn();
    const { service } = setup({ findUnique, findMany });

    const result = await service.suggest('  cebu institute   of technology ');

    expect(result).toEqual([{ id: 's1', name: 'Cebu Institute of Technology' }]);
    expect(findUnique).toHaveBeenCalledWith({
      where: { normalizedName: 'cebu institute of technology' },
      select: { id: true, name: true },
    });
    expect(findMany).not.toHaveBeenCalled();
  });

  it('ranks fuzzy matches above the similarity floor, closest first', async () => {
    const findMany = vi.fn().mockResolvedValue([
      {
        id: 'close',
        name: 'Cebu Institute of Technology',
        normalizedName: 'cebu institute of technology',
      },
      { id: 'far', name: 'University of San Carlos', normalizedName: 'university of san carlos' },
    ]);
    const { service } = setup({ findMany });

    const result = await service.suggest('Cebu Institut of Technology');

    expect(result).toEqual([{ id: 'close', name: 'Cebu Institute of Technology' }]);
  });

  it('suggests schools from a partial name while it is still being typed', async () => {
    const findMany = vi.fn().mockResolvedValue([
      {
        id: 'a',
        name: 'Cebu Institute of Technology',
        normalizedName: 'cebu institute of technology',
      },
      { id: 'b', name: 'University of Cebu', normalizedName: 'university of cebu' },
      { id: 'c', name: 'University of San Carlos', normalizedName: 'university of san carlos' },
    ]);
    const { service } = setup({ findMany });

    expect((await service.suggest('cebu inst')).map((s) => s.id)).toEqual(['a']);
    expect((await service.suggest('cebu')).map((s) => s.id)).toEqual(['a', 'b']);
    expect((await service.suggest('san carlos')).map((s) => s.id)).toEqual(['c']);
  });

  it('returns no suggestions when nothing clears the fuzzy floor', async () => {
    const findMany = vi
      .fn()
      .mockResolvedValue([
        { id: 's1', name: 'University of San Carlos', normalizedName: 'university of san carlos' },
      ]);
    const { service } = setup({ findMany });

    const result = await service.suggest('Completely Different School Name');

    expect(result).toEqual([]);
  });

  it('returns a starter list of APPROVED schools for a blank query, without an exact lookup', async () => {
    const findUnique = vi.fn();
    const starter = [{ id: 's1', name: 'Cebu Institute of Technology' }];
    const findMany = vi.fn().mockResolvedValue(starter);
    const { service } = setup({ findUnique, findMany });

    expect(await service.suggest('   ')).toEqual(starter);
    expect(findUnique).not.toHaveBeenCalled();
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: 'APPROVED' },
        orderBy: { name: 'asc' },
        take: 8,
      }),
    );
  });
});

describe('SchoolService.resolveForUser', () => {
  it('returns an existing schoolId unchanged after verifying it exists', async () => {
    const findUnique = vi.fn().mockResolvedValue({ id: 's1' });
    const { service } = setup({ findUnique });

    expect(await service.resolveForUser({ schoolId: 's1' })).toBe('s1');
    expect(findUnique).toHaveBeenCalledWith({ where: { id: 's1' }, select: { id: true } });
  });

  it('throws NotFoundException for a schoolId that does not exist', async () => {
    const { service } = setup({ findUnique: vi.fn().mockResolvedValue(null) });

    await expect(service.resolveForUser({ schoolId: 'missing' })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('reuses an existing row when schoolName exactly matches (even a still-PENDING one)', async () => {
    const findUnique = vi.fn().mockResolvedValue({ id: 'pending-1' });
    const create = vi.fn();
    const { service } = setup({ findUnique, create });

    const id = await service.resolveForUser({ schoolName: '  Cebu Institute of Technology ' });

    expect(id).toBe('pending-1');
    expect(create).not.toHaveBeenCalled();
  });

  it('creates a new PENDING row when schoolName has no existing match', async () => {
    const findUnique = vi.fn().mockResolvedValue(null);
    const create = vi.fn().mockResolvedValue({ id: 'new-school' });
    const { service } = setup({ findUnique, create });

    const id = await service.resolveForUser({ schoolName: 'Brand New University' });

    expect(id).toBe('new-school');
    expect(create).toHaveBeenCalledWith({
      data: {
        name: 'Brand New University',
        normalizedName: 'brand new university',
        status: 'PENDING',
      },
      select: { id: true },
    });
  });
});

describe('SchoolService admin provisioning (unwired, deferred review page)', () => {
  it('listPendingSchools queries only PENDING rows, oldest first', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const { service } = setup({ findMany });

    await service.listPendingSchools();

    expect(findMany).toHaveBeenCalledWith({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      select: { id: true, name: true, createdAt: true },
    });
  });

  it('approveSchool throws NotFoundException if the row is not PENDING (or missing)', async () => {
    const { service } = setup({ updateMany: vi.fn().mockResolvedValue({ count: 0 }) });

    await expect(service.approveSchool('s1')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejectSchool flips a PENDING row to REJECTED', async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const { service } = setup({ updateMany });

    await service.rejectSchool('s1');

    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 's1', status: 'PENDING' },
      data: { status: 'REJECTED' },
    });
  });
});
