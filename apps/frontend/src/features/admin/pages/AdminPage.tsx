import { useEffect, useState } from 'react';
import { LogOut, ShieldCheck } from 'lucide-react';
import logoUrl from '@/assets/marca/logo-horizontal-principal.svg';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useAuthStore } from '@/infrastructure/stores/auth.store';
import { PlatformAccessDialog } from '../components/PlatformAccessDialog';
import { AdminGroupsTab } from '../components/AdminGroupsTab';
import { AdminLogsTab } from '../components/AdminLogsTab';
import { AdminClientsPage } from './AdminClientsPage';

/**
 * AdminPage — painel de plataforma com as abas Clientes, Grupos (fase 13, D-12)
 * e Logs (quick 261209-log).
 *
 * Fica fora do AppShell de propósito: o platform admin não pertence a
 * organização nenhuma, então a navegação do salão não faz sentido aqui.
 */
export function AdminPage() {
  const { logout } = useAuth();
  const isMaster = useAuthStore((s) => s.isPlatformMaster);
  const [accessOpen, setAccessOpen] = useState(false);

  useEffect(() => {
    document.title = 'Admin Gestor Beauty';
  }, []);

  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div>
            <h1 className="flex items-center gap-sm">
              <img src={logoUrl} alt="Gestor Beauty" className="h-8 w-auto" />
              <span className="text-lg font-semibold text-primary-700">Admin</span>
            </h1>
            <p className="mt-xs text-sm text-neutral-500">Cadastro e acompanhamento dos clientes</p>
          </div>
          <div className="flex items-center gap-2">
            {isMaster && (
              <Button variant="ghost" onClick={() => setAccessOpen(true)}>
                <ShieldCheck size={16} className="mr-2" aria-hidden="true" />
                Acessos
              </Button>
            )}
            <Button variant="ghost" onClick={() => void logout()}>
              <LogOut size={16} className="mr-2" aria-hidden="true" />
              Sair
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        <Tabs defaultValue="clientes">
          <TabsList className="mb-6" aria-label="Seções do admin">
            <TabsTrigger value="clientes" data-testid="admin-tab-clientes">
              Clientes
            </TabsTrigger>
            <TabsTrigger value="grupos" data-testid="admin-tab-grupos">
              Grupos
            </TabsTrigger>
            <TabsTrigger value="logs" data-testid="admin-tab-logs">
              Logs
            </TabsTrigger>
          </TabsList>
          <TabsContent value="clientes">
            <AdminClientsPage />
          </TabsContent>
          <TabsContent value="grupos">
            <AdminGroupsTab />
          </TabsContent>
          <TabsContent value="logs">
            <AdminLogsTab />
          </TabsContent>
        </Tabs>
      </main>

      {isMaster && <PlatformAccessDialog open={accessOpen} onOpenChange={setAccessOpen} />}
    </div>
  );
}
