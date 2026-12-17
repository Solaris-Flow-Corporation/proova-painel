/** Tabelas em Markdown (GFM) para o editor do blog: tamanhos livres e modelos prontos. */

export const TABLE_COLUMNS = [2, 3, 4, 5] as const;
export const TABLE_ROWS = [2, 3, 5, 8] as const;

const cell = (s: string) => s.replace(/\|/g, '\\|');
const rowOf = (cells: string[]) => `| ${cells.map(cell).join(' | ')} |`;

/** Monta uma tabela com cabeçalho "Coluna N" e `rows` linhas de exemplo. */
export function buildTable(columns: number, rows: number): string {
  const head = Array.from({ length: columns }, (_, i) => `Coluna ${i + 1}`);
  const body = Array.from({ length: rows }, () => Array.from({ length: columns }, () => 'Valor'));
  return [rowOf(head), rowOf(head.map(() => '---')).replace(/ /g, ''), ...body.map(rowOf)].join('\n');
}

function fromRows(rows: string[][]): string {
  const [head, ...body] = rows;
  return [rowOf(head), `|${head.map(() => '---').join('|')}|`, ...body.map(rowOf)].join('\n');
}

export type TableTemplate = { id: string; label: string; hint: string; build: () => string };

export const TABLE_TEMPLATES: TableTemplate[] = [
  {
    id: 'compare3', label: 'Comparativo', hint: '3 colunas · item, opção A, opção B',
    build: () => fromRows([
      ['Critério', 'Opção A', 'Opção B'],
      ['Preço', 'R$ 0', 'R$ 0'],
      ['Facilidade', 'Alta', 'Média'],
      ['Ideal para', 'Quem está começando', 'Quem já tem rotina'],
    ]),
  },
  {
    id: 'proscons', label: 'Prós e contras', hint: '2 colunas',
    build: () => fromRows([
      ['Prós', 'Contras'],
      ['Vantagem 1', 'Ponto de atenção 1'],
      ['Vantagem 2', 'Ponto de atenção 2'],
      ['Vantagem 3', 'Ponto de atenção 3'],
    ]),
  },
  {
    id: 'plans4', label: 'Planos e preços', hint: '4 colunas · plano, preço, inclui, para quem',
    build: () => fromRows([
      ['Plano', 'Preço', 'O que inclui', 'Para quem'],
      ['Básico', 'R$ 0', 'Recursos essenciais', 'Quem está começando'],
      ['Intermediário', 'R$ 0', 'Mais recursos', 'Quem quer crescer'],
      ['Completo', 'R$ 0', 'Tudo liberado', 'Quem precisa de escala'],
    ]),
  },
  {
    id: 'steps3', label: 'Passo a passo', hint: '3 colunas · passo, o que fazer, resultado',
    build: () => fromRows([
      ['Passo', 'O que fazer', 'Resultado'],
      ['1', 'Descreva a ação', 'O que acontece'],
      ['2', 'Descreva a ação', 'O que acontece'],
      ['3', 'Descreva a ação', 'O que acontece'],
    ]),
  },
  {
    id: 'beforeafter', label: 'Antes e depois', hint: '3 colunas · situação, antes, depois',
    build: () => fromRows([
      ['Situação', 'Antes', 'Depois'],
      ['Situação 1', 'Como era', 'Como ficou'],
      ['Situação 2', 'Como era', 'Como ficou'],
    ]),
  },
  {
    id: 'checklist4', label: 'Checklist por etapa', hint: '4 colunas · etapa, tarefa, quando, responsável',
    build: () => fromRows([
      ['Etapa', 'Tarefa', 'Quando', 'Responsável'],
      ['Antes', 'Tarefa', 'Prazo', 'Nome'],
      ['Durante', 'Tarefa', 'Prazo', 'Nome'],
      ['Depois', 'Tarefa', 'Prazo', 'Nome'],
    ]),
  },
];
