import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StockQuantityPill } from '../StockQuantityPill/StockQuantityPill.js';
import { Badge } from './Badge.js';

describe('Badge', () => {
  it('mostra o texto e esconde o ícone decorativo do leitor de tela', () => {
    render(
      <Badge variant="restock" icon={<svg data-testid="alerta" />}>
        Reposição
      </Badge>,
    );

    expect(screen.getByText('Reposição')).toBeInTheDocument();
    expect(screen.getByTestId('alerta').parentElement).toHaveAttribute(
      'aria-hidden',
      'true',
    );
  });

  it('usa uma classe por selo, com o ponto só nas tags de estoque', () => {
    render(
      <>
        <Badge variant="lowStock">Baixo Estoque</Badge>
        <Badge variant="critical">Crítico</Badge>
      </>,
    );

    const lowStock = screen.getByText('Baixo Estoque');
    const critical = screen.getByText('Crítico');
    expect(lowStock.className).toMatch(/lowStock/);
    expect(lowStock.className).toMatch(/withDot/);
    expect(critical.className).toMatch(/critical/);
    expect(critical.className).not.toMatch(/withDot/);
  });
});

describe('StockQuantityPill', () => {
  it('mostra a quantidade e a legenda da tela de estoque', () => {
    render(
      <StockQuantityPill tone="critical" caption="-16 un p/ mín">
        04 un
      </StockQuantityPill>,
    );

    expect(screen.getByText('04 un')).toBeInTheDocument();
    expect(screen.getByText('-16 un p/ mín')).toBeInTheDocument();
  });

  it('com ponto, como na tela de Produtos, sem legenda', () => {
    const { container } = render(
      <StockQuantityPill dot>18 un.</StockQuantityPill>,
    );

    expect(screen.getByText('18 un.')).toBeInTheDocument();
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });
});
