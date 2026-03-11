# AnotaAqui

Um aplicativo moderno de anotações focado em Markdown, executado de forma totalmente local (*local-first*) utilizando um banco de dados SQLite. Possui suporte nativo à internacionalização com foco em PT-BR.

## Principais Funcionalidades

- Interface intuitiva baseada em notas Markdown.
- Suporte a rich text através do editor Tiptap.
- Aplicação 100% offline (seus dados ficam na sua máquina).
- Suporte nativo ao modo escuro e i18n (Português do Brasil).

## Tecnologias Utilizadas

- **[Electron](https://www.electronjs.org/)**: Framework base do aplicativo desktop.
- **[React](https://reactjs.org/)** com **[TypeScript](https://www.typescriptlang.org/)**: Camada de interface de usuário.
- **[Vite](https://vitejs.dev/)** + **[electron-vite](https://evite.netlify.app/)**: Ferramenta ultrarrápida de build e desenvolvimento.
- **[Tiptap](https://tiptap.dev/)**: Framework de edição headless para o Markdown.
- **[better-sqlite3](https://github.com/WiseLibs/better-sqlite3)**: Banco de dados relacional super rápido embarcado para gerenciar suas anotações.

## Como Executar o Projeto

1. Clone o repositório e instale as dependências:
   ```bash
   npm install
   ```

2. Execute a aplicação em modo de desenvolvimento (com hot-reload):
   ```bash
   npm run dev
   ```

## Comandos Disponíveis (`package.json`)

- `npm run dev`: Inicia o aplicativo em modo de desenvolvimento.
- `npm run build`: Compila o código (React + Electron) para produção.
- `npm run dist`: Compila o código e empacota o aplicativo gerando o instalador (usando `electron-builder`).
- `npm test`: Roda a suíte de testes com o `vitest`.
- `npm run lint`: Faz a análise estática do código em busca de problemas estruturais ou de formatação.

## Compilando o Aplicativo

Para gerar o instalador executável (por exemplo, um `.exe` para o Windows), certifique-se de que as dependências estão corretas e rode:

```bash
npm run dist
```
Os arquivos gerados estarão na pasta `dist-installer/`.
