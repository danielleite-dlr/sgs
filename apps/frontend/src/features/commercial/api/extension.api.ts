import { gql } from '@apollo/client';

export interface ExtensionTokenStatus {
  active: boolean;
  prefix: string | null;
  createdAt: string | null;
  lastUsedAt: string | null;
}

export const CommercialExtensionTokenQuery = gql`
  query CommercialExtensionToken {
    commercialExtensionToken { active prefix createdAt lastUsedAt }
  }
`;

export const GenerateCommercialExtensionTokenMutation = gql`
  mutation GenerateCommercialExtensionToken {
    generateCommercialExtensionToken {
      token
      status { active prefix createdAt lastUsedAt }
    }
  }
`;

export const RevokeCommercialExtensionTokenMutation = gql`
  mutation RevokeCommercialExtensionToken {
    revokeCommercialExtensionToken { active prefix createdAt lastUsedAt }
  }
`;

/** Pacote gerado no deploy por scripts/build-whatsapp-extension.sh. */
export const EXTENSION_DOWNLOAD_URL = '/downloads/gestor-beauty-whatsapp.zip';
