import {
  ApolloClient,
  InMemoryCache,
  HttpLink,
  from,
} from '@apollo/client';
import { authLink } from './auth-link';
import { errorLink } from './error-link';

const httpLink = new HttpLink({
  uri: import.meta.env.VITE_API_URL
    ? `${import.meta.env.VITE_API_URL}/graphql`
    : '/graphql',
  credentials: 'include',
});

export const apolloClient = new ApolloClient({
  link: from([errorLink, authLink, httpLink]),
  cache: new InMemoryCache({
    typePolicies: {
      Query: {
        fields: {},
      },
      // Itens de acesso dependem da pessoa: sem normalizar por id, o acesso de outra
      // pessoa (Perfis de acesso) sobrescreveria o `myAccess` de quem está logado.
      AccessItem: { keyFields: false },
    },
  }),
  defaultOptions: {
    watchQuery: {
      errorPolicy: 'all',
    },
    query: {
      errorPolicy: 'all',
    },
  },
  connectToDevTools: import.meta.env.DEV,
});

/**
 * Esvazia o cache ao trocar de empresa (entrar/sair de um salão, sair da conta).
 * Sem isso, a primeira leitura com cache-and-network devolve dados da empresa
 * anterior — inclusive o `myAccess`, e com ele os módulos ligados.
 */
export async function clearClientCache(): Promise<void> {
  await apolloClient.clearStore().catch(() => {});
}
