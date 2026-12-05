import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { AccessService } from '../../authz/access/access.service';
import { checkAccess } from '../../authz/access/access-resolve';
import { PERMISSIONS } from '../../authz/permissions.catalog';
import { TenantContextService } from '../../database/tenant-context.service';
import { commercialViewerFrom, type CommercialViewer } from '../commercial-access';
import { newExtensionToken, parseExtensionToken } from './extension-token';

/** Itens que a extensão usa: os mesmos de Leads/Pipeline. */
export const EXTENSION_GATES = ['COMERCIAL_NEGOCIOS'] as const;

export interface ExtensionTokenStatus {
  active: boolean;
  prefix: string | null;
  createdAt: Date | null;
  lastUsedAt: Date | null;
}

export interface ExtensionCaller {
  orgId: string;
  viewer: CommercialViewer;
  displayName: string;
  canWrite: boolean;
}

/** Não grava "último uso" a cada chamada: no máximo uma vez por minuto. */
const TOUCH_EVERY_MS = 60_000;

const unauthorized = () =>
  new UnauthorizedException({ code: 'TOKEN_INVALID', message: 'Token inválido ou revogado.' });

@Injectable()
export class CommercialExtensionTokenService {
  constructor(
    private readonly tenant: TenantContextService,
    private readonly access: AccessService,
  ) {}

  status(orgId: string, memberId: string): Promise<ExtensionTokenStatus> {
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const row = await tx.commercialExtensionToken.findFirst({
        where: { memberId, revokedAt: null },
      });
      return {
        active: !!row,
        prefix: row?.tokenPrefix ?? null,
        createdAt: row?.createdAt ?? null,
        lastUsedAt: row?.lastUsedAt ?? null,
      };
    });
  }

  /** Gera um token novo e revoga o anterior. O token só existe nesta resposta. */
  generate(orgId: string, memberId: string) {
    return this.tenant.runWithTenant(orgId, async (tx) => {
      const now = new Date();
      await tx.commercialExtensionToken.updateMany({
        where: { memberId, revokedAt: null },
        data: { revokedAt: now },
      });
      const t = newExtensionToken(orgId);
      const row = await tx.commercialExtensionToken.create({
        data: { organizationId: orgId, memberId, tokenHash: t.hash, tokenPrefix: t.prefix },
      });
      const status: ExtensionTokenStatus = {
        active: true,
        prefix: row.tokenPrefix,
        createdAt: row.createdAt,
        lastUsedAt: null,
      };
      return { token: t.token, status };
    });
  }

  revoke(orgId: string, memberId: string): Promise<ExtensionTokenStatus> {
    return this.tenant.runWithTenant(orgId, async (tx) => {
      await tx.commercialExtensionToken.updateMany({
        where: { memberId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return { active: false, prefix: null, createdAt: null, lastUsedAt: null };
    });
  }

  /**
   * Token → quem chama. Sempre dentro da org do token (RLS) e com o acesso efetivo de hoje:
   * membro inativo, org suspensa ou Leads/Pipeline desligados derrubam o token na hora.
   */
  async authenticate(raw: string | null): Promise<ExtensionCaller> {
    const parsed = parseExtensionToken(raw);
    if (!parsed) throw unauthorized();
    const { orgId, hash } = parsed;
    const found = await this.tenant.runWithTenant(orgId, async (tx) => {
      const row = await tx.commercialExtensionToken.findFirst({
        where: { tokenHash: hash, revokedAt: null },
        include: { member: { select: { displayName: true } } },
      });
      if (!row) return null;
      const org = await tx.organization.findUnique({
        where: { id: orgId },
        select: { status: true },
      });
      const access = await this.access.loadTx(tx, orgId, row.memberId);
      // Fase 13: Comercial desligado = token inválido (401), sem revogar; religar volta a aceitar.
      if (!access || !access.enabledModules.has('comercial')) return { row, org, access: null };
      const now = Date.now();
      if (!row.lastUsedAt || now - row.lastUsedAt.getTime() > TOUCH_EVERY_MS) {
        await tx.commercialExtensionToken.update({
          where: { id: row.id },
          data: { lastUsedAt: new Date(now) },
        });
      }
      return { row, org, access };
    });
    if (!found || !found.access) throw unauthorized();
    if (found.org?.status !== 'active') {
      throw new ForbiddenException({ code: 'ORG_SUSPENDED', message: 'Acesso do salão suspenso.' });
    }
    const { access, row } = found;
    const read = checkAccess(access, EXTENSION_GATES, [PERMISSIONS.COMMERCIAL_READ]);
    if (!read.ok) {
      throw new ForbiddenException({
        code: 'NO_ACCESS',
        message: 'Seu acesso não inclui Leads ou Pipeline do Comercial.',
      });
    }
    const write = checkAccess(access, EXTENSION_GATES, [PERMISSIONS.COMMERCIAL_WRITE]);
    return {
      orgId,
      viewer: commercialViewerFrom(access, row.memberId, EXTENSION_GATES),
      displayName: row.member.displayName,
      canWrite: write.ok,
    };
  }
}
