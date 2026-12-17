# ECU Atlas

**Explorador experimental de dados de ECU · v0.1.0**

Ferramenta interativa para explorar e comparar dados de ECUs automotivas, com importação local de bases, filtros e comparação de especificações técnicas.

> A base demonstrativa contém 16 perfis sintéticos. Eles não representam fabricantes, ECUs, veículos, aplicações, especificações comerciais, preços, recomendações ou disponibilidade reais. ECU Atlas é uma bancada de pesquisa, não uma ferramenta de calibração ou reparo.

[Demonstração online](https://elitoow.github.io/ecu-atlas/) · [English](README.md)

## Execução local

Abra `index.html` em um navegador atual. A aplicação e a demonstração funcionam sem servidor e sem serviços externos. CSV e JSON importados ficam somente na memória da aba atual; não são enviados. Use **Restore synthetic demo** para descartar a base importada e retornar à demonstração.

## Recursos

- Pesquisa por fabricante, modelo de ECU e valores técnicos; filtros por estado de conhecimento e limite sequencial de cilindros.
- Ordenação por fabricante/modelo, quantidade de campos documentados ou preço importado. Os grupos de preço mantêm suas moedas; o orçamento exige selecionar uma moeda explicitamente e nunca converte valores.
- Comparação de até quatro perfis, detalhes dos 63 campos técnicos e exportação CSV dos resultados visíveis.
- Importação local CSV e JSON com validação de estrutura. Colunas escalares desconhecidas são preservadas e sinalizadas; arquivos inválidos e duplicatas são rejeitados.
- Estados separados: **Present**, **Absent**, **Not documented** e **Documented value**. Informação desconhecida não significa ausência.
- O filtro de orçamento só fica disponível quando a base importada contém preços; a demonstração não tem preços.

Consulte [formato de dados](docs/DATA_FORMAT.md), [proveniência e direitos](docs/PROVENANCE_AND_LICENSE.md), [auditoria de segurança](docs/SECURITY_AUDIT.md) e [matriz de testes](docs/TEST_MATRIX.md).

## Privacidade e segurança

A aplicação é estática e local-first. Os arquivos são lidos pela File API do navegador, validados em memória e não enviados a serviços. Valores importados são exibidos como texto. A exportação CSV coloca células entre aspas e prefixa valores que poderiam iniciar fórmulas. Ainda assim, revise os arquivos exportados antes de compartilhá-los.

A demonstração pública contém somente perfis sintéticos. As planilhas históricas, a lista histórica de 25 entradas e seus preços, brochuras de terceiros e materiais com direitos incertos foram excluídos. A base histórica privada de 153 perfis não acompanha esta distribuição. Arquivos importados permanecem no navegador. Consulte as notas de proveniência e segurança antes de importar ou compartilhar dados.

## Desenvolvimento

Requer Node.js 22 ou posterior para os testes. Playwright é uma dependência somente de desenvolvimento; a aplicação não possui dependências de runtime.

```sh
npm ci
npm test
```

Os ativos relativos permitem uso em subdiretório, como `/ecu-atlas/`. A CI é executada em pushes e pull requests. A implantação no GitHub Pages ocorre por um workflow manual separado.

## Situação

MIT aplica-se ao código novo preparado para a aplicação e à demonstração explicitamente sintética deste repositório. Não se aplica a bases importadas pelo usuário nem à base histórica privada. Esta não é uma fonte oficial de fabricantes, catálogo comercial atualizado ou ferramenta certificada de compatibilidade. A autoria e a proveniência das fontes históricas têm limitações documentadas.

## Histórico do projeto

- **Publicação:** repositório criado em 2026-12-01.
- **Linha de origem:** As datas originais de desenvolvimento não foram verificadas; a data de criação do repositório é a única data verificada.
- **Último push verificado:** 2026-12-16. Estado: experimental.
- **Desenvolvimento e uso de IA:** A maior parte do código foi gerada com assistentes de IA (incluindo Codex, ChatGPT e Claude) sob a direção do autor; algumas partes foram escritas pelo autor. Não se reivindica autoria linha a linha. Contribuição do autor: requisitos, direção técnica, conhecimento do domínio, testes, avaliação de qualidade, integração e decisões.
