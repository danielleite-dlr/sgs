import { useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Copy, Download, KeyRound, MessageCircle, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  CommercialExtensionTokenQuery,
  EXTENSION_DOWNLOAD_URL,
  GenerateCommercialExtensionTokenMutation,
  RevokeCommercialExtensionTokenMutation,
  type ExtensionTokenStatus,
} from '../api/extension.api';
import { formatDateTime } from '../lib/commercial-labels';

const FEATURES = [
  'Ao abrir uma conversa, mostra o lead e o negócio: etapa, data do evento, pacote, desconto, valor e responsável.',
  'Lembretes de hoje e atrasados, com o botão para resolver.',
  'Histórico do negócio e registro de ligação, WhatsApp e observação sem sair da conversa.',
  'Selecione mensagens na conversa e mande direto para o registro de WhatsApp.',
  'Contato que não está no Comercial vira lead com negócio na primeira etapa.',
];

const STEPS = [
  'Baixe o arquivo e descompacte numa pasta que não vai apagar.',
  'No Chrome, abra chrome://extensions e ligue o "Modo do desenvolvedor" (canto superior direito).',
  'Clique em "Carregar sem compactação" e escolha a pasta gestor-beauty-whatsapp.',
  'Gere seu token aqui ao lado, copie e cole nas opções da extensão. Clique em Testar e depois em Salvar.',
  'Recarregue o WhatsApp Web. O painel aparece à direita quando você abre uma conversa.',
];

type Confirm = 'regenerate' | 'revoke' | null;

export function WhatsAppExtensionPage() {
  const { data, loading } = useQuery<{ commercialExtensionToken: ExtensionTokenStatus }>(
    CommercialExtensionTokenQuery,
  );
  const [generate, generating] = useMutation<{
    generateCommercialExtensionToken: { token: string; status: ExtensionTokenStatus };
  }>(GenerateCommercialExtensionTokenMutation, {
    refetchQueries: [{ query: CommercialExtensionTokenQuery }],
  });
  const [revoke, revoking] = useMutation<{ revokeCommercialExtensionToken: ExtensionTokenStatus }>(
    RevokeCommercialExtensionTokenMutation,
    { refetchQueries: [{ query: CommercialExtensionTokenQuery }] },
  );
  const [newToken, setNewToken] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const status = data?.commercialExtensionToken;

  async function doGenerate() {
    setConfirm(null);
    try {
      const r = await generate();
      const token = r.data?.generateCommercialExtensionToken.token ?? null;
      setNewToken(token);
      if (token) toast.success('Token gerado. Copie agora: ele não aparece de novo.');
    } catch {
      toast.error('Não foi possível gerar o token. Tente novamente.');
    }
  }

  async function doRevoke() {
    setConfirm(null);
    try {
      await revoke();
      setNewToken(null);
      toast.success('Token revogado. A extensão foi desconectada.');
    } catch {
      toast.error('Não foi possível revogar. Tente novamente.');
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Token copiado');
    } catch {
      toast.error('Não foi possível copiar. Selecione o texto e copie manualmente.');
    }
  }

  return (
    <div>
      <PageHeader
        title="Extensão WhatsApp"
        description="O painel do Comercial dentro do WhatsApp Web, no Chrome."
      />
      <div className="grid gap-md lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-sm text-base">
              <Download className="h-4 w-4" aria-hidden />
              Instalar
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-md text-sm">
            <Button asChild>
              <a href={EXTENSION_DOWNLOAD_URL} download>
                <Download className="h-4 w-4" aria-hidden />
                Baixar a extensão (.zip)
              </a>
            </Button>
            <ol className="list-decimal space-y-xs pl-lg">
              {STEPS.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-sm text-base">
              <KeyRound className="h-4 w-4" aria-hidden />
              Seu token
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-md text-sm">
            <p className="text-muted-foreground">
              O token é pessoal: o que você registrar pela extensão sai no seu nome e segue o seu
              acesso no Comercial. Não compartilhe.
            </p>
            {loading && !status ? (
              <Skeleton className="h-16 w-full" />
            ) : status?.active ? (
              <dl className="grid grid-cols-[auto,1fr] gap-x-md gap-y-xs" data-testid="token-status">
                <dt className="text-muted-foreground">Situação</dt>
                <dd className="font-medium text-success-700">Ativo (sgsx_…{status.prefix}…)</dd>
                <dt className="text-muted-foreground">Gerado em</dt>
                <dd>{formatDateTime(status.createdAt)}</dd>
                <dt className="text-muted-foreground">Último uso</dt>
                <dd>{status.lastUsedAt ? formatDateTime(status.lastUsedAt) : 'ainda não usado'}</dd>
              </dl>
            ) : (
              <p data-testid="token-status">Nenhum token ativo.</p>
            )}

            {newToken && (
              <div className="space-y-xs rounded-md border border-warning-300 bg-warning-50 p-sm">
                <Label htmlFor="new-token">Copie agora: este token não aparece de novo</Label>
                <div className="flex gap-sm">
                  <Input
                    id="new-token"
                    readOnly
                    value={newToken}
                    className="font-mono text-xs"
                    onFocus={(e) => e.currentTarget.select()}
                  />
                  <Button type="button" variant="outline" onClick={() => void copy(newToken)}>
                    <Copy className="h-4 w-4" aria-hidden />
                    Copiar
                  </Button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-sm">
              <Button
                type="button"
                disabled={generating.loading || loading}
                onClick={() => (status?.active ? setConfirm('regenerate') : void doGenerate())}
              >
                {status?.active ? 'Gerar novo token' : 'Gerar token'}
              </Button>
              {status?.active && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={revoking.loading}
                  onClick={() => setConfirm('revoke')}
                >
                  Revogar
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-sm text-base">
              <MessageCircle className="h-4 w-4" aria-hidden />O que a extensão faz
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-md text-sm">
            <ul className="list-disc space-y-xs pl-lg">
              {FEATURES.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            <p className="flex items-start gap-sm text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              A extensão não lê nem guarda suas conversas: só o nome e o telefone da conversa
              aberta, e o que você escolher registrar.
            </p>
          </CardContent>
        </Card>
      </div>

      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm === 'revoke' ? 'Revogar o token?' : 'Gerar um novo token?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === 'revoke'
                ? 'A extensão para de funcionar até você gerar e colar um token novo.'
                : 'O token atual deixa de funcionar na hora. Cole o novo nas opções da extensão.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void (confirm === 'revoke' ? doRevoke() : doGenerate())}
            >
              {confirm === 'revoke' ? 'Revogar' : 'Gerar novo'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
