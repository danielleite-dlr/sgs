# Gestor Beauty · página de vendas

Landing page estática (HTML + CSS inline + um script pequeno para o carrossel). Sem build, sem dependências.

## Estrutura
- `index.html` — a página inteira
- `img/` — fotos das seções "Para quem é" e "Nossa história" (geradas por IA; trocar a da equipe por foto real)
- `logo/` — SVGs do logo e do símbolo (texto já convertido em curvas)

## Marca
- Cores: roxo escuro `#250B42` (texto, fundos escuros), roxo `#7E22CE` (destaques, botões), roxo vivo `#A855F7`, lilás `#D8B4FE` / `#E9D5FF` / `#F5EEFE`, linhas `#EEE8F5`
- Fontes (Google Fonts): Sora nos títulos e no logo, DM Sans no texto
- Logo: "gestor" Sora 700 + "beauty" Sora 400; no fundo claro "gestor" #250B42 e "beauty" #7E22CE
- Fotos recortadas no formato do símbolo: `clip-path: url(#gb-sil)` (clipPath definido no início do body), com um bloco sólido da mesma forma deslocado atrás

## Carrossel de funcionalidades
Botões `[data-tab]`, slides `.gb-slide[data-slide]`, setas `#gb-prev` / `#gb-next`, contador `#gb-count`. Lógica no script no fim do body.

## Pendências (procure por colchetes `[` no index.html)
- Preços dos planos, nº de profissionais do Studio, dias de teste grátis, regra de cartão no teste
- Regra de cancelamento e de importação de clientes (FAQ)
- WhatsApp, e-mail, horário, razão social, CNPJ (rodapé)
- Depoimentos reais com autorização
- Links do rodapé que ainda apontam para âncoras (#blog, #ajuda, #termos...)
- Confirmar no sistema: alerta de alergia na anamnese, acesso restrito por perfil, registro de quem alterou a ficha
- As telas do sistema são desenhadas em HTML com dados fictícios; se o visual do sistema mudar, atualizar aqui

## Regras de texto
Português do Brasil, direto. Evitar "potencializar", "alavancar", "robusto", "inovador", "É importante ressaltar", aberturas tipo "No mundo atual".
