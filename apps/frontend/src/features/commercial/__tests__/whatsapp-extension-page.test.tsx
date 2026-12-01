import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MockedProvider, type MockedResponse } from '@apollo/client/testing';
import { MemoryRouter } from 'react-router-dom';
import {
  CommercialExtensionTokenQuery,
  EXTENSION_DOWNLOAD_URL,
  GenerateCommercialExtensionTokenMutation,
  RevokeCommercialExtensionTokenMutation,
} from '../api/extension.api';
import { WhatsAppExtensionPage } from '../pages/WhatsAppExtensionPage';

const status = (active: boolean) => ({
  __typename: 'CommercialExtensionTokenStatus',
  active,
  prefix: active ? 'Ab3xYz' : null,
  createdAt: active ? '2026-12-01T12:00:00.000Z' : null,
  lastUsedAt: null,
});
const TOKEN = `sgsx_${'a'.repeat(32)}_${'B'.repeat(43)}`;

function statusMock(active: boolean): MockedResponse {
  return {
    request: { query: CommercialExtensionTokenQuery },
    result: { data: { commercialExtensionToken: status(active) } },
  };
}

function renderPage(mocks: MockedResponse[]) {
  render(
    <MemoryRouter>
      <MockedProvider mocks={mocks}>
        <WhatsAppExtensionPage />
      </MockedProvider>
    </MemoryRouter>,
  );
}

describe('WhatsAppExtensionPage', () => {
  it('sem token: link de download e gerar mostra o token uma vez', async () => {
    renderPage([
      statusMock(false),
      {
        request: { query: GenerateCommercialExtensionTokenMutation },
        result: {
          data: {
            generateCommercialExtensionToken: {
              __typename: 'CommercialExtensionTokenPayload',
              token: TOKEN,
              status: status(true),
            },
          },
        },
      },
      statusMock(true),
    ]);
    expect(await screen.findByText('Nenhum token ativo.')).toBeTruthy();
    const link = screen.getByRole('link', { name: /Baixar a extensão/ });
    expect(link.getAttribute('href')).toBe(EXTENSION_DOWNLOAD_URL);

    fireEvent.click(screen.getByRole('button', { name: 'Gerar token' }));
    const input = (await screen.findByLabelText(/Copie agora/)) as HTMLInputElement;
    expect(input.value).toBe(TOKEN);
    await waitFor(() => expect(screen.getByTestId('token-status').textContent).toContain('Ab3xYz'));
  });

  it('com token: gerar novo e revogar pedem confirmação', async () => {
    renderPage([
      statusMock(true),
      {
        request: { query: RevokeCommercialExtensionTokenMutation },
        result: { data: { revokeCommercialExtensionToken: status(false) } },
      },
      statusMock(false),
    ]);
    expect((await screen.findByTestId('token-status')).textContent).toContain('ainda não usado');

    fireEvent.click(screen.getByRole('button', { name: 'Gerar novo token' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog.textContent).toContain('deixa de funcionar');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));

    fireEvent.click(screen.getByRole('button', { name: 'Revogar' }));
    const d2 = await screen.findByRole('alertdialog');
    fireEvent.click(within(d2).getByRole('button', { name: 'Revogar' }));
    expect(await screen.findByText('Nenhum token ativo.')).toBeTruthy();
  });
});
