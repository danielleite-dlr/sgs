import { join } from 'node:path';

import { Module } from '@nestjs/common';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { customScalars } from './scalars';
import { ObservabilityModule } from '../observability/observability.module';
import { PlatformLogApolloPlugin } from '../observability/platform-log.apollo-plugin';

/**
 * GraphqlModule — schema-first GraphQL setup with custom scalars.
 * Uses typePaths to discover all *.graphql SDL files at runtime.
 *
 * Context function exposes the Fastify request (req) and reply (res)
 * for use by the JwtAuthGuard and @CurrentUser() decorator.
 *
 * forRootAsync (e não forRoot) para o plugin de log entrar por injeção
 * (quick 261209-log): é ele que registra exceção de resolver no platform_log.
 */
@Module({
  imports: [
    GraphQLModule.forRootAsync<ApolloDriverConfig>({
      driver: ApolloDriver,
      imports: [ObservabilityModule],
      inject: [PlatformLogApolloPlugin],
      useFactory: (logPlugin: PlatformLogApolloPlugin) => ({
        // Relativo ao código compilado (dist/), não ao cwd: a imagem de
        // produção copia apenas dist/, sem src/. Os .graphql são copiados para
        // dist/ via compilerOptions.assets no nest-cli.json.
        typePaths: [join(__dirname, '..', '**', '*.graphql')],
        resolvers: { ...customScalars },
        playground: process.env.NODE_ENV !== 'production',
        introspection: process.env.NODE_ENV !== 'production',
        context: ({ req, res }: { req: unknown; res: unknown }) => ({ req, res }),
        plugins: [logPlugin],
      }),
    }),
  ],
})
export class GraphqlModule {}
