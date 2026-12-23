import { describe, it, expect, vi, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MockedProvider, type MockedResponse } from '@apollo/client/testing';
import {
  ContractSettingsQuery,
  UpdateContractSettingsMutation,
} from '../api/contracts.api';
import { ContractIntegrationsTab } from '../components/ContractIntegrationsTab';
import { makeSettings } from './contract-fixtures';

/**
 * Fase 16: a integração tem aba própria. A aba Configurações é do contrato — dados do
 * studio, prazos, textos — e nada da ZapSign entra lá.
 */

const SETTINGS = makeSettings();

const queryMock = (settings = SETTINGS): MockedResponse => ({
  request: { query: ContractSettingsQuery },
  maxUsageCount: 10,
  result: { data: { contractSettings: settings } },
});

function updateMock(input: Record<string, unknown>, payload: Record<string, unknown>) {
  return {
    request: { query: UpdateContractSettingsMutation, variables: { input } },
    result: {
      data: {
        updateContractSettings: {
          __typename: 'ContractSettingsPayload',
          ...payload,
        },
      },
    },
  } as MockedResponse;
}

function renderIntegrations(mocks: MockedResponse[]) {
  return render(
    <MockedProvider mocks={mocks}>
      <ContractIntegrationsTab />
    </MockedProvider>,
  );
}

afterEach(() => vi.restoreAllMocks());

describe('ContractIntegrationsTab — ZapSign (fase 16)', () => {
  const CONFIGURED = makeSettings({
    zapsign: {
      __typename: 'ContractZapSign',
      configured: true,
      tokenLast4: '9abc',
      sandbox: true,
      signerName: 'Jéssica',
      signerEmail: 'studio@exemplo.com',
      webhookUrl: 'https://sgs.exemplo.com/public/zapsign/webhook',
      webhookHeader: 'X-SGS-Webhook-Secret: segredo',
      webhookUrlWithSecret:
        'https://sgs.exemplo.com/public/zapsign/webhook?secret=segredo',
      webhookRegistered: false,
      webhookError: null,
    },
  });

  /** Com o aviso já cadastrado pelo próprio sistema na conta da ZapSign. */
  const AUTO = makeSettings({
    zapsign: { ...CONFIGURED.zapsign, webhookRegistered: true },
  });

  it('sem token, diz que não há nenhum e avisa do ambiente de teste', async () => {
    renderIntegrations([queryMock()]);
    expect(await screen.findByTestId('zapsign-state')).toHaveTextContent(
      'Nenhum token configurado ainda',
    );
    expect(screen.getByTestId('zapsign-sandbox')).toBeChecked();
    expect(screen.getByText(/nada do que for assinado tem valor jurídico/)).toBeInTheDocument();
    // sem token não há o que cadastrar no painel deles
    expect(screen.queryByTestId('zapsign-webhook')).not.toBeInTheDocument();
  });

  it('colar o token envia só zapsign.apiToken', async () => {
    const mutation = updateMock(
      { zapsign: { apiToken: 'token-da-zapsign-123' } },
      { settings: CONFIGURED, errors: [] },
    );
    const original = mutation.result;
    const spy = vi.fn(() => original);
    mutation.result = spy as unknown as MockedResponse['result'];
    renderIntegrations([queryMock(), mutation, queryMock(CONFIGURED)]);

    fireEvent.change(await screen.findByLabelText('Token da API'), {
      target: { value: 'token-da-zapsign-123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar integração' }));
    await waitFor(() => expect(spy).toHaveBeenCalled());
  });

  it('com token, mostra só os 4 últimos e o que cadastrar no painel da ZapSign', async () => {
    renderIntegrations([queryMock(CONFIGURED)]);
    expect(await screen.findByTestId('zapsign-state')).toHaveTextContent('termina em 9abc');
    const webhook = screen.getByTestId('zapsign-webhook');
    expect(webhook).toHaveTextContent('https://sgs.exemplo.com/public/zapsign/webhook');
    expect(webhook).toHaveTextContent('X-SGS-Webhook-Secret: segredo');
  });

  it('quando o sistema cadastra o aviso sozinho, a tela diz que não há o que fazer', async () => {
    renderIntegrations([queryMock(AUTO)]);
    expect(await screen.findByTestId('zapsign-webhook-auto')).toHaveTextContent(
      'não precisa mexer no painel',
    );
    // as instruções manuais continuam à mão, para conferência
    expect(screen.getByTestId('zapsign-webhook')).toHaveTextContent(
      'https://sgs.exemplo.com/public/zapsign/webhook',
    );
    expect(screen.queryByTestId('zapsign-webhook-error')).not.toBeInTheDocument();
  });

  it('se a ZapSign recusa o cadastro automático, explica e manda cadastrar à mão', async () => {
    const failed = makeSettings({
      zapsign: { ...CONFIGURED.zapsign, webhookError: 'token sem permissão' },
    });
    renderIntegrations([queryMock(failed)]);
    expect(await screen.findByTestId('zapsign-webhook-error')).toHaveTextContent(
      'token sem permissão',
    );
    expect(screen.queryByTestId('zapsign-webhook-auto')).not.toBeInTheDocument();
  });

  it('marcar "apagar o token" envia apiToken vazio', async () => {
    const cleared = makeSettings();
    const mutation = updateMock(
      { zapsign: { apiToken: '' } },
      { settings: cleared, errors: [] },
    );
    const original = mutation.result;
    const spy = vi.fn(() => original);
    mutation.result = spy as unknown as MockedResponse['result'];
    renderIntegrations([queryMock(CONFIGURED), mutation, queryMock(cleared)]);

    fireEvent.click(await screen.findByTestId('zapsign-clear'));
    expect(screen.getByLabelText('Trocar o token')).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Salvar integração' }));
    await waitFor(() => expect(spy).toHaveBeenCalled());
  });

  it('e-mail inválido volta do servidor no próprio campo', async () => {
    const mutation = updateMock(
      { zapsign: { signerEmail: 'não-é-email' } },
      {
        settings: null,
        errors: [
          {
            __typename: 'UserError',
            code: 'INVALID_ZAPSIGN_EMAIL',
            message: 'Informe um e-mail válido para quem assina pelo studio.',
            field: 'zapsign.signerEmail',
          },
        ],
      },
    );
    renderIntegrations([queryMock(CONFIGURED), mutation]);
    fireEvent.change(await screen.findByLabelText('E-mail de quem assina'), {
      target: { value: 'não-é-email' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar integração' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Informe um e-mail válido para quem assina pelo studio.',
    );
    expect(screen.getByLabelText('E-mail de quem assina')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });
});
