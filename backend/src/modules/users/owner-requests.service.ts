import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import { containsPhone, containsText, inDays } from '../../common/pagination/filters.js';
import { type Page, toPage } from '../../common/pagination/pagination.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { OwnerRequest, Prisma } from '../../generated/prisma/client.js';
import { MapsStatus, OwnerRequestStatus, Role } from '../../generated/prisma/enums.js';
import { MapsClient } from '../../integrations/maps/maps.client.js';
import { AuditService } from '../audit/audit.service.js';
import { VenuesService } from '../venues/venues.service.js';
import type {
  AdminOwnerRequestDetail,
  AdminOwnerRequestResponse,
  ListOwnerRequestsQuery,
  OwnerRequestResponse,
  SubmitOwnerRequestDto,
} from './owner-requests.dto.js';
import { lockActiveUser } from './users.service.js';

const WITH_REQUESTER = { user: { select: { name: true, phone: true } } } as const;
type RequestWithUser = Prisma.OwnerRequestGetPayload<{ include: typeof WITH_REQUESTER }>;

const notFound = () =>
  new AppException(HttpStatus.NOT_FOUND, 'OWNER_REQUEST_NOT_FOUND', 'Không tìm thấy yêu cầu');

@Injectable()
export class OwnerRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly maps: MapsClient,
    private readonly audit: AuditService,
    private readonly venues: VenuesService,
  ) {}

  /** Submitting again while the venue is missing from Google Maps re-checks the same request. */
  async submit(userId: string, dto: SubmitOwnerRequestDto): Promise<OwnerRequestResponse> {
    const googlePlaceId = await this.maps.findPlaceId(dto.venueName, dto.address);
    const data = {
      venueName: dto.venueName,
      address: dto.address,
      googlePlaceId,
      mapsStatus: googlePlaceId ? MapsStatus.FOUND : MapsStatus.NOT_FOUND,
    };

    const request = await this.prisma.$transaction(async (tx) => {
      const user = await lockActiveUser(tx, userId);
      if (user.role !== Role.USER) {
        throw new AppException(HttpStatus.CONFLICT, 'ALREADY_OWNER', 'Tài khoản đã là chủ sân');
      }
      const pending = await tx.ownerRequest.findFirst({ where: { userId, status: 'PENDING' } });
      if (!pending) return tx.ownerRequest.create({ data: { ...data, userId } });
      if (pending.mapsStatus === MapsStatus.FOUND) {
        throw new AppException(
          HttpStatus.CONFLICT,
          'OWNER_REQUEST_PENDING',
          'Yêu cầu trước của bạn đang chờ xác minh',
        );
      }
      return tx.ownerRequest.update({ where: { id: pending.id }, data });
    });
    return this.toResponse(request);
  }

  async getLatest(userId: string): Promise<OwnerRequestResponse> {
    const request = await this.prisma.ownerRequest.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    if (!request) throw notFound();
    return this.toResponse(request);
  }

  async list(query: ListOwnerRequestsQuery): Promise<Page<AdminOwnerRequestResponse>> {
    const { q, status, mapsStatus, from, to } = query;
    const where: Prisma.OwnerRequestWhereInput = {
      status: { in: status },
      mapsStatus: { in: mapsStatus },
      createdAt: inDays(from, to),
    };
    if (q) {
      const phone = containsPhone(q);
      where.OR = [
        { venueName: containsText(q) },
        { address: containsText(q) },
        { user: { name: containsText(q) } },
        ...(phone ? [{ user: { phone } }] : []),
      ];
    }
    const [requests, total] = await Promise.all([
      this.prisma.ownerRequest.findMany({
        where,
        include: WITH_REQUESTER,
        orderBy: [{ [query.sortBy]: query.sortOrder }, { createdAt: 'asc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.ownerRequest.count({ where }),
    ]);
    return toPage(
      requests.map((request) => this.toAdminResponse(request)),
      total,
      query,
    );
  }

  async getDetail(id: string): Promise<AdminOwnerRequestDetail> {
    const request = await this.prisma.ownerRequest.findUnique({
      where: { id },
      include: WITH_REQUESTER,
    });
    if (!request) throw notFound();
    const place = request.googlePlaceId ? await this.maps.getPlace(request.googlePlaceId) : null;
    return Object.assign(this.toAdminResponse(request), {
      place: place && {
        name: place.name,
        address: place.address,
        phone: place.phone,
        mapsUrl: place.mapsUrl,
      },
    });
  }

  /** Turns the account into an owner for good and creates its only venue (AD-01, CS-02). */
  async approve(adminId: string, id: string, verifyNote: string): Promise<void> {
    await this.decide(adminId, id, 'APPROVED', verifyNote, async (tx, request) => {
      if (!request.googlePlaceId) {
        throw new AppException(
          HttpStatus.CONFLICT,
          'VENUE_NOT_ON_MAPS',
          'Sân chưa có trên Google Maps nên chưa cấp quyền được',
        );
      }
      await this.assertPlaceIsFree(tx, request.googlePlaceId);
      await tx.user.update({ where: { id: request.userId }, data: { role: Role.OWNER } });
      await this.venues.createForOwner(tx, {
        ownerId: request.userId,
        name: request.venueName,
        address: request.address,
        googlePlaceId: request.googlePlaceId,
      });
    });
  }

  async reject(adminId: string, id: string, reason: string): Promise<void> {
    await this.decide(adminId, id, 'REJECTED', reason);
  }

  private async decide(
    adminId: string,
    id: string,
    status: 'APPROVED' | 'REJECTED',
    note: string,
    apply?: (tx: Prisma.TransactionClient, request: OwnerRequest) => Promise<void>,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const found = await tx.ownerRequest.findUnique({ where: { id }, select: { userId: true } });
      if (!found) throw notFound();
      await lockActiveUser(tx, found.userId);
      // Read again: another admin may have decided while this one waited for the lock.
      const request = await tx.ownerRequest.findUnique({ where: { id } });
      if (!request) throw notFound();
      if (request.status !== 'PENDING') {
        throw new AppException(
          HttpStatus.CONFLICT,
          'OWNER_REQUEST_DECIDED',
          'Yêu cầu này đã được xử lý',
        );
      }
      await apply?.(tx, request);
      await tx.ownerRequest.update({
        where: { id },
        data: {
          status,
          verifyNote: note,
          phoneVerifiedAt: status === 'APPROVED' ? new Date() : null,
        },
      });
      await this.audit.record(tx, {
        actorId: adminId,
        action: status === 'APPROVED' ? 'owner_request.approve' : 'owner_request.reject',
        entity: 'owner_request',
        entityId: id,
        before: { status: request.status },
        after: { status },
        reason: note,
      });
    });
  }

  /** One venue belongs to one owner account, even when two admins approve at the same time. */
  private async assertPlaceIsFree(tx: Prisma.TransactionClient, placeId: string): Promise<void> {
    await tx.$queryRaw`
      SELECT 1 FROM owner_requests WHERE google_place_id = ${placeId} ORDER BY id FOR UPDATE`;
    const taken = await tx.ownerRequest.findFirst({
      where: { googlePlaceId: placeId, status: 'APPROVED', user: { status: 'ACTIVE' } },
    });
    if (taken) {
      throw new AppException(
        HttpStatus.CONFLICT,
        'VENUE_ALREADY_OWNED',
        'Sân này đã thuộc một tài khoản chủ sân khác',
      );
    }
  }

  private toResponse(request: OwnerRequest): OwnerRequestResponse {
    return {
      id: request.id,
      venueName: request.venueName,
      address: request.address,
      mapsStatus: request.mapsStatus,
      status: request.status,
      rejectReason: request.status === OwnerRequestStatus.REJECTED ? request.verifyNote : null,
      createdAt: request.createdAt,
    };
  }

  private toAdminResponse(request: RequestWithUser): AdminOwnerRequestResponse {
    return {
      id: request.id,
      venueName: request.venueName,
      address: request.address,
      mapsStatus: request.mapsStatus,
      status: request.status,
      requesterName: request.user.name,
      requesterPhone: request.user.phone,
      phoneVerifiedAt: request.phoneVerifiedAt,
      verifyNote: request.verifyNote,
      createdAt: request.createdAt,
    };
  }
}
