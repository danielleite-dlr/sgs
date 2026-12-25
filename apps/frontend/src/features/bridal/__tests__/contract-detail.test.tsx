import { describe, it, expect, beforeEach, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MockedProvider, type MockedResponse } from '@apollo/client/testing';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import {
  CancelContractMutation,
  ContractCancellationPreviewQuery,
  ContractPdfQuery,
  ContractQuery,
  ContractReadinessQuery,
  ContractSignatureQuery,
  ContractSignedDocumentQuery,
  GenerateContractSignatureLinkMutation,
  MarkContractSignedMutation,
  RecordContractPaymentMutation,
  type ContractData,
} from '../api/contracts.api';
import { ContractDetailPage } from '../pages/ContractDetailPage';
import { makeContract, makePackageContract, withTypenames } from './contract-fixtures';

const PAYMENTS = [
  {
    id: 'p1',
    kind: 'payment',
    method: 'pix',
    amount: '1500.00',
    paidAt: '2030-01-05T12:00:00.000Z',
    memberId: null,
    reversesPaymentId: null,
    reversed: false,
    note: null,
  },
  {
    id: 'p2',
    kind: 'payment',
    method: 'cash',
    amount: '500.00',
    paidAt: '2030-01-10T12:00:00.000Z',
    memberId: null,
    reversesPaymentId: null,
    reversed: false,
    note: null,
  },
];

const CONTRACT = makeContract({
  payments: PAYMENTS,
  balanceDueSoon: true,
  daysToBalanceDue: 2,
  acceptance: null,
});

const readinessMock = (
  missing: Array<{ code: string; label: string; target: string; targetId: string | null }> = [],
): MockedResponse => ({
  request: { query: ContractReadinessQuery, variables: { id: 'ct1' } },
  result: {
    data: {
      contractReadiness: {
        __typename: 'ContractReadiness',
        ready: missing.length === 0,
        missing: missing.map((m) => ({ __typename: 'ContractMissingField', ...m })),
      },
    },
  },
});

/**
 * Quick 261224-doc: fora da ZapSign, o card do documento mostra o PDF do próprio sistema,
 * com papel timbrado. Os testes que não mockam esta query caem no texto da versão.
 */
const pdfMock = (
  doc: unknown = { __typename: 'ContractPdf', filename: 'contrato.pdf', base64: 'JVBERi0=' },
): MockedResponse => ({
  request: { query: ContractPdfQuery, variables: { id: 'ct1' } },
  maxUsageCount: 10,
  result: { data: { contractPdf: doc } },
});

function stubObjectUrl(): void {
  // jsdom não implementa object URL; o iframe só precisa de um href qualquer.
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    writable: true,
    value: vi.fn(() => 'blob:doc'),
  });
  Object.defineProperty(URL, 'revokeObjectURL', {
    configurable: true,
    writable: true,
    value: vi.fn(),
  });
}

/** Fase 16: o card consulta o último envio para assinatura ao abrir. */
const signatureMock = (request: unknown = null): MockedResponse => ({
  request: { query: ContractSignatureQuery, variables: { contractId: 'ct1' } },
  maxUsageCount: 10,
  result: { data: { contractSignature: request } },
});

function renderPage(
  contract: ContractData,
  extra: MockedResponse[] = [],
  readiness: MockedResponse = readinessMock(),
  signature: MockedResponse = signatureMock(),
) {
  const mocks: MockedResponse[] = [
    readiness,
    signature,
    {
      request: { query: ContractQuery, variables: { id: 'ct1' } },
      result: { data: { contract: withTypenames(contract) } },
    },
    ...extra,
  ];
  return render(
    <MockedProvider mocks={mocks}>
      <MemoryRouter initialEntries={['/contratos/ct1']}>
        <Routes>
          <Route path="/contratos/:id" element={<ContractDetailPage />} />
        </Routes>
      </MemoryRouter>
    </MockedProvider>,
  );
}

