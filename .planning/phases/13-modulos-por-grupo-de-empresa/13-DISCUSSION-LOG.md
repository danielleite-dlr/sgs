# Phase 13: Módulos por grupo de empresa - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-02
**Phase:** 13-modulos-por-grupo-de-empresa
**Areas discussed:** Grupos iniciais, Tela do admin, Ligar e desligar na prática, Módulo dentro de outra tela

Decididos antes da discussão (ao criar a fase): modelo "grupo + exceção" (alternativas: só por grupo; só por empresa) e recursos de clínica para depois (alternativa: junto).

---

## Grupos iniciais

| Pergunta | Opções | Escolha |
|---|---|---|
| Grupos que já vêm cadastrados | Studio de noivas; Salão de beleza; Clínica de estética; Profissional autônoma | Studio de noivas, Salão de beleza, Clínica de estética |
| Matriz de módulos por grupo | Aprovo assim; Quero ajustar | Aprovo assim |
| Grupo das empresas existentes | Studio de noivas; Escolho uma a uma | Studio de noivas |
| Lista de grupos | Admin cria pelo painel; Lista fixa no código | Admin cria pelo painel |

## Tela do admin

| Pergunta | Opções | Escolha |
|---|---|---|
| Onde ficam os grupos | Aba "Grupos" ao lado de "Clientes"; Página separada | Aba "Grupos" |
| Ajuste na empresa | 3 estados por módulo; Liga/desliga simples com etiqueta "exceção" | Liga/desliga simples |
| Quem edita | Grupos só master, exceção qualquer admin; Tudo só master; Qualquer admin | Grupos só master, exceção qualquer admin |
| Grupo no cadastro | Obrigatório; Opcional | Obrigatório |

## Ligar e desligar na prática

| Pergunta | Opções | Escolha |
|---|---|---|
| O que o salão vê | Some sem aviso; Aparece bloqueado | Some sem aviso |
| Mudança no grupo | Muda na hora com confirmação; Só empresas novas | Muda na hora com confirmação |
| Desligar módulo com dados | Aviso com o que fica oculto; Sem aviso | Aviso com o que fica oculto |
| Dependência Contratos → Eventos | Desliga junto com aviso; Bloqueia | Desliga junto com aviso |

## Módulo dentro de outra tela

| Pergunta | Opções | Escolha |
|---|---|---|
| Agenda sem Comanda | Some comanda, sinal e desconto; Mantém o sinal | Some comanda, sinal e desconto |
| Ficha da cliente e Início | Somem também; Histórico fica visível | Somem também |
| Comissões depende de Comanda | Sim; Não | Sim |
| Comercial sem Contratos | Vira só cadastro de cliente; Comercial exige Contratos | Vira só cadastro de cliente |

## Claude's Discretion

Modelo de dados e RLS, catálogo de módulos em código, corte de permissões na API, gates compostos, lugar do crédito da cliente, placeholders, push/avisos, tela de Perfis de acesso, auditoria, contagem para o aviso, textos.

## Deferred Ideas

Recursos de clínica; grupo Profissional autônoma; módulo bloqueado como vitrine; planos e cobrança.