describe('ContractDetailPage', () => {
  beforeEach(() => {
    useAuthStore.setState({ roleName: 'MANAGER', permissions: [] });
  });

  /**
   * Contrato assinado no papel. Antes da ZapSign isso era a regra, e esses contratos
   * ficavam presos fora da Previsão de caixa, que só conta contrato ativo.
   */
  describe('assinado fora do sistema', () => {
    it('oferece marcar como assinado e manda a data informada, não a de hoje', async () => {
      const mark: MockedResponse = {
        request: {
          query: MarkContractSignedMutation,
          variables: {
            id: 'ct1',
            signedAt: new Date('2026-11-12T12:00:00').toISOString(),
            note: 'Assinado em papel.',
          },
        },
        result: {
          data: {
            markContractSigned: {
              __typename: 'ContractPayload',
              contract: withTypenames(
                makeContract({
                  status: 'active',
                  acceptedAt: '2026-11-12T15:00:00.000Z',
                  acceptanceSource: 'manual',
                  manualSignatureNote: 'Assinado em papel.',
                  acceptance: null,
                }),
              ),
              errors: [],
            },
          },
        },
      };
      renderPage(CONTRACT, [mark]);
      fireEvent.click(await screen.findByTestId('contract-mark-signed'));
      fireEvent.change(screen.getByTestId('mark-signed-date'), {
        target: { value: '12/11/2026' },
      });
      fireEvent.change(screen.getByTestId('mark-signed-note'), {
        target: { value: 'Assinado em papel.' },
      });
      fireEvent.click(screen.getByTestId('mark-signed-submit'));
      // A mutation só casa se a data enviada for a digitada; se não casar, sobra erro.
      await waitFor(() =>
        expect(screen.queryByTestId('mark-signed-error')).not.toBeInTheDocument(),
      );
      await waitFor(() =>
        expect(screen.queryByTestId('mark-signed-dialog')).not.toBeInTheDocument(),
      );
    });

    it('marcado, o card diz que foi fora do sistema e não oferece marcar de novo', async () => {
      renderPage(
        makeContract({
          status: 'active',
          acceptedAt: '2026-11-12T15:00:00.000Z',
          acceptanceSource: 'manual',
          manualSignatureNote: 'Assinado em papel no atendimento.',
          acceptance: null,
        }),
      );
      const info = await screen.findByTestId('signed-offline-info');
      expect(info).toHaveTextContent('Assinado fora do sistema');
      expect(info).toHaveTextContent('Assinado em papel no atendimento.');
      // Mesmo destaque dos outros caminhos de assinatura (quick 261224-ass).
      expect(info).toHaveClass('bg-success-50');
      expect(screen.queryByTestId('contract-mark-signed')).not.toBeInTheDocument();
      // Papel assinado é processo fechado: link novo ali não resolve nada.
      expect(screen.queryByTestId('contract-generate-link')).not.toBeInTheDocument();
    });
  });

  it('mostra pago, saldo e o badge Vence em 2 dias', async () => {
    renderPage(CONTRACT);
    expect(await screen.findByTestId('contract-paid')).toHaveTextContent('R$ 2.000,00');
    expect(screen.getByTestId('contract-balance')).toHaveTextContent('R$ 6.000,00');
    expect(screen.getByText('Vence em 2 dias')).toBeInTheDocument();
    expect(screen.getByTestId('contract-text')).toHaveTextContent('TEXTO DO CONTRATO');
  });

  it('texto do contrato com negrito interpretado, sem "**" (UX-11)', async () => {
    renderPage(
      makeContract({
        payments: PAYMENTS,
        currentText: '**I. Das partes:**\n\n**Contratado:** Studio JS',
      }),
    );
    const text = await screen.findByTestId('contract-text');
    expect(text.textContent).not.toContain('**');
    expect(text).toHaveTextContent('I. Das partes:');
    expect(within(text).getByText('Contratado:').tagName).toBe('STRONG');
  });

  it('gera o link de assinatura e copia o da cliente (fase 16)', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const REQUEST = {
      __typename: 'ContractSignatureRequest',
      id: 'sr1',
      provider: 'zapsign',
      status: 'pending',
      sandbox: false,
      version: 1,
      hasSignedFile: false,
      refusedReason: null,
      createdAt: '2030-01-20T12:00:00.000Z',
      signers: [
        {
          __typename: 'ContractSignatureSigner',
          party: 'contractor',
          name: 'Ana Souza',
          email: 'ana@exemplo.com',
          signUrl: 'https://app.zapsign.com.br/verificar/abc',
          status: 'new',
          signedAt: null,
        },
        {
          __typename: 'ContractSignatureSigner',
          party: 'studio',
          name: 'Jéssica',
          email: 'studio@exemplo.com',
          signUrl: 'https://app.zapsign.com.br/verificar/def',
          status: 'new',
          signedAt: null,
        },
      ],
    };
    renderPage(
      CONTRACT,
      [
        {
          request: {
            query: GenerateContractSignatureLinkMutation,
            variables: { contractId: 'ct1' },
          },
          result: {
            data: {
              generateContractSignatureLink: {
                __typename: 'ContractSignaturePayload',
                request: REQUEST,
                errors: [],
              },
            },
          },
        },
      ],
      readinessMock(),
      // A primeira leitura vem vazia; depois do envio o refetch traz o pedido.
      {
        request: { query: ContractSignatureQuery, variables: { contractId: 'ct1' } },
        maxUsageCount: 10,
        newData: (() => {
          let calls = 0;
          return () => ({
            data: { contractSignature: calls++ === 0 ? null : REQUEST },
          });
        })(),
        result: { data: { contractSignature: null } },
      },
    );
    fireEvent.click(await screen.findByTestId('contract-generate-link'));

    const link = await screen.findByTestId('signature-signer-contractor');
    expect(link).toHaveTextContent('https://app.zapsign.com.br/verificar/abc');
    expect(screen.getByTestId('signature-signer-studio')).toHaveTextContent(
      'https://app.zapsign.com.br/verificar/def',
    );
    expect(screen.queryByTestId('signature-sandbox-warning')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('signature-copy-contractor'));
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith('https://app.zapsign.com.br/verificar/abc'),
    );
  });

  /** Quick 261224-doc: o documento na tela é sempre o contrato timbrado. */
  describe('documento do contrato', () => {
    it('aguardando assinatura mostra o PDF do sistema, com o selo', async () => {
      stubObjectUrl();
      renderPage(makeContract({ status: 'awaiting_acceptance', acceptance: null }), [pdfMock()]);

      const card = await screen.findByTestId('contract-document-card');
      expect(await screen.findByTestId('contract-pdf-frame')).toBeInTheDocument();
      expect(card).toHaveTextContent('Contrato (versão 1)');
      expect(card).toHaveTextContent('Aguardando assinatura');
      // O texto da versão segue acessível, recolhido, com o SHA-256.
      expect(screen.getByTestId('contract-text')).toBeInTheDocument();
    });

    it('assinado fora do sistema mostra o mesmo PDF, com o selo e a data', async () => {
      stubObjectUrl();
      renderPage(
        makeContract({
          status: 'active',
          acceptedAt: '2026-11-12T15:00:00.000Z',
          acceptanceSource: 'manual',
          acceptedVersion: 1,
          acceptance: null,
        }),
        [pdfMock()],
      );

      expect(await screen.findByTestId('contract-pdf-frame')).toBeInTheDocument();
      expect(screen.getByTestId('contract-doc-offline-badge')).toHaveTextContent(
        'Assinado fora do sistema em',
      );
      // Não é a via da ZapSign: nada de "via assinada" aqui.
      expect(screen.queryByTestId('contract-signed-frame')).not.toBeInTheDocument();
      expect(screen.queryByTestId('contract-signed-download')).not.toBeInTheDocument();
    });
  });

  /**
   * Assinatura concluída na ZapSign (quick 261224-ass). O webhook grava `acceptedAt` e a
   * origem no contrato, sem criar linha em `acceptances` — a tela mostrava "Aguardando
   * assinatura" junto com "Assinado pelas duas partes".
   */
  describe('assinado pelas duas partes na ZapSign', () => {
    const SIGNED_REQUEST = {
      __typename: 'ContractSignatureRequest',
      id: 'sr9',
      provider: 'zapsign',
      status: 'signed',
      sandbox: false,
      version: 1,
      hasSignedFile: true,
      refusedReason: null,
      createdAt: '2030-01-20T12:00:00.000Z',
      signers: [
        {
          __typename: 'ContractSignatureSigner',
          party: 'contractor',
          name: 'Ana Souza',
          email: 'ana@exemplo.com',
          signUrl: 'https://app.zapsign.com.br/verificar/abc',
          status: 'signed',
          signedAt: '2030-01-21T13:00:00.000Z',
        },
        {
          __typename: 'ContractSignatureSigner',
          party: 'studio',
          name: 'Jéssica',
          email: 'studio@exemplo.com',
          signUrl: 'https://app.zapsign.com.br/verificar/def',
          status: 'signed',
          signedAt: '2030-01-21T14:00:00.000Z',
        },
      ],
    };

    const signedContract = (over: Partial<ContractData> = {}) =>
      makeContract({
        payments: PAYMENTS,
        acceptance: null,
        acceptedAt: '2030-01-21T14:00:00.000Z',
        acceptanceSource: 'zapsign',
        acceptedVersion: 1,
        ...over,
      });

    const signedMock = (request: unknown = SIGNED_REQUEST): MockedResponse => ({
      request: { query: ContractSignatureQuery, variables: { contractId: 'ct1' } },
      maxUsageCount: 10,
      result: { data: { contractSignature: request } },
    });

    const docMock = (doc: unknown): MockedResponse => ({
      request: { query: ContractSignedDocumentQuery, variables: { contractId: 'ct1' } },
      maxUsageCount: 10,
      result: { data: { contractSignedDocument: doc } },
    });

    it('mostra um status só, em destaque, e esconde link e botões', async () => {
      renderPage(signedContract(), [docMock(null)], readinessMock(), signedMock());

      const status = await screen.findByTestId('signature-signed-info');
      expect(status).toHaveTextContent('Assinado pelas duas partes');
      expect(status).toHaveTextContent('versão 1');
      expect(screen.queryByText('Aguardando assinatura')).not.toBeInTheDocument();
      // O link não serve mais a ninguém, e o processo não tem próximo passo.
      expect(screen.queryByTestId('signature-copy-contractor')).not.toBeInTheDocument();
      expect(screen.queryByTestId('contract-generate-link')).not.toBeInTheDocument();
      expect(screen.queryByTestId('contract-mark-signed')).not.toBeInTheDocument();
      // Quem assinou e quando continua à vista.
      expect(screen.getByTestId('signature-status-contractor')).toHaveTextContent('assinou em');
    });

    it('contrato alterado depois da assinatura volta a pedir link novo', async () => {
      renderPage(
        signedContract({ currentVersion: 2, needsAcceptance: true }),
        [docMock(null)],
        readinessMock(),
        signedMock(),
      );

      expect(await screen.findByTestId('contract-generate-link')).toBeInTheDocument();
      expect(
        screen.getByText('Contrato alterado depois do aceite — gere novo link.'),
      ).toBeInTheDocument();
    });

    it('a via assinada entra no lugar do texto do contrato, com download', async () => {
      stubObjectUrl();
      renderPage(
        signedContract(),
        [
          docMock({
            __typename: 'ContractSignedDocument',
            filename: 'CT-2027-047 - Noiva Ana Souza - 09-01-2027 - ASSINADO.pdf',
            base64: 'JVBERi0=',
            sha256: 'abc123def456789',
            sizeBytes: 204800,
            signedAt: '2030-01-21T14:00:00.000Z',
          }),
        ],
        readinessMock(),
        signedMock(),
      );

      const card = await screen.findByTestId('contract-document-card');
      expect(card).toHaveTextContent('Via assinada pelas duas partes');
      expect(card).not.toHaveTextContent('Contrato (versão');
      expect(screen.getByTestId('contract-signed-frame')).toBeInTheDocument();
      expect(screen.getByTestId('contract-signed-download')).toBeInTheDocument();
      expect(screen.getByTestId('contract-signed-meta')).toHaveTextContent('SHA-256 abc123def456');
      // O texto da versão segue acessível, recolhido, para conferência.
      expect(screen.getByTestId('contract-text')).toBeInTheDocument();
    });
  });

  it('envio em sandbox avisa que a assinatura não vale (fase 16)', async () => {
    renderPage(CONTRACT, [], readinessMock(), {
      request: { query: ContractSignatureQuery, variables: { contractId: 'ct1' } },
      maxUsageCount: 10,
      result: {
        data: {
          contractSignature: {
            __typename: 'ContractSignatureRequest',
            id: 'sr2',
            provider: 'zapsign',
            status: 'pending',
            sandbox: true,
            version: 1,
            hasSignedFile: false,
            refusedReason: null,
            createdAt: '2030-01-20T12:00:00.000Z',
            signers: [
              {
                __typename: 'ContractSignatureSigner',
                party: 'contractor',
                name: 'Ana Souza',
                email: null,
                signUrl: 'https://sandbox.app.zapsign.com.br/verificar/abc',
                status: 'new',
                signedAt: null,
              },
            ],
          },
        },
      },
    });
    expect(await screen.findByTestId('signature-sandbox-warning')).toHaveTextContent(
      'não vale como contrato',
    );
  });

  it('diálogo de pagamento envia 2 linhas', async () => {
    const spy = vi.fn();
    renderPage(CONTRACT, [
      {
        request: { query: RecordContractPaymentMutation },
        variableMatcher: (vars: Record<string, unknown>) => {
          spy(vars);
          return true;
        },
        result: {
          data: {
            recordContractPayment: {
              __typename: 'ContractPayload',
              contract: withTypenames(CONTRACT),
              errors: [],
            },
          },
        },
      },
    ]);
    fireEvent.click(await screen.findByRole('button', { name: 'Registrar pagamento' }));
    fireEvent.change(await screen.findByLabelText('Valor 1'), { target: { value: '100000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar forma de pagamento' }));
    fireEvent.change(screen.getByLabelText('Forma 2'), { target: { value: 'cash' } });
    fireEvent.change(screen.getByLabelText('Valor 2'), { target: { value: '50000' } });
    expect(screen.getByTestId('cp-balance-after')).toHaveTextContent('R$ 4.500,00');
    fireEvent.click(screen.getByTestId('cp-submit'));
    await waitFor(() => expect(spy).toHaveBeenCalled());
    const input = (spy.mock.calls[0][0] as { input: { lines: unknown[]; contractId: string } }).input;
    expect(input.contractId).toBe('ct1');
    expect(input.lines).toEqual([
      { method: 'pix', amount: '1000.00' },
      { method: 'cash', amount: '500.00' },
    ]);
  });

  /**
   * Pagamento que entrou semanas atrás e só agora é lançado: sem data, o valor cairia no
   * caixa de hoje e o Financeiro daquele mês ficaria errado nos dois sentidos.
   */
  describe('data do pagamento', () => {
    function payMock(spy: (v: Record<string, unknown>) => void): MockedResponse {
      return {
        request: { query: RecordContractPaymentMutation },
        variableMatcher: (vars: Record<string, unknown>) => {
          spy(vars);
          return true;
        },
        maxUsageCount: 5,
        result: {
          data: {
            recordContractPayment: {
              __typename: 'ContractPayload',
              contract: withTypenames(CONTRACT),
              errors: [],
            },
          },
        },
      };
    }

    it('data passada vai no input e avisa que o caixa é daquele dia', async () => {
      const spy = vi.fn();
      renderPage(CONTRACT, [payMock(spy)]);
      fireEvent.click(await screen.findByRole('button', { name: 'Registrar pagamento' }));
      fireEvent.change(await screen.findByLabelText('Valor 1'), { target: { value: '100000' } });
      fireEvent.change(screen.getByTestId('cp-paid-at'), { target: { value: '12/11/2026' } });
      expect(screen.getByTestId('cp-backdated')).toHaveTextContent(
        'o valor entra no caixa de 12/11/2026',
      );
      fireEvent.click(screen.getByTestId('cp-submit'));
      await waitFor(() => expect(spy).toHaveBeenCalled());
      const input = (spy.mock.calls[0][0] as { input: { paidAt?: string } }).input;
      expect(input.paidAt).toBe(new Date('2026-11-12T12:00:00').toISOString());
    });

    it('deixando hoje, não manda data: o backend grava a hora de verdade', async () => {
      const spy = vi.fn();
      renderPage(CONTRACT, [payMock(spy)]);
      fireEvent.click(await screen.findByRole('button', { name: 'Registrar pagamento' }));
      fireEvent.change(await screen.findByLabelText('Valor 1'), { target: { value: '100000' } });
      expect(screen.queryByTestId('cp-backdated')).not.toBeInTheDocument();
      fireEvent.click(screen.getByTestId('cp-submit'));
      await waitFor(() => expect(spy).toHaveBeenCalled());
      const input = (spy.mock.calls[0][0] as { input: { paidAt?: string } }).input;
      expect(input.paidAt).toBeUndefined();
    });

    it('data incompleta trava o registro', async () => {
      renderPage(CONTRACT, []);
      fireEvent.click(await screen.findByRole('button', { name: 'Registrar pagamento' }));
      fireEvent.change(await screen.findByLabelText('Valor 1'), { target: { value: '100000' } });
      fireEvent.change(screen.getByTestId('cp-paid-at'), { target: { value: '12/11' } });
      expect(screen.getByTestId('cp-paid-at-error')).toBeInTheDocument();
      expect(screen.getByTestId('cp-submit')).toBeDisabled();
    });
  });

  it('cancelamento pelo estúdio mostra a prévia de devolução e exige o método', async () => {
    const cancelSpy = vi.fn();
    renderPage(CONTRACT, [
      {
        request: {
          query: ContractCancellationPreviewQuery,
          variables: { contractId: 'ct1', party: 'studio' },
        },
        result: {
          data: {
            contractCancellationPreview: {
              __typename: 'ContractCancellationPreview',
              paid: '2000.00',
              retained: '0.00',
              refund: '2000.00',
              party: 'studio',
            },
          },
        },
      },
      {
        request: { query: CancelContractMutation },
        variableMatcher: (vars: Record<string, unknown>) => {
          cancelSpy(vars);
          return true;
        },
        result: {
          data: {
            cancelContract: {
              __typename: 'ContractPayload',
              contract: withTypenames({ ...CONTRACT, status: 'cancelled' }),
              errors: [],
            },
          },
        },
      },
    ]);
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar contrato' }));
    fireEvent.click(await screen.findByLabelText('Pelo estúdio'));
    expect(await screen.findByTestId('cancel-preview')).toHaveTextContent(
      'Pago R$ 2.000,00 · Retido R$ 0,00 · Devolver R$ 2.000,00',
    );
    fireEvent.change(screen.getByLabelText('Motivo do cancelamento'), {
      target: { value: 'Estúdio fechou a data' },
    });
    const submit = screen.getByTestId('cancel-submit');
    expect(submit).toBeDisabled(); // falta o método da devolução
    fireEvent.change(screen.getByLabelText('Método da devolução'), { target: { value: 'pix' } });
    expect(submit).toBeEnabled();
    fireEvent.click(submit);
    await waitFor(() => expect(cancelSpy).toHaveBeenCalled());
    expect((cancelSpy.mock.calls[0][0] as { input: Record<string, unknown> }).input).toMatchObject({
      contractId: 'ct1',
      party: 'studio',
      refundMethod: 'pix',
    });
  });

  it('ATTENDANT registra pagamento, mas não vê Cancelar contrato nem Estornar', async () => {
    useAuthStore.setState({ roleName: 'ATTENDANT', permissions: [] });
    renderPage(CONTRACT);
    expect(await screen.findByRole('button', { name: 'Registrar pagamento' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancelar contrato' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Estornar/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
    const table = screen.getByTestId('contract-payments');
    expect(within(table).getAllByRole('row')).toHaveLength(3);
  });

  it('MANAGER vê o botão Estornar nos pagamentos', async () => {
    renderPage(CONTRACT);
    const table = await screen.findByTestId('contract-payments');
    expect(within(table).getAllByRole('button', { name: /Estornar pagamento/ })).toHaveLength(2);
  });

  it('mostra as parcelas com Paga e Vencida', async () => {
    renderPage(makePackageContract());
    const section = await screen.findByTestId('contract-installments');
    expect(within(section).getByText('Sinal parcelado', { exact: false })).toBeInTheDocument();
    const card = screen.getByTestId('contract-installments-table');
    expect(within(card).getByText('Paga')).toBeInTheDocument();
    expect(within(card).getByText('Vencida')).toBeInTheDocument();
    expect(within(card).getByText('SINAL 1/2')).toBeInTheDocument();
    expect(within(card).getByText(/até 7 dias antes do evento \(08\/06\/2030\)/)).toBeInTheDocument();
  });

  it('com pendências, Gerar link fica desabilitado e lista os atalhos', async () => {
    renderPage(
      CONTRACT,
      [],
      readinessMock([
        { code: 'CONTRACTOR_CPF', label: 'CPF da contratante', target: 'client', targetId: 'c1' },
        {
          code: 'CONTRACTOR_ADDRESS',
          label: 'Endereço da contratante',
          target: 'client',
          targetId: 'c1',
        },
        { code: 'STUDIO_DATA', label: 'Dados do studio: CNPJ', target: 'settings', targetId: null },
      ]),
    );
    const box = await screen.findByTestId('contract-missing');
    expect(within(box).getByText('CPF da contratante')).toBeInTheDocument();
    expect(within(box).getByText('Endereço da contratante')).toBeInTheDocument();
    expect(within(box).getByText('Dados do studio: CNPJ')).toBeInTheDocument();
    // UX-13: um único botão para os dados da cliente, sem "Editar cliente" por item.
    expect(within(box).queryByRole('link', { name: 'Editar cliente' })).not.toBeInTheDocument();
    expect(
      within(box).getAllByRole('button', { name: 'Completar dados da contratante' }),
    ).toHaveLength(1);
    expect(within(box).getByRole('link', { name: 'Abrir configurações' })).toHaveAttribute(
      'href',
      '/contratos?aba=configuracoes',
    );
    expect(screen.getByTestId('contract-generate-link')).toBeDisabled();
  });

  it('Completar dados da contratante abre o diálogo com os campos que faltam (UX-13)', async () => {
    renderPage(
      CONTRACT,
      [],
      readinessMock([
        { code: 'CONTRACTOR_CPF', label: 'CPF da contratante', target: 'client', targetId: 'c1' },
      ]),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Completar dados da contratante' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByLabelText('CPF')).toBeInTheDocument();
    expect(within(dialog).queryByLabelText('Endereço')).not.toBeInTheDocument();
  });

  it('sem permissão de editar cliente, o botão de completar dados não aparece', async () => {
    useAuthStore.setState({
      roleName: 'PROFESSIONAL',
      permissions: ['contract.read', 'contract.write'],
    });
    renderPage(
      CONTRACT,
      [],
      readinessMock([
        { code: 'CONTRACTOR_CPF', label: 'CPF da contratante', target: 'client', targetId: 'c1' },
      ]),
    );
    await screen.findByTestId('contract-missing');
    expect(
      screen.queryByRole('button', { name: 'Completar dados da contratante' }),
    ).not.toBeInTheDocument();
  });

  it('sem pendências, Gerar link fica habilitado', async () => {
    renderPage(CONTRACT);
    const btn = await screen.findByTestId('contract-generate-link');
    await waitFor(() => expect(btn).toBeEnabled());
    expect(screen.queryByTestId('contract-missing')).not.toBeInTheDocument();
  });

  it('rascunho oferece Baixar PDF (não aceito)', async () => {
    renderPage(makePackageContract());
    expect(await screen.findByRole('button', { name: 'Baixar PDF (não aceito)' })).toBeInTheDocument();
  });

  it('debutante mostra a debutante e a responsável como contratante', async () => {
    renderPage(
      makeContract({
        eventKind: 'debutante',
        contractorClientId: 'c2',
        contractorName: 'Mãe da Bia',
      }),
    );
    const sheet = await screen.findByTestId('contract-detail-sheet');
    expect(within(sheet).getByText('Debutante')).toBeInTheDocument();
    expect(screen.getByTestId('contract-detail-contractor')).toHaveTextContent('Mãe da Bia');
  });

  it('noiva não repete o nome dela no campo Contratante', async () => {
    renderPage(CONTRACT);
    const sheet = await screen.findByTestId('contract-detail-sheet');
    expect(within(sheet).getByText('Noiva')).toBeInTheDocument();
    expect(screen.getByTestId('contract-detail-bride')).toHaveTextContent('Ana Souza');
    expect(screen.queryByTestId('contract-detail-contractor')).not.toBeInTheDocument();
  });
});
